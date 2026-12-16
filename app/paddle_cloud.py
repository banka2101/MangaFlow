"""PaddleOCR AI Studio official jobs API. Only the job endpoint receives the token."""
import io,json,uuid,time,urllib.request as http,urllib.parse as url
from providers import NoRedirect

JOBS='https://paddleocr.aistudio-app.com/api/v2/ocr/jobs'
def parse_rows(records,width,height):
    lines=[]
    for line in records:
        if not line.strip():continue
        result=json.loads(line)['result']
        for item in result['ocrResults']:
            data=item['prunedResult']
            if isinstance(data,str):data=json.loads(data)
            texts=data['rec_texts']
            coords=data.get('rec_polys') or data.get('rec_boxes') or data.get('dt_polys') or []
            scores=data.get('rec_scores') or [1]*len(texts)
            if len(texts)!=len(coords) or len(scores)!=len(texts):raise ValueError('PaddleOCR · missing text positions')
            for word,poly,score in zip(texts,coords,scores):
                if isinstance(poly[0],list):
                    xs,ys=zip(*poly)
                else:xs,ys=poly[::2],poly[1::2]
                x,y=max(0,int(min(xs))),max(0,int(min(ys)))
                r,s=min(width,int(max(xs))+1),min(height,int(max(ys))+1)
                if r>x and s>y and word:lines.append(((x,y,r,s),word,float(score)))
    return lines

def recognize(im,token,model='PP-OCRv6'):
    if not token:raise ValueError('AI Studio Access Token required')
    if not model or len(model)>100 or '\n' in model or '\r' in model:raise ValueError('Invalid model')
    buf=io.BytesIO();im.save(buf,'PNG')
    boundary=uuid.uuid4().hex
    options=dict(useDocOrientationClassify=False,useDocUnwarping=False,visualize=False)
    body=bytearray()
    for field,value in [('model',model),('optionalPayload',json.dumps(options))]:
        body.extend(f'--{boundary}\r\nContent-Disposition: form-data; name="{field}"\r\n\r\n{value}\r\n'.encode())
    body.extend(f'--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="page.png"\r\nContent-Type: image/png\r\n\r\n'.encode())
    body.extend(buf.getvalue());body.extend(f'\r\n--{boundary}--\r\n'.encode())
    opener=http.build_opener(NoRedirect)
    def request(path,data=None):
        headers={'Authorization':'Bearer '+token.strip()}
        if data:headers['Content-Type']='multipart/form-data; boundary='+boundary
        with opener.open(http.Request(path,data,headers),timeout=120) as reply:
            result=json.load(reply)
        if result.get('errorCode',0) or not result.get('data'):raise ValueError('PaddleOCR · '+str(result.get('errorMsg','Invalid response'))[:120])
        return result['data']
    job=request(JOBS,bytes(body))['jobId']
    deadline=time.monotonic()+300
    while time.monotonic()<deadline:
        status=request(JOBS+'/'+url.quote(str(job),safe=''))
        if status['state']=='failed':raise ValueError('PaddleOCR · '+str(status.get('errorMsg','Job failed'))[:120])
        if status['state']=='done':
            link=status['resultUrl']['jsonUrl']
            if url.urlsplit(link).scheme!='https':raise ValueError('Invalid result URL')
            with http.urlopen(link,timeout=60) as response:return parse_rows(response,im.width,im.height)
        time.sleep(1.3)
    raise TimeoutError('PaddleOCR · timeout')
