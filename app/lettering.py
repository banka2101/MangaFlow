"""Read installed Windows font faces. Only opaque IDs cross the UI boundary."""
import hashlib, os, struct
from pathlib import Path
from functools import lru_cache
from PIL import ImageFont

system=Path(os.environ['WINDIR'])/'Fonts'
default=(system/'msyh.ttc',0)

def files():
    roots=[system,Path(os.environ['LOCALAPPDATA'])/'Microsoft/Windows/Fonts']
    paths=set()
    for folder in roots:
        try:paths.update(folder.iterdir())
        except OSError:pass
    # "Install as shortcut" can register a font outside either font folder.
    import winreg
    for hive,folder in zip((winreg.HKEY_LOCAL_MACHINE,winreg.HKEY_CURRENT_USER),roots):
        try:
            with winreg.OpenKey(hive,r'SOFTWARE\Microsoft\Windows NT\CurrentVersion\Fonts') as key:
                for i in range(winreg.QueryInfoKey(key)[1]):
                    _,value,kind=winreg.EnumValue(key,i)
                    if kind in (winreg.REG_SZ,winreg.REG_EXPAND_SZ):
                        paths.add(folder/os.path.expandvars(value))
        except OSError:pass
    for path in sorted(paths):
        if path.suffix.lower() in ('.ttf','.otf','.ttc','.otc') and str(path)[1:3]==':\\' and path.is_file():
            yield path

def face_id(path,index):
    return hashlib.sha256((str(path).casefold()+'#'+str(index)).encode()).hexdigest()[:24]

def unpack(f,fmt):
    return struct.unpack(fmt,f.read(struct.calcsize(fmt)))

def offsets(f):
    if f.read(4)!=b'ttcf':return (0,)
    f.seek(8)
    n,=unpack(f,'>I')
    return unpack(f,'>'+str(n)+'I') if 0<n<=512 else ()

def names(f,offset):
    # SFNT full names (name ID 4) include the face style, including TTC members.
    f.seek(offset+4)
    count,=unpack(f,'>H')
    f.seek(offset+12)
    for _ in range(min(count,256)):
        tag,_,start,size=unpack(f,'>4sIII')
        if tag==b'name':break
    else:return {}
    f.seek(start)
    _,n,strings=unpack(f,'>HHH')
    records=[unpack(f,'>6H') for _ in range(min(n,2048))]
    result={}
    for platform,enc,lang,kind,length,pos in records:
        if kind!=4 or platform not in (0,3) or length>512 or strings+pos+length>size:continue
        f.seek(start+strings+pos)
        name=f.read(length).decode('utf-16-be','ignore').replace('\x00','').strip()
        if name:result.setdefault(lang,name)
    return result

@lru_cache(80)
def load(face,size):
    path,index=face
    return ImageFont.truetype(str(path),size,index=index)

def shape(font,ch):
    m=font.getmask(ch,mode='L')
    return m.size,bytes(m)

@lru_cache(8192)
def supports(face,ch):
    f=load(face,24)
    return ch.isspace() or shape(f,ch)!=missing(face)

@lru_cache(512)
def missing(face):
    return shape(load(face,24),'\U0010ffff')

def inventory():
    entries=[]
    for path in files():
        try:
            with path.open('rb') as stream:
                for i,offset in enumerate(offsets(stream)):
                    labels=names(stream,offset)
                    if not labels:continue
                    face=(path,i)
                    family,style=load(face,24).getname()
                    cn=labels.get(0x804) or labels.get(0x404)
                    en=labels.get(0x409) or next(iter(labels.values()))
                    cjk=supports(face,'漫') and supports(face,'画')
                    if not cjk and not supports(face,'A'):continue
                    entries.append(dict(id=face_id(path,i),zh=cn or en,en=en,family=family,style=style,cjk=cjk))
        except (OSError,ValueError,struct.error,OverflowError):continue
    return entries

selected=default
def select(key):
    global selected
    selected=default
    if not key:return True
    for path in files():
        try:
            with path.open('rb') as stream:
                for i,_ in enumerate(offsets(stream)):
                    if face_id(path,i)==key:
                        load((path,i),24)
                        selected=(path,i)
                        return True
        except (OSError,ValueError,struct.error,OverflowError):continue
    return False

def face_for(ch):
    for face in (selected,default,(system/'simsun.ttc',0),(system/'seguisym.ttf',0),(system/'simsunb.ttf',0)):
        try:
            if supports(face,ch):return face
        except (OSError,ValueError):pass
    return default

def font(size,text=''):
    return load(face_for(text[0]) if text else selected,size)

def runs(text,size):
    previous=None
    start=0
    for i,ch in enumerate(text):
        face=face_for(ch)
        if previous and previous!=face:
            yield text[start:i],load(previous,size)
            start=i
        previous=face
    if previous:yield text[start:],load(previous,size)
