"""Offline regression tests for routing, auth, SSE and diagnostics."""
from http.server import BaseHTTPRequestHandler, HTTPServer
from threading import Thread
import io
import json
import unittest
from unittest.mock import patch
from transport import address, headers, list_models, request
from adapters import read_stream, extract
from providers import diagnostic, generate

def opts(engine='chat', path='', **values):
    return dict(engine=engine,endpoint='https://api.example'+path,model='demo',key='TEST',
                target='Simplified Chinese',**values)

class ServiceTests(unittest.TestCase):
    def test_routes(self):
        for engine,path,out in [
            ('chat','','/v1/chat/completions'),('chat','/v1/','/v1/chat/completions'),
            ('deep','/chat/completions','/chat/completions'),('chat','/gateway/v1','/gateway/v1/chat/completions'),
            ('chat','/custom/translate#','/custom/translate'),
            ('chat','/api/paas/v4/chat/completions','/api/paas/v4/chat/completions'),
            ('responses','/v1','/v1/responses'),('anthropic','/anthropic','/anthropic/v1/messages'),
            ('gemini','','/v1beta/models/demo:generateContent'),
            ('gemini','/v1beta/models/old:generateContent','/v1beta/models/demo:generateContent'),
            ('gemini','/v1beta/models/old:generateContent#','/v1beta/models/old:generateContent')]:
            self.assertEqual(address(opts(engine,path)),'https://api.example'+out)
        self.assertTrue(address(opts('gemini',stream=True)).endswith(':streamGenerateContent?alt=sse'))
        self.assertTrue(address(opts('chat','/v1/chat/completions'),True).endswith('/v1/models'))
        for u in ['http://remote.example','https://user@a.example','https://a.example/?key=TEST',
                  'https://a.example/#bad','https://a.example/v1/messages','https://{model}.example']:
            with self.assertRaises(ValueError):
                address(dict(opts(),endpoint=u))

    def test_custom(self):
        o=opts('custom',protocol='gemini',inline=True,auth='bearer')
        self.assertEqual(headers(o)['Authorization'],'Bearer TEST')
        self.assertNotIn('x-goog-api-key',headers(o))
        with patch('providers.request',return_value={'candidates':[{'content':{'parts':[{'text':'ok'}]}}]}) as call:
            self.assertEqual(generate('task','data',o),'ok')
            body=call.call_args.args[1]
            self.assertNotIn('systemInstruction',body)
            self.assertIn('task',body['contents'][0]['parts'][0]['text'])
            generate('task','data',opts('gemini'))
            body=call.call_args.args[1]
            self.assertEqual(body['systemInstruction']['role'],'user')
            self.assertIn('Simplified Chinese',body['contents'][0]['parts'][-1]['text'])

    def test_listing(self):
        with patch('transport.request',return_value={'models':[
                {'name':'models/a','supportedGenerationMethods':['generateContent']},
                {'name':'models/b','supportedGenerationMethods':['embedContent']}]}):
            self.assertEqual(list_models(opts('gemini')),['a'])
        with patch('transport.request',return_value={'data':[{'id':'b'},{'id':'a'},{'id':'a'}]}):
            self.assertEqual(list_models(opts()),['a','b'])

    def test_relay_null_capabilities(self):
        data={'models':[{'name':'gemini-demo','supportedGenerationMethods':None},
                        {'name':'models/other','supportedGenerationMethods':[]},
                        {'name':None},{'name':'  '},{'name':3},
                        {'name':'models/gemini-demo'},
                        {'name':'embed','supportedGenerationMethods':['embedContent']}],
              'nextPageToken':''}
        o=opts('gemini',action='listModels')
        with patch('transport.request',return_value=data):
            self.assertEqual(diagnostic(o),dict(models=['gemini-demo','other'],partial=False))
        with patch('transport.request',return_value={'data':[{'id':'alias'}],'nextPageToken':'page2'}):
            self.assertEqual(diagnostic(o),dict(models=['alias'],partial=True))

    def test_stream(self):
        for protocol,frames in [
            ('chat',[{'choices':[{'delta':{'content':'A'}}]},{'choices':[{'delta':{'content':'B'},'finish_reason':'stop'}]}]),
            ('gemini',[{'candidates':[{'content':{'parts':[{'thought':True,'text':'hidden'},{'text':'AB'}]},'finishReason':'STOP'}]}]),
            ('responses',[{'type':'response.output_text.delta','delta':'AB'},{'type':'response.completed'}]),
            ('anthropic',[{'delta':{'type':'text_delta','text':'AB'}},{'type':'message_stop'}])]:
            r=io.BytesIO(b': ping\n\n'+b''.join(b'data: '+json.dumps(f).encode()+b'\r\n\r\n' for f in frames))
            r.headers={'Content-Type':'text/event-stream; charset=utf-8'}
            with patch('urllib.request.OpenerDirector.open',return_value=r):
                self.assertEqual(request(opts(protocol,stream=True),{}),'AB')
        with self.assertRaises(ValueError):
            read_stream('chat',[{'choices':[{'delta':{'content':'partial'}}]}])
        with self.assertRaises(ValueError):
            extract('gemini',{'candidates':[{'finishReason':'MAX_TOKENS'}]})

    def test_cloud_wrong_language(self):
        import worker
        groups=[{'text':'おはよう'},{'text':'ありがとう'}]
        wrong='{"1":"Good morning, nice to see you.","2":"Thank you very much."}'
        with patch('worker.generate',return_value=wrong):
            with self.assertRaisesRegex(ValueError,'English'):
                worker.translate(groups,opts(note='',system='Translate'))
            self.assertEqual(len(worker.translate(groups,dict(opts(note='',system='Translate'),target='English'))),2)

    def test_diagnostic(self):
        for val,ok in [('{"1":"早上好","2":"谢谢"}',True),('{"1":"Good morning","2":"Thanks"}',False),
                       ('{"1":"早安"}',False),('plain text',False)]:
            with patch('providers.generate',return_value=val):
                if ok:
                    self.assertIn('ms',diagnostic(opts(action='probe')))
                else:
                    with self.assertRaises(ValueError):
                        diagnostic(opts(action='probe'))

    def test_real_loopback(self):
        seen = []
        class Gateway(BaseHTTPRequestHandler):
            def log_message(self,*args):
                pass
            def do_POST(self):
                data = json.loads(self.rfile.read(int(self.headers['Content-Length'])))
                seen.append((self.path,data))
                stream = 'alt=sse' in self.path
                self.send_response(200)
                self.send_header('Content-Type','text/event-stream' if stream else 'application/json')
                self.end_headers()
                answer = '{"1":"早上好","2":"谢谢"}'
                if stream:
                    frame = {'candidates':[{'finishReason':'STOP','content':{'parts':[{'text':answer}]}}]}
                    self.wfile.write(b'data: '+json.dumps(frame).encode()+b'\n\n')
                else:
                    self.wfile.write(json.dumps({'choices':[{'message':{'content':answer}}]}).encode())
        with HTTPServer(('127.0.0.1',0),Gateway) as server:
            task=Thread(target=server.serve_forever,daemon=True)
            task.start()
            try:
                base='http://127.0.0.1:'+str(server.server_port)
                for engine,path in [('chat','/v1'),('gemini','')]:
                    o=dict(opts(engine,stream=engine=='gemini',action='probe'),key='',endpoint=base+path)
                    self.assertIn('ms',diagnostic(o))
            finally:
                server.shutdown()
                task.join()
        self.assertEqual(seen[0][0],'/v1/chat/completions')
        self.assertEqual(seen[1][0],'/v1beta/models/demo:streamGenerateContent?alt=sse')
        self.assertEqual(seen[1][1]['systemInstruction']['role'],'user')

    def test_error_privacy(self):
        import urllib.error
        error=urllib.error.HTTPError('https://api.example',404,'TEST',{},io.BytesIO(b'TEST'))
        with patch('urllib.request.OpenerDirector.open',side_effect=error):
            with self.assertRaisesRegex(ValueError,'404') as result:
                request(opts(),{})
            self.assertNotIn('TEST',str(result.exception))

if __name__=='__main__':
    unittest.main()
