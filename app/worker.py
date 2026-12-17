import sys,os,json,urllib.request as http,urllib.parse as url,hashlib,subprocess,time,uuid,shutil,base64,re
from pathlib import Path
sys.stdout.reconfigure(encoding='utf-8')
sys.stdin.reconfigure(encoding='utf-8')
def emit(kind,**values):
    print(json.dumps(dict(kind=kind,**values),ensure_ascii=False),flush=True)
import offline
from providers import diagnostic,generate,make_prompt,unpack
from paddle_cloud import recognize
def translate(groups,o):
    system,raw=make_prompt(groups,o)
    if o['engine']=='local':
        answer=offline.complete(system,raw,o,emit)
    else:
        answer=generate(system,raw,o)
    values=unpack(answer,len(groups))
    # Only flag clear whole-page mismatches. Single names and short SFX are ambiguous.
    if o['engine']!='local' and o['target'].endswith('Chinese'):
        text=' '.join(values)
        if (sum(bool(re.search('[ぁ-ヿ]',g['text'])) for g in groups)>=2
                and not re.search(r'[\u3400-\u9fff]',text) and len(re.findall('[A-Za-z]+',text))>=8):
            raise ValueError('疑似返回英文，请检查模型或自定义接口的合并指令选项 · Unexpected English output')
    return values
def run(o):
    if o['action']=='studio':
        try:
            if o['cmd']=='prepare':
                from studio import decode, LIMIT
                if o['target'] not in ('Simplified Chinese','Traditional Chinese','English'):
                    raise ValueError('请选择翻译语言 · Select a target language')
                doc=process_pages(o,decode(o['source']).convert('RGB'))
                if len(o['source'])+len(json.dumps(doc,ensure_ascii=False).encode('utf8'))>LIMIT:
                    raise ValueError('工程过大，请先分页 · Split the page first')
                emit('studio',doc=doc)
            elif o['cmd']=='translate':
                result=translate([{'text':o['text']}],o)
                emit('studio',translation=result[0])
            else:
                from studio import handle
                emit('studio',**handle(o))
        except Exception as ex:
            msg=str(ex)[:180] if type(ex) is ValueError and o['cmd']!='translate' else '操作失败，请检查文件、模型或接口设置 · Check file, models or provider'
            for key in ('key','paddle'):
                if o.get(key):msg=msg.replace(o[key],'***')
            emit('studio',error=msg)
        return
    if o['action'] in ('listModels','probe'):
        try:
            result=diagnostic(o)
        except Exception as e:
            result={'error':str(e)[:150] if type(e) is ValueError else '接口响应异常 · Unexpected response'}
        emit('diagnostic',token=o['token'],**result)
        return
    if o['action'] in ('download','delete'):
        offline.manage(o,emit);emit('installed',**offline.inspect());return
    process_pages(o)

