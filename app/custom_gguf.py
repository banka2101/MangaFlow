"""Discover local text GGUF files without executing them or trusting UI paths."""
import hashlib,os,re,struct
from pathlib import Path

def scan(root,catalog):
    known={a['file'].casefold() for row in catalog.values() if row['kind']=='llm' for a in row['assets']}
    files={}
    for p in root.iterdir():
        if p.suffix.lower()!='.gguf' or p.name.casefold() in known:continue
        if p.name.lower().startswith(('mmproj','adapter-','lora-')):continue
        try:
            if p.is_symlink() or p.is_junction() or not p.is_file():continue
            with p.open('rb') as f:
                if f.read(8) not in (b'GGUF\x02\0\0\0',b'GGUF\x03\0\0\0'):continue
            files[p.name]=p.stat().st_size
        except OSError:continue
    for name in sorted(files,key=str.casefold):
        match=re.fullmatch(r'(.+)-(\d{5})-of-(\d{5})(\.gguf)',name,re.I)
        parts=[name]
        if match:
            stem,index,n,ext=match.groups()
            if int(index)!=1 or not 1<=int(n)<=len(files):continue
            parts=[f'{stem}-{i:05d}-of-{n}{ext}' for i in range(1,int(n)+1)]
            if any(p not in files for p in parts):continue
        key='user-'+hashlib.sha256(name.encode('utf8')).hexdigest()[:24]
        yield dict(id=key,kind='custom',name=name,installed=True,size=sum(files[p] for p in parts))

def resolve(root,catalog,key):
    for row in scan(root,catalog):
        if row['id']==key:return root/row['name']
    raise ValueError('找不到所选 GGUF，请刷新列表 · Missing local GGUF')

def template(path,choice):
    if choice in ('gem2','q35','q4','distill','chatml','native'):return choice
    # Read the embedded chat template, never infer a model family from a renamed file.
    with path.open('rb') as f:
        data=f.read(32*1024*1024)
    key=b'tokenizer.chat_template'
    i=data.find(key)
    if i>=0 and i+len(key)+12<=len(data):
        typ,length=struct.unpack_from('<IQ',data,i+len(key))
        j=i+len(key)+12
        if typ==8 and length<=262144:
            t=data[j:j+length].decode('utf8','replace')
            if '<|turn>' in t and '<turn|>' in t:return 'gem2'
            if '<｜Assistant｜>' in t and '<think>' in t:return 'distill'
            if '<|im_start|>' in t:
                if 'Reasoning effort is set to' in t:return 'q4'
                return 'q35' if '<think>' in t else 'chatml'
    return 'native'
