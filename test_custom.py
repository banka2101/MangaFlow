from pathlib import Path
import tempfile,os,sys
import offline,custom_gguf as gg,worker
from unittest.mock import patch
with tempfile.TemporaryDirectory(dir='../build') as temp:
    root=Path(temp).resolve()
    def asset(name):
        (root/name).write_bytes(b'GGUF\x03\0\0\0'+bytes(24))
    asset('mmproj-test.gguf')
    asset('my model-00001-of-00002.gguf')
    (root/'broken.gguf').write_bytes(b'broken')
    assert not list(gg.scan(root,{}))
    asset('my model-00002-of-00002.gguf')
    assert len(list(gg.scan(root,{})))==1
    try:gg.resolve(root,{},'user-../../evil')
    except ValueError:pass
    else:raise AssertionError()
    if '--real' in sys.argv:
        orig=Path('models/Qwen3.5-4B-Q4_K_M.gguf').resolve()
        p=root/'本地 测试.gguf'
        os.link(orig,p)
        r=next(a for a in gg.scan(root,{}) if a['name']==p.name)
        print('Detected',gg.template(p,'auto'),flush=True)
        exe=offline.program('vulkan')
        model_root=offline.root
        with patch.object(offline,'root',root),patch.object(offline,'devices',return_value=[('Vulkan0','GPU')]),patch.object(offline,'program',return_value=exe):
            print(worker.translate([dict(text='スピード？'),dict(text='これはmod13スピードだよ')],dict(localId=r['id'],engine='local',backend='vulkan',target='Simplified Chinese',note='')))
print('Custom GGUF checks passed')