def process_pages(o,studio_page=None):
    """Use the same pipeline for file batches and a single in-memory editor page."""
    import restoration,lettering
    if not lettering.select(o.get('letterFont')):emit('fontFallback')
    preview=o.get('target')=='mask'
    boost=o.get('handwriting',False)
    mode='cpu' if preview else o.get('repairDevice','auto')
    gpu=restoration.device(mode)
    if gpu:
        sys.path.insert(0,str(Path('dml').resolve()))
        try:import onnxruntime
        except (ImportError,OSError):
            sys.path.pop(0)
            gpu=None
    from layout import open_image,detect,read,group,erase,render,np
    if studio_page is None:
        paths=list(map(Path,o['files']))
        out=Path('output')/(time.strftime('%Y%m%d-%H%M%S')+'-'+uuid.uuid4().hex[:5])
        out.mkdir(parents=True)
    else:
        paths=[None]
    failures=[];done=[];project_errors=[]
    def retain(filename,arr,clean,mask,groups,values):
        if o.get('keepProject'):
            try:
                from studio import retain_project
                retain_project(filename,arr,clean,mask,groups,values,o['target'],o.get('letterFont',''))
            except Exception:
                project_errors.append(filename.name)
    total=len(paths)
    # Don't keep the DirectML session in VRAM while loading a GGUF per page.
    # Keep only text/coordinates in memory and reopen each unchanged source.
    split=not preview and total>1 and gpu and o.get('engine')=='local' and o.get('backend')!='cpu'
    pending={}
    def stamp(path):
        stat=path.stat()
        return stat.st_size,stat.st_mtime_ns
    def stage(code):
        offset={'ocr':.06,'boost':.16,'translate':.32,'erase':.55,'layout':.92,'maskPreview':.88}[code]
        if split:
            progress=(.75+.25*(index+(offset-.55)/.45)/total if code in ('erase','layout')
                      else .75*(index+offset/.55)/total)
        else:progress=(index+offset)/total
        emit('stage',index=index,total=total,step=code,file=path.name if path else '',progress=progress)
    def translate_page(path):
        stage('ocr')
        im=studio_page if studio_page is not None else open_image(path)
        arr=np.array(im)
        boxes=None
        det,rec=o.get('det','small'),o.get('rec','small')
        if o['ocr']=='paddle':
            lines=recognize(im,o['paddle'],o['method'])
        elif o['ocr']=='local':
            boxes=detect(arr,det)
            lines=read(arr,boxes,rec)
        else:raise ValueError('Unknown OCR provider')
        score=None
        if boost:
            from handwriting import enhance
            stage('boost')
            score=mask_score(arr)
            groups=group(enhance(arr,lines,det,rec,score,boxes),prefiltered=True)
        else:
            groups=group(lines)
        if not groups:raise ValueError('No text detected')
        if preview:return arr,groups,None,score
        stage('translate')
        # Do not retain a full-resolution segmentation map per page in split batches.
        return arr,groups,translate(groups,o),None if split else score
    import masking
    enhanced=o.get('maskMode','auto')!='basic' and offline.available('ctd')
    def mask_score(arr):
        nonlocal enhanced
        if enhanced:
            try:return masking.glyphs(arr)
            except Exception:
                emit('maskFallback')
                enhanced=False
    def finish_page(arr,groups,values,score):
        nonlocal gpu
        stage('maskPreview' if preview else 'erase')
        if score is None:score=mask_score(arr)
        prepared=masking.build(arr,groups,score)
        del score
        if preview:
            from PIL import Image
            filename=out/('%04d_'%(index+1)+path.stem[:90]+'_mask.png')
            retain(filename,arr,None,prepared[0],groups,None)
            arr[prepared[0]>0]=(238,25,67)
            Image.fromarray(arr).save(filename)
            done.append(str(filename.resolve()))
            return
        def repair_status():
            emit('repairing',name='DirectML · '+gpu['name'] if gpu else 'CPU',
                 fallback=not gpu and mode!='cpu' and (mode!='auto' or bool(restoration.adapters())),
                 current=index+1,total=total)
        repair_status()
        if gpu:
            try:clean=erase(arr,groups,gpu['id'],prepared)
            except Exception:
                restoration.session.cache_clear()
                gpu=None
                repair_status()
        if not gpu:clean=erase(arr,groups,prepared=prepared)
        stage('layout')
        if studio_page is not None:
            from studio import project_data
            return project_data(clean,None,groups,values,o['target'],o.get('letterFont',''))
        filename=out/('%04d_'%(index+1)+path.stem[:90]+'.png')
        render(clean,groups,values,o.get('target')).save(filename)
        retain(filename,arr,clean,None,groups,values)
        done.append(str(filename.resolve()))
    def fail(e):
        msg=str(e)[:220]
        for k in ('key','paddle'):
            if o.get(k):msg=msg.replace(o[k],'***')
        failures.append(path.name+' · '+msg)
    if studio_page is not None:
        index,path=0,None
        return finish_page(*translate_page(path))
    if split:
        for index,path in enumerate(paths):
            try:
                source=stamp(path)
                pending[index]=(source,*translate_page(path)[1:])
            except Exception as e:fail(e)
    for index,path in enumerate(paths):
        try:
            if not split:finish_page(*translate_page(path))
            elif index in pending:
                source,groups,values,_=pending.pop(index)
                if source!=stamp(path):raise ValueError('原图已更改 · Source changed during translation')
                finish_page(np.array(open_image(path)),groups,values,None)
        except Exception as e:fail(e)
        fraction=(index+1)/total
        emit('count',current=index+1,total=total,errors=len(failures),progress=.75+.25*fraction if split else fraction)
    if failures:(out/'errors.txt').write_text('\n'.join(failures),encoding='utf8')
    emit('done',folder=str(out.resolve()),image=done[0] if len(paths)==1 and done else '',success=len(done),total=len(paths),error=failures[0] if failures else '',projectErrors=len(project_errors))
if __name__=='__main__':
    try:
        if '--inventory' in sys.argv:emit('inventory',**offline.inspect())
        else:run(json.loads(sys.stdin.readline()))
    except Exception as ex:emit('error',message=str(ex)[:240])
