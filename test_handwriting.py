"""Offline checks for OCR fusion, preview and the language-specific layout paths."""
import os
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
import numpy as np
from PIL import Image,ImageChops
import layout,handwriting,worker


class ReaderTests(unittest.TestCase):
    def test_cross_column_duplicate(self):
        columns=[(561,401,593,603),(594,398,630,604)]
        self.assertTrue(handwriting.crosses_columns((557,560,630,604),columns))
        self.assertFalse(handwriting.crosses_columns((557,610,630,655),columns))

    def test_repeated_readings(self):
        img=np.full((160,110,3),255,np.uint8)
        p=np.zeros((160,110))
        p[10:80,10:28]=1
        low=((10,10,28,80),'ここにいる',.61)
        adjacent=((35,10,55,80),'あした',.88)
        primary=[low,adjacent,((80,15,100,130),'ノイズ',.54)]
        self.assertEqual(len(layout.group(primary)[0]['lines']),1)
        with patch.object(handwriting,'extra_pass',return_value=[((34,9,55,79),'あした',.86)]), \
             patch.object(handwriting,'refine',return_value=[]):
            enhanced=handwriting.enhance(img,primary,'small','small',p,[])
        self.assertEqual(sorted(v for b,v,s in enhanced),sorted(['ここにいる','あした']))
        groups=layout.group(enhanced,prefiltered=True)
        self.assertEqual(sum(len(g['lines']) for g in groups),2)

    def test_tiles(self):
        for width,height in [(487,679),(1700,2400),(480,12000)]:
            regions=list(handwriting.windows(width,height))
            self.assertLessEqual(len(regions),36)
            for x in range(0,width,150):
                for y in range(0,height,130):
                    self.assertTrue(any(l<=x<r and t<=y<b for l,t,r,b in regions))

    def test_high_confidence_annotation(self):
        img=np.full((50,220,3),255,np.uint8)
        original=[((8,8,207,46),'※健全な職場です',.94)]
        cropped=[((22,9,206,45),'健全な職場です',.99)]
        with patch.object(handwriting,'extra_pass',return_value=cropped):
            self.assertEqual(handwriting.enhance(img,original,'small','small',None,[]),original)

    def test_language_switch(self):
        page=Image.new('RGB',(210,230),'white')
        box=(28,20,126,200)
        vertical=[dict(vertical=True,box=box,lines=[box])]
        horizontal=[dict(vertical=False,box=box,lines=[box])]
        sample=['Where did you go?']
        with patch.object(layout,'draw_mixed',wraps=layout.draw_mixed) as mixed:
            result=layout.render(page,vertical,sample,'English')
            flat=layout.render(page,horizontal,sample,'English')
            self.assertEqual(result.tobytes(),flat.tobytes())
            self.assertEqual(mixed.call_count,0)
            for lang in ('Simplified Chinese','Traditional Chinese'):
                layout.render(page,vertical,['来玩mod13 Speed'],lang)
            self.assertEqual(mixed.call_count,2)
        l,t,r,b=ImageChops.difference(page,result).getbbox()
        self.assertTrue(l>=28 and t>=20 and r<=126 and b<=200)
        rows=layout.english_block(sample[0],98,180)[0]
        self.assertGreater(len(rows),1)
        self.assertEqual(' '.join(''.join(run[1] for run in row[-1]) for row in rows),sample[0])
        self.assertIsNotNone(ImageChops.difference(page,layout.render(page,vertical,['Uncharacteristically long!'],'English')).getbbox())

    def test_preview(self):
        cwd=Path.cwd()
        with TemporaryDirectory(dir='../build') as folder:
            try:
                os.chdir(folder)
                Image.new('RGB',(200,160),'white').save('page.png')
                mask=np.zeros((160,200),np.uint8)
                mask[20:40,30:50]=255
                lines=[((30,20,50,40),'テスト',.99)]
                with patch.object(worker,'recognize',return_value=lines) as remote, \
                     patch.object(worker,'emit'),patch.object(worker,'translate') as translator, \
                     patch.object(layout,'erase') as repair,patch('masking.build',return_value=(mask,[])), \
                     patch.object(handwriting,'enhance',return_value=lines) as enhanced:
                    worker.run(dict(action='run',target='mask',ocr='paddle',engine='local',handwriting=True,
                                    maskMode='basic',paddle='TEST',method='PP-OCRv6',files=['page.png']*2))
                self.assertEqual(remote.call_count,2)
                self.assertEqual(enhanced.call_count,2)
                translator.assert_not_called()
                repair.assert_not_called()
                files=list(Path('output').rglob('*_mask.png'))
                self.assertEqual(len(files),2)
                with Image.open(files[0]) as im:
                    self.assertEqual(im.getpixel((30,20)),(238,25,67))
                    self.assertEqual(im.getpixel((0,0)),(255,255,255))
            finally:
                os.chdir(cwd)

if __name__=='__main__':
    unittest.main()
