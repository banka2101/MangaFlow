r"""Run from app with runtime\python.exe -B -X utf8 ../test_providers.py. No network."""
import io,json
from unittest.mock import patch
from PIL import Image
import worker,providers
groups=[{'text':'今日は'},{'text':'元気？'}]
answer='{"2":"你好吗？","1":"今天"}'
base=dict(target='Chinese',model='example',note='',endpoint='https://example.org/v1',key='TEST')
def test_request(protocol):
    def fake(req,timeout):
        hdr={k.lower():v for k,v in req.header_items()}
        b=json.loads(req.data)
        if protocol=='gemini':
            assert hdr['x-goog-api-key']=='TEST' and req.full_url.endswith('example:generateContent')
            raw=b['contents'][0]['parts'][0]['text'];prompt=b['systemInstruction']['parts'][0]['text']
            obj=dict(candidates=[dict(content=dict(parts=[dict(text=answer)]))])
        else:
            assert b['model']=='example'
            if protocol=='anthropic':
                assert hdr['x-api-key']=='TEST' and hdr['anthropic-version']=='2023-06-01'
                raw=b['messages'][0]['content'];prompt=b['system']
                obj=dict(content=[dict(type='text',text=answer)])
            else:
                assert hdr['authorization']=='Bearer TEST'
                if protocol=='responses':
                    raw=b['input'];prompt=b['instructions']
                    obj=dict(output=[dict(type='reasoning'),dict(type='message',content=[dict(type='output_text',text=answer)])])
                else:
                    prompt=b['messages'][0]['content'];raw=b['messages'][1]['content']
                    obj=dict(choices=[dict(message=dict(content=answer))])
        assert json.loads(raw)=={'1':'今日は','2':'元気？'} and '漫画译者' in prompt
        return io.BytesIO(json.dumps(obj).encode())
    o=dict(base,engine=protocol)
    if protocol=='gemini':o['endpoint']+='/models/{model}:generateContent'
    with patch('urllib.request.OpenerDirector.open',side_effect=fake):
        assert worker.translate(groups,o)==['今天','你好吗？']
    print(protocol,'ok')
for engine in ['deep','zai','kimi','ark','bailian','minimax','step','chat','responses','anthropic','gemini']:test_request(engine)
for invalid in ['{"1":"x"}','{"1":"x","1":"a","2":"b"}','{"1":"x","2":""}']:
    try:providers.unpack(invalid,2)
    except ValueError:continue
    raise AssertionError(invalid)
import paddle_cloud as cloud
states=[{'jobId':'test'},{'state':'running'},{'state':'done','resultUrl':{'jsonUrl':'https://example.org/results'}}]
def request(req,timeout):
    assert req.get_header('Authorization')=='Bearer TEST'
    if req.data:
        assert req.full_url==cloud.JOBS and b'PP-OCRv6' in req.data and b'name="file"' in req.data
    else:assert req.full_url.endswith('/test')
    return io.BytesIO(json.dumps({'data':states.pop(0)}).encode())
def results(link,timeout):
    assert link=='https://example.org/results'
    record=dict(result={'ocrResults':[dict(prunedResult=dict(rec_texts=['原文'],rec_polys=[[[1,1],[10,1],[10,11],[1,11]]],rec_scores=[.99]))]})
    return io.BytesIO(json.dumps(record).encode())
with patch('urllib.request.OpenerDirector.open',side_effect=request),patch('urllib.request.urlopen',side_effect=results),patch('time.sleep'):
    assert cloud.recognize(Image.new('RGB',(20,20)),'TEST')==[((1,1,11,12),'原文',.99)]
assert cloud.parse_rows([b'{"result":{"ocrResults":[{"prunedResult":{"rec_texts":["test"],"rec_boxes":[[0,0,8,9]]}}]}}'],20,20)==[((0,0,9,10),'test',1)]
print('AI Studio file upload, polling, JSONL polygons and boxes ok')
