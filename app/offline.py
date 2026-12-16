"""Portable model files and llama.cpp backends. No downloads on startup."""
import custom_gguf
import tempfile,ctypes,hashlib,json,os,re,shutil,subprocess,zipfile,urllib.request as http
from pathlib import Path

root=Path('models').resolve()
catalog=json.loads(Path('catalog.json').read_text(encoding='utf8'))
def location(name):
    if not re.fullmatch(r'[\w.-]+',name) or name in ('.','..'):raise ValueError('Bad filename')
    p=root/name
    if p.is_symlink() or p.is_junction():raise ValueError('Linked path')
    return p

def program(key):
    return (Path('llama') if key=='cpu' else location('runtime-'+key))/'llama-completion.exe'

def valid(a):
    p=location(a['file'])
    return p.is_file() and p.stat().st_size==a['size']

def available(key):
    entry=catalog[key]
    if entry['kind']=='backend':
        return program(key).is_file() and program(key).with_name('ggml-'+key+'.dll').is_file() and program(key).with_name('ready.txt').is_file()
    return all(valid(a) for a in entry['assets'])

def devices(key):
    if not available(key):return []
    try:
        run=subprocess.run([str(program(key)),'--list-devices'],timeout=15,capture_output=True,creationflags=subprocess.CREATE_NO_WINDOW)
        return re.findall(r'(?im)^\s*((?:CUDA|Vulkan)\d+):\s*([^\r\n]+?)\s*(?:\(\d+ MiB[^\r\n]*\)|\r?$)',(run.stdout+run.stderr).decode('utf8','replace'))
    except (OSError,subprocess.TimeoutExpired):return []

def hardware():
    cuda=[]
    try:
        driver=ctypes.WinDLL('nvcuda.dll',winmode=0x800)
        count=ctypes.c_int()
        if driver.cuInit(0)==0 and driver.cuDeviceGetCount(ctypes.byref(count))==0:
            for i in range(count.value):
                name=ctypes.create_string_buffer(256)
                if driver.cuDeviceGetName(name,len(name),i)==0:cuda.append(name.value.decode('utf8','replace'))
    except (OSError,AttributeError):pass
    return cuda

def inspect():
    found={k:devices(k) for k in ('cuda','vulkan')}
    entries=[]
    for key,row in catalog.items():
        assets=row['assets']
        installed=available(key)
        partial=any(location(a['file']+'.part').exists() or location(a['file']).exists() for a in assets)
        entries.append(dict(id=key,name=row['name'],kind=row['kind'],source=row['source'],size=sum(a['size'] for a in assets),installed=installed,partial=partial and not installed,link=assets[0]['url'].split('/resolve/')[0] if row['kind']!='backend' else 'https://github.com/ggml-org/llama.cpp/releases/tag/b13304'))
    vk=[]
    info=Path(os.environ['WINDIR'])/'System32'/'vulkaninfo.exe'
    if info.is_file() and not found['vulkan']:
        try:
            output=subprocess.run([str(info),'--summary'],timeout=6,capture_output=True,creationflags=subprocess.CREATE_NO_WINDOW)
            vk=re.findall(r'deviceName\s*=\s*([^\r\n]+)',output.stdout.decode('utf8','replace'))
        except (OSError,subprocess.TimeoutExpired):pass
    from restoration import adapters
    entries.extend(custom_gguf.scan(root,catalog))
    import lettering
    return dict(items=entries,fonts=lettering.inventory(),cuda=hardware(),devices=found,vulkan=vk,graphics=adapters())

