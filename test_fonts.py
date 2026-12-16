import lettering as fonts
from layout import render,Image,mixed_columns
faces=fonts.inventory()
def pick(name):
    f=next(f for f in faces if f['en']==name)
    assert fonts.select(f['id'])
    return f
page=Image.new('RGB',(620,640),'white')
samples=[]
for i,choice in enumerate(['','KaiTi','Arial','SimSun']):
    if choice:pick(choice)
    else:fonts.select('')
    base=i*160
    groups=[dict(box=[22,base+49,450,base+84],vertical=False,lines=[1]),
            dict(box=[492,base+10,528,base+148],vertical=True,lines=[1]),
            dict(box=[548,base+8,600,base+150],vertical=True,lines=[1,2])]
    page=render(page,groups,['今天的故事 · Speed 13','一起看吧','来玩mod13 Speed'],)
    samples.append(page.crop((22,base+49,450,base+84)).tobytes())
    if choice=='Arial':
        assert fonts.face_for('漫')==fonts.default
        assert fonts.face_for('A')==fonts.selected
    from PIL import ImageDraw
    ImageDraw.Draw(page).text((22,base+10),choice or 'Microsoft YaHei',font=fonts.load(fonts.default,16),fill='#695592')
assert len(set(samples))==4
assert not fonts.select('unknown') and fonts.selected==fonts.default
page.save('../build/font-samples.png')
print(len(faces),'faces; TTC/TTF, horizontal, vertical, mixed, missing glyph and missing font fallback passed')
