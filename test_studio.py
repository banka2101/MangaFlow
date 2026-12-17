"""Run with the portable runtime and app on sys.path. No remote providers."""
import os, tempfile, unittest
from unittest.mock import patch
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
import studio, worker, layout
from layout import render


class StudioTests(unittest.TestCase):
    def setUp(self):
        self.old = Path.cwd()
        self.tmp = tempfile.TemporaryDirectory()
        os.chdir(self.tmp.name)
        self.page = Image.new('RGB', (220, 160), 'white')
        ImageDraw.Draw(self.page).rectangle((36,40,49,80), fill='black')
        self.mask = Image.new('RGBA', self.page.size)
        ImageDraw.Draw(self.mask).rectangle((34,39,51,81), fill='red')
        self.doc = dict(version=1, source=studio.png(self.page), mask=studio.png(self.mask), layers=[])

    def tearDown(self):
        os.chdir(self.old)
        self.tmp.cleanup()

    def test_repair_and_roundtrip(self):
        clean = studio.handle(dict(cmd='repair',base=self.doc['source'],mask=self.doc['mask'],fast=True))
        self.assertEqual(studio.decode(clean['base']).getpixel((40,50)),(255,255,255))
        self.doc.update(clean)
        folder = studio.handle(dict(cmd='save',doc=self.doc))['folder']
        project = Path(folder)/'page.mflow'
        self.assertEqual(studio.open_page(project)['doc'], self.doc)
        folder2 = studio.handle(dict(cmd='export',png=clean['base']))['folder']
        self.assertNotEqual(folder,folder2)
        with Image.open(Path(folder2)/'page.png') as im:
            self.assertEqual(im.size,self.page.size)
            self.assertEqual(im.convert('RGB').tobytes(),studio.decode(clean['base']).tobytes())

    def test_auto_layers(self):
        path = Path('output/job/page.png')
        clean = Image.new('RGB', self.page.size, 'white')
        g = dict(text='テスト',box=[20,15,110,140],vertical=True,lines=[[35,20,60,124]])
        for text,target in [('来试试','Simplified Chinese'),('Hello world','English'),('游戏 Speed','Simplified Chinese')]:
            studio.retain_project(path,np.asarray(self.page),clean,None,[g],[text],target)
            doc = studio.open_page(path)['doc']
            layer = doc['layers'][0]
            self.assertEqual(layer['translation'],text)
            composited=clean.copy()
            sprite=studio.decode(layer['sprite'])
            composited.paste(sprite,(20,15),sprite)
            diff=np.abs(np.array(composited,dtype=int)-np.array(render(clean,[g],[text],target),dtype=int))
            self.assertLess(diff.mean(),0.6)
        studio.retain_project(path,np.asarray(self.page),None,np.array(self.mask)[:,:,3],[g],None,'mask')
        self.assertEqual(studio.open_page(path)['doc']['layers'][0]['translation'],'')
        self.assertIn('mask',studio.open_page(path)['doc'])

    def test_translation_projects_are_opt_in(self):
        self.page.save('page.png')
        opts = dict(action='run',engine='local',target='English',ocr='local',
                    maskMode='basic',repairDevice='cpu',files=['page.png'])
        line = ((32,32,60,90),'こんにちは',.99)
        with patch.object(worker,'emit'), patch.object(layout,'detect',return_value=[line[0]]), \
             patch.object(layout,'read',return_value=[line]), \
             patch.object(worker,'translate',return_value=['Hello']), \
             patch.object(layout,'erase',return_value=self.page):
            worker.run(opts)
            plain = next(Path('output').rglob('*.png'))
            self.assertFalse(studio.project_path(plain).exists())
            worker.run(dict(opts,keepProject=True))
            edited = next(p for p in Path('output').rglob('*.png') if p!=plain)
            layer = studio.open_page(edited)['doc']['layers'][0]
            self.assertEqual(layer['translation'],'Hello')
            self.assertFalse(layer['vertical'])

    def test_studio_preparation_in_memory(self):
        opts = dict(action='studio',cmd='prepare',source=self.doc['source'],
                    engine='local',target='English',ocr='local',handwriting=True,
                    maskMode='basic',repairDevice='cpu',letterFont='')
        line = ((32,32,60,90),'こんにちは',.99)
        events = []
        clean = Image.new('RGB',self.page.size,'white')
        with patch.object(worker,'emit',side_effect=lambda kind,**values:events.append((kind,values))), \
             patch.object(layout,'detect',return_value=[line[0]]), \
             patch.object(layout,'read',return_value=[line]), \
             patch('handwriting.enhance',return_value=[line]) as enhance, \
             patch.object(worker,'translate',return_value=['Hello']), \
             patch.object(layout,'erase',return_value=clean) as erase:
            worker.run(opts)
        self.assertEqual([v['step'] for k,v in events if k=='stage'],
                         ['ocr','boost','translate','erase','layout'])
        enhance.assert_called_once()
        self.assertTrue(erase.call_args.kwargs['prepared'][0].any())
        self.assertEqual(events[-1][0],'studio')
        doc = events[-1][1]['doc']
        self.assertNotIn('source',doc)
        self.assertNotIn('mask',doc)
        self.assertEqual(studio.decode(doc['base']).tobytes(),clean.tobytes())
        self.assertEqual(doc['layers'][0]['translation'],'Hello')
        self.assertFalse(doc['layers'][0]['vertical'])
        self.assertIn('sprite',doc['layers'][0])
        self.assertFalse(Path('output').exists())
        doc.update(source=opts['source'],font='a'*24)
        doc['layers'][0]['font']='b'*24
        path=Path('reopen.mflow')
        studio.write_project(path,doc)
        self.assertEqual(studio.open_page(path)['doc'],doc)

    def test_failed_prepare_does_not_write_or_expose_credentials(self):
        opts=dict(action='studio',cmd='prepare',source=self.doc['source'],target='English',
                  ocr='paddle',method='PP-OCRv6',paddle='test-token',key='test-secret',repairDevice='cpu')
        with patch.object(worker,'emit') as emit, \
             patch.object(worker,'recognize',side_effect=ValueError('test-token test-secret')), \
             patch.object(worker,'translate') as translate:
            worker.run(opts)
        emit.assert_called_with('studio',error='*** ***')
        translate.assert_not_called()
        self.assertFalse(Path('output').exists())

    def test_reject_bad_input(self):
        with self.assertRaises(ValueError):
            studio.validate(dict(self.doc,font='file:///external.ttf'))
        with self.assertRaises(ValueError):
            studio.validate(dict(self.doc,base='https://invalid'))
        with self.assertRaises(ValueError):
            studio.validate(dict(self.doc,mask=studio.png(Image.new('RGB',(5,5)))))
        with self.assertRaises(ValueError):
            studio.validate(dict(self.doc,layers=[dict(box=[0,1,256,170],text='',translation='')]))
        with self.assertRaises(ValueError):
            studio.repair(self.page,Image.new('RGBA',self.page.size),True)


if __name__=='__main__':
    unittest.main()
