"""Simulate a failing GPU and ensure the batch switches only once."""
from pathlib import Path
from unittest.mock import patch
import tempfile,os
import restoration,worker,layout
from PIL import Image
device=dict(id=7,name='example GPU',memory=1024)
attempts=[]
def erase(a,groups,gpu=None,prepared=None):
    attempts.append(gpu)
    if gpu is not None:raise RuntimeError('Driver error')
    return Image.fromarray(a)
def noop(*args,**kwargs):pass
with patch.object(restoration,'adapters',return_value=[device]):
    assert restoration.device('auto')==restoration.device('7')==device
    assert not restoration.device('cpu') and not restoration.device('12')
    with tempfile.TemporaryDirectory(dir='../build') as folder:
        cwd=Path.cwd()
        try:
            os.chdir(folder)
            Image.new('RGB',(128,128),'white').save('page.png')
            with patch.object(worker,'emit',side_effect=noop),patch.object(worker,'translate',return_value=['OK']),\
                 patch.object(layout,'detect',return_value=[]),patch.object(layout,'read',return_value=[]),\
                 patch.object(layout,'group',return_value=[{'lines':[]}]),patch.object(layout,'render',side_effect=lambda im,*args:im),\
                 patch.object(layout,'erase',side_effect=erase):
                worker.run(dict(action='run',maskMode='basic',ocr='local',files=['page.png']*2,repairDevice='auto'))
            assert attempts==[7,None,None]
            assert len(list(Path('output').rglob('*.png')))==2
        finally:os.chdir(cwd)
print('GPU fallback across pages passed')
