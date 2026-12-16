"""DirectML LaMa graph. The weights come from the installed original, in memory."""
import ctypes as c
from pathlib import Path
import hashlib,struct,uuid,zlib
from functools import lru_cache

@lru_cache(None)
def adapters():
    # DML device_id is the IDXGIFactory::EnumAdapters ordinal.
    class Desc(c.Structure):
        _fields_=[('name',c.c_wchar*128),('vendor',c.c_uint),('device',c.c_uint),
                  ('subsys',c.c_uint),('revision',c.c_uint),('vram',c.c_size_t),
                  ('dedicated',c.c_size_t),('shared',c.c_size_t),('luid',c.c_uint64)]
    ptr=c.c_void_p
    def invoke(obj,index,types=(),*args):
        table=c.cast(obj,c.POINTER(c.POINTER(ptr))).contents
        return c.WINFUNCTYPE(c.c_long,ptr,*types)(table[index])(obj,*args)
    found=[]
    try:
        factory=ptr()
        iid=uuid.UUID('7b7166ec-21c7-44ae-b21a-c9ae321ae369').bytes_le
        if c.WinDLL('dxgi.dll',winmode=0x800).CreateDXGIFactory(iid,c.byref(factory)):return []
        try:
            for idx in range(16):
                adapter=ptr()
                if invoke(factory,7,(c.c_uint,ptr),idx,c.byref(adapter)):break
                try:
                    d=Desc()
                    if invoke(adapter,8,(ptr,),c.byref(d))==0 and d.vendor!=0x1414:
                        found.append(dict(id=idx,name=d.name,memory=d.vram//1048576))
                finally:invoke(adapter,2)
        finally:invoke(factory,2)
    except (OSError,AttributeError):pass
    return sorted(found,key=lambda d:-d['memory'])

def device(mode):
    if mode=='cpu':return None
    return next((d for d in adapters() if mode=='auto' or mode==str(d['id'])),None)

@lru_cache(1)
def session(index):
    import onnxruntime as ort,offline
    if 'DmlExecutionProvider' not in ort.get_available_providers():raise RuntimeError('DirectML unavailable')
    weight=offline.catalog['lama']['assets'][0]
    raw=offline.location(weight['file']).read_bytes()
    if hashlib.sha256(raw).hexdigest()!=weight['hash']:raise ValueError('LaMa SHA-256 mismatch')
    patch=zlib.decompress(Path('lama.dml').read_bytes())
    start,end,pos=struct.unpack_from('<III',patch)
    graph=b''.join((patch[12:12+pos],memoryview(raw)[start:end],patch[12+pos:]))
    del raw
    opt=ort.SessionOptions()
    opt.intra_op_num_threads=2
    opt.enable_mem_pattern=False
    opt.execution_mode=ort.ExecutionMode.ORT_SEQUENTIAL
    opt.log_severity_level=3
    s=ort.InferenceSession(graph,opt,providers=[('DmlExecutionProvider',{'device_id':index}),'CPUExecutionProvider'])
    if 'DmlExecutionProvider' not in s.get_providers():raise RuntimeError('DirectML unavailable')
    return s

def predict(image,mask,index):
    import numpy as np
    h,w=image.shape[-2:]
    pad=((0,0),(0,0),(0,1024-h),(0,1024-w))
    out=session(index).run(None,{'image':np.pad(image,pad,mode='reflect'),'mask':np.pad(mask,pad,mode='reflect')})
    result=out[0][0,:,:h,:w].transpose(1,2,0)
    if not np.isfinite(result).all() or result.max()<=0:raise ValueError('Invalid GPU output')
    return result
