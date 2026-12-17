from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
root=Path('app')
dest=Path('MangaFlow-Windows-x64.zip')
tmp=dest.with_suffix('.zip.tmp')
with ZipFile(tmp,'w',ZIP_DEFLATED,compresslevel=2) as z:
 z.write('LICENSE','MangaFlow/LICENSE')
 for p in root.rglob('*'):
  if not p.is_file():continue
  rel=p.relative_to(root)
  if rel.parts[0] not in {'runtime','ui','llama','models','dml','licenses'} and not (len(rel.parts)==1 and (p.suffix.lower()=='.py' or p.name in {'MangaFlow.exe','prompt.txt','使用说明.md','version.json','catalog.json','lama.dml','WebView2-LICENSE.txt','WebView2-NOTICE.txt','WebView2Loader.dll','Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll'})):continue
  if rel.parts[:2]==('runtime','bin') or p.is_symlink() or p.suffix.lower() in {'.log','.bak','.pdb','.db','.tmp'}:continue
  if rel.parts[0]=='models' and rel.parts[1] not in {'ctd.onnx','lamalarge.onnx','PP-OCRv6_det_small.onnx','PP-OCRv6_rec_small.onnx','runtime-vulkan'}:continue
  if p.suffix=='.whl':continue
  if rel.parts[0] in ('data','output','demo') or '__pycache__' in p.parts or p.suffix.lower() in ['.part','.gguf','.pyc'] or p.name=='Check.exe':continue
  if p.is_file():z.write(p,'MangaFlow/'+rel.as_posix())
with ZipFile(tmp) as z:
 assert z.testzip() is None
 assert z.read('MangaFlow/LICENSE') == Path('LICENSE').read_bytes()
 for name in ('providers.py','adapters.py','transport.py','worker.py','handwriting.py','studio.py','ui/studio.js','ui/studio.css','ui/help.js','ui/index.html','ui/style.css'):
  assert z.read('MangaFlow/'+name) == (root/name).read_bytes()
 assert not any(i.startswith(('MangaFlow/data/','MangaFlow/demo/','MangaFlow/output/')) for i in z.namelist())
 for name in ['MangaFlow.exe','runtime/python.exe','ui/app.js','models/lamalarge.onnx','models/ctd.onnx','masking.py','custom_gguf.py','lettering.py','llama/llama-completion.exe','models/PP-OCRv6_det_small.onnx','models/PP-OCRv6_rec_small.onnx','paddle_cloud.py','updates.py','version.json','restoration.py','lama.dml','dml/onnxruntime/capi/DirectML.dll','models/runtime-vulkan/llama-completion.exe']: assert 'MangaFlow/'+name in z.namelist()
 print(len(z.namelist()),tmp.stat().st_size)
tmp.replace(dest)