def transfer(a,progress):
    dest=location(a['file']);part=location(a['file']+'.part')
    if valid(a):
        with dest.open('rb') as f:
            if hashlib.file_digest(f,'sha256').hexdigest()==a['hash']:return
        raise ValueError('Unexpected existing file · '+dest.name)
    if dest.exists():raise ValueError('Remove incomplete file first · '+dest.name)
    if part.exists() and part.stat().st_size>a['size']:raise ValueError('Invalid partial file')
    error=None
    for url in [a['url']]+([a['alt']] if 'alt' in a else []):
        offset=part.stat().st_size if part.exists() else 0
        if offset==a['size']:break
        req=http.Request(url,headers={'Accept':'application/octet-stream','User-Agent':'MangaFlow/3'})
        if offset:req.add_header('Range',f'bytes={offset}-')
        try:
            with http.urlopen(req,timeout=80) as resp:
                if resp.status==206:
                    if not resp.headers.get('Content-Range','').startswith(f'bytes {offset}-'):raise ValueError('Range mismatch')
                else:offset=0
                with part.open('ab' if offset else 'wb') as fd:
                    while chunk:=resp.read(1024*1024):
                        if fd.tell()+len(chunk)>a['size']:raise ValueError('File size mismatch')
                        fd.write(chunk);progress(fd.tell())
            if part.stat().st_size==a['size']:break
        except OSError as ex:error=ex
    if not part.exists() or part.stat().st_size!=a['size']:raise error or ValueError('Incomplete download')
    with part.open('rb') as f:actual=hashlib.file_digest(f,'sha256').hexdigest()
    if actual!=a['hash']:
        part.unlink();raise ValueError('SHA-256 mismatch')
    part.replace(dest)

def install_backend(key):
    folder=program(key).parent
    folder.mkdir(exist_ok=True)
    names=[]
    for a in catalog[key]['assets']:
        with zipfile.ZipFile(location(a['file'])) as z:
            for info in z.infolist():
                n=Path(info.filename).name
                if not (n.lower().endswith('.dll') or n=='llama-completion.exe' or n.startswith('LICENSE')):continue
                if not re.fullmatch(r'[\w.-]+',n) or (folder/n).is_symlink():raise ValueError('Invalid runtime file')
                with z.open(info) as src,(folder/n).open('wb') as out:shutil.copyfileobj(src,out)
                names.append(n)
    (folder/'ready.txt').write_text('\n'.join(names))
    if not available(key):raise ValueError('Backend incomplete')
    for a in catalog[key]['assets']:location(a['file']).unlink()

def manage(o,emit):
    key=o['id'];row=catalog[key];assets=row['assets']
    if o['action']=='delete':
        if row['kind']=='backend':
            folder=program(key).parent
            if folder.is_dir():
                for f in folder.iterdir():
                    if f.is_file() and (f.suffix=='.dll' or f.name in ('llama-completion.exe','ready.txt') or f.name.startswith('LICENSE')):f.unlink()
                if not any(folder.iterdir()):folder.rmdir()
        for a in assets:
            for suffix in ('','.part'):location(a['file']+suffix).unlink(missing_ok=True)
        return
    total=sum(a['size'] for a in assets)
    free=shutil.disk_usage(root).free
    needed=sum(a['size']-(a['size'] if valid(a) else (location(a['file']+'.part').stat().st_size if location(a['file']+'.part').exists() else 0)) for a in assets)
    if free<needed+(total*4 if row['kind']=='backend' else 0):raise ValueError('磁盘剩余空间不足 · Low disk space')
    prev=-1;done=0
    def progress(n):
        nonlocal prev
        pc=min(99,int((done+n)*100/total))
        if pc!=prev:emit('download',percent=pc);prev=pc
    for a in assets:
        transfer(a,progress);done+=a['size']
    if row['kind']=='backend':install_backend(key)

QWEN_CHATML={'q35','q352','q359','q3','q4'}

class IncompleteTranslation(ValueError):
    pass

def local_prompt(key,system,raw):
    # llama-completion supplies BOS from the tokenizer. Do not duplicate it.
    # Render explicit non-thinking turns before constraining completion tokens.
    if key=='native':return system+'\n\n'+raw
    if key=='chatml':return '<|im_start|>system\n'+system+'<|im_end|>\n<|im_start|>user\n'+raw+'<|im_end|>\n<|im_start|>assistant\n'
    if key in QWEN_CHATML:
        prefix='<|im_start|>system\nReasoning effort is set to off.<|im_end|>\n' if key=='q4' else ''
        end='<think></think>' if key=='q4' else '<think>\n\n</think>\n\n'
        return (prefix+'<|im_start|>system\n'+system+'<|im_end|>\n<|im_start|>user\n'+raw+
                '<|im_end|>\n<|im_start|>assistant\n'+end)
    if key in ('gem2','gem4'):
        return '<|turn>system\n'+system+'<turn|>\n<|turn>user\n'+raw+'<turn|>\n<|turn>model\n'
    if key=='distill':
        return system+'<｜User｜>'+raw+'<｜Assistant｜><think>\n\n</think>\n\n'
    raise ValueError('Missing model template · '+key)

