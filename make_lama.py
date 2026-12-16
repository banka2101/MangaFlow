import sys
sys.path.insert(0,'build/graph')
import onnx
from pathlib import Path
import struct,zlib,hashlib,json
m=onnx.load('app/models/lamalarge.onnx')
g=m.graph
for i in g.input:
    for k,v in zip((0,2,3),(1,1024,1024)):i.type.tensor_type.shape.dim[k].dim_value=v
for n in g.node:
    if '/rttn/' in n.name:
        if n.name.endswith(('/Unsqueeze_2','/Unsqueeze_3','/Squeeze','/Squeeze_1')):
            n.op_type='Identity'
            del n.input[1:]
        elif n.name.split('/')[-1] in ['MatMul_'+str(k) for k in range(2,6)]:
            # DFT matrix is symmetric.
            n.input.reverse()
    if n.op_type=='Einsum':
        assert n.attribute[0].s==b'ij,jk->ik'
        n.op_type='MatMul'
        del n.attribute[:]
# Ship only the optimized graph. Reuse the installed weight tensors verbatim.
original=Path('app/models/lamalarge.onnx').read_bytes()
assert hashlib.sha256(original).hexdigest()==json.loads(Path('app/catalog.json').read_text(encoding='utf8'))['lama']['assets'][0]['hash']
data=m.SerializeToString()
start=original.index(g.initializer[0].SerializeToString())
last=g.initializer[-1].SerializeToString()
end=original.index(last)+len(last)
pos=data.index(original[start:end])
patch=struct.pack('<III',start,end,pos)+data[:pos]+data[pos+end-start:]
assert len(patch)<10000000
Path('app/lama.dml').write_bytes(zlib.compress(patch,9))