def complete(system,raw,o,emit):
    key=o['localId']
    if key.startswith('user-'):
        path=custom_gguf.resolve(root,catalog,key)
        key=custom_gguf.template(path,o.get('ggufTemplate','auto'))
    else:
        row=catalog[key]
        if row['kind']!='llm' or not available(key):raise ValueError('Model unavailable')
        path=location(row['assets'][0]['file'])
    texts=list(json.loads(raw).values())
    def translate_part(part,depth=0):
        # Local IDs always restart at 1. Only merge fully validated subgroups.
        if len(part)>32 or (len(part)>1 and sum(map(len,part))>3000):
            mid=len(part)//2
            return translate_part(part[:mid])+translate_part(part[mid:])
        body={str(i):v for i,v in enumerate(part,1)}
        try:
            return run_prompt(path,system,body,key,o,emit,depth)
        except IncompleteTranslation:
            if depth>=2:raise
            emit('localRetry',count=len(part))
            if len(part)==1:return translate_part(part,2)
            mid=len(part)//2
            return translate_part(part[:mid],depth+1)+translate_part(part[mid:],depth+1)
    return json.dumps(dict(enumerate(translate_part(texts),1)),ensure_ascii=False)

def run_prompt(model_path,system,body,key,o,emit,depth):
    ids=list(body)
    prompt=local_prompt(key,system,json.dumps(body,ensure_ascii=False))
    schema=dict(type='object',properties={k:dict(type='string',minLength=1) for k in ids},
                required=ids,additionalProperties=False)
    tmp=Path('data/tmp')
    tmp.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(dir=tmp,prefix='prompt-') as folder:
        path=Path(folder)/'request.txt'
        path.write_text(prompt,encoding='utf8')
        path.with_suffix('.json').write_text(json.dumps(schema),encoding='utf8')
        length=len(prompt.encode('utf8'))
        context=next((c for c in (8192,16384,32768,65536,131072) if length+3584<=c),0)
        args=['--offline','-m',str(model_path),'--no-display-prompt','--no-warmup',
              '-c',str(context),'-n','3072','--temp','0' if depth else '0.2','-f',str(path),
              '-no-cnv','--simple-io','-jf',str(path.with_suffix('.json'))]
        if key=='native':
            args[args.index('-no-cnv'):args.index('-no-cnv')+1]=['--jinja','-cnv','-st','--reasoning','off']
        return invoke(args,len(ids),o.get('backend','auto'),emit)

def invoke(args,count,mode,emit):
    from providers import unpack
    errors=[]
    for engine in (['cuda','vulkan','cpu'] if mode=='auto' else [mode,'cpu'] if mode in ('cuda','vulkan') else ['cpu']):
        gpu=[]
        if engine!='cpu':
            choices=devices(engine)
            if not choices:continue
            gpu=['--device',choices[0][0],'-ngl','auto']
        emit('using',name=engine.upper())
        try:
            p=subprocess.run([str(program(engine)),*args,*gpu],stdin=subprocess.DEVNULL,capture_output=True,timeout=1800,creationflags=subprocess.CREATE_NO_WINDOW)
        except subprocess.TimeoutExpired:
            raise ValueError('本地推理超时 · Local inference timed out') from None
        except OSError as exc:
            errors.append(f'{engine}: {exc.winerror}')
            continue
        if p.returncode:
            errors.append(f'{engine}: 0x{p.returncode&0xffffffff:08X}')
            continue
        answer=p.stdout.decode('utf8','replace').strip().removesuffix('[end of text]').strip()
        try:
            return unpack(answer,count)
        except ValueError:
            raise IncompleteTranslation(f"{engine.upper()} · 译文不完整，预期 {count} 条 · Incomplete translation") from None
    raise ValueError('llama.cpp · 推理启动失败 · '+' / '.join(errors))

