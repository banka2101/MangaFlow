from pathlib import Path
import os,sys,base64,io,math,re
import numpy as np, cv2, onnxruntime as ort
from PIL import Image,ImageDraw,ImageFont,ImageOps
from functools import lru_cache
cv2.setNumThreads(2)
@lru_cache(None)
def model(name):
    opt=ort.SessionOptions()
    opt.intra_op_num_threads=min(6,os.cpu_count() or 2)
    opt.inter_op_num_threads=1
    opt.log_severity_level=3
    return ort.InferenceSession('models/'+name+'.onnx',opt,providers=['CPUExecutionProvider'])

def open_image(path):
    with Image.open(path) as im:
        if im.width*im.height>40000000: raise ValueError('Image exceeds 40 MP')
        return ImageOps.exif_transpose(im).convert('RGB')

def fix_columns(boxes):
    # A short horizontal detection can span the first glyphs of two vertical lines.
    out=list(boxes)
    for i,(x,y,r,s) in enumerate(boxes):
        if not 1.15*(s-y)<r-x<4*(s-y):continue
        matches=[]
        for j,(a,b,c,d) in enumerate(boxes):
            width=c-a
            if d-b>2.1*width and .6*width<s-y<1.8*width and y<b and abs(s-b)<.6*width and min(c,r)-max(a,x)>.72*width:
                matches.append(j)
        if len(matches)>=2 and max(boxes[j][0] for j in matches)-min(boxes[j][0] for j in matches)>.33*(r-x):
            out[i]=None
            for j in matches:
                a,b,c,d=boxes[j]
                out[j]=(a,y,c,d)
    return [b for b in out if b]

def detect(img,detector='small'):
    h,w=img.shape[:2]
    sc=min(1.3,1600/max(h,w))
    W,H=[max(32,round(i*sc/32)*32) for i in (w,h)]
    inp=cv2.resize(img,(W,H)).astype('float32')/255
    inp=(inp-[.485,.456,.406])/[.229,.224,.225]
    if detector not in ('small','medium','tiny','v5'):raise ValueError('Unknown detector')
    prob=model('det' if detector=='v5' else 'PP-OCRv6_det_'+detector).run(None,{'x':inp.transpose(2,0,1)[None].astype('float32')})[0][0,0]
    boxes=[]
    for poly in cv2.findContours((prob>.29).astype('uint8'),cv2.RETR_LIST,cv2.CHAIN_APPROX_SIMPLE)[0]:
        x,y,a,b=cv2.boundingRect(poly)
        if min(a,b)<4 or prob[y:y+b,x:x+a].mean()<.31:continue
        p=round(.34*min(a,b))
        x0,y0=max(0,int((x-p)*w/W)),max(0,int((y-p)*h/H))
        x1,y1=min(w,round((x+a+p)*w/W)),min(h,round((y+b+p)*h/H))
        if min(x1-x0,y1-y0)>=9:boxes.append((x0,y0,x1,y1))
    refined=[]
    for x,y,r,s in boxes:
        if s-y>1.5*(r-x) and r-x>max(50,w*.055):
            a=(img[y+12:s-12,x:r].mean(2)<95).mean(0)
            runs=np.where(np.diff(np.r_[0,(a>.115)*1,0]))[0].reshape(-1,2)
            cols=[]
            for l,u in runs:
                if cols and l-cols[-1][1]<3:cols[-1][1]=u
                else:cols.append([l,u])
            cols=[(int(l),int(u)) for l,u in cols if u-l>13]
            # Staggered handwritten columns can touch in projection. Split only
            # when the two halves have distinct, overlapping vertical extents.
            if len(cols)<2:
                pad=round((r-x)*.12)
                ink=img[y+pad:s-pad,x+pad:r-pad].mean(2)<100
                xs=np.flatnonzero(ink.sum(0)>1)
                if xs.size and xs[-1]-xs[0]>.5*(r-x):
                    mid=int((xs[0]+xs[-1])//2)
                    l=np.flatnonzero(ink[:,:mid].sum(1)>=2)
                    u=np.flatnonzero(ink[:,mid:].sum(1)>=2)
                    if l.size and u.size and min(l[0]-u[0],l[-1]-u[-1])>.18*(s-y) and u[-1]-l[0]>.15*(s-y):
                        margin=round((r-x)*.06)
                        for start,end,ys in [(xs[0],mid,l),(mid,xs[-1],u)]:
                            refined.append(tuple(map(int,(x+pad+start-margin,y+pad+ys[0]-margin,x+pad+end+margin,y+pad+ys[-1]+margin+1))))
                        continue
            if len(cols)>=2:
                for l,u in cols:
                    left,right=x+l-3,x+u+3
                    ink=(img[y+10:s-10,x+l:x+u].mean(2)<95).sum(1)
                    ys=np.where(ink>3)[0]
                    if len(ys): refined.append((max(0,left),int(y+ys[0]+6),min(w,right),min(h,int(y+ys[-1]+15))))
                continue
        refined.append((x,y,r,s))
    return fix_columns(refined)

def read(img,boxes,recognizer='small'):
    if recognizer not in ('small','medium','v5'):raise ValueError('Unknown recognizer')
    rec=model('rec' if recognizer=='v5' else 'PP-OCRv6_rec_'+recognizer)
    vocab=['']+rec.get_modelmeta().custom_metadata_map['character'].splitlines()+[' ']
    def decode(crop):
        width=max(32,min(1536,round(crop.shape[1]*48/crop.shape[0])))
        x=cv2.resize(crop,(width,48)).astype('float32')/127.5-1
        y=rec.run(None,{'x':x.transpose(2,0,1)[None]})[0][0]
        ids=y.argmax(1)
        k=(ids!=0)&(ids!=np.roll(ids,1))
        if ids[0]:k[0]=True
        return ''.join(vocab[i] for i in ids[k]).strip(),float(y.max(1)[k].mean()) if k.any() else 0
    result=[]
    for b in boxes:
        x,y,r,s=b
        crop=img[y:s,x:r]
        if min(crop.shape[:2])<5:continue
        vertical=s-y>(r-x)*1.45
        candidates=[decode(np.rot90(crop) if vertical else crop)]
        if vertical:
            n=max(2,round((s-y)/(r-x)))
            for count in range(max(2,n-1),min(n+3,32,len(crop)+1)):
                row=np.concatenate([cv2.resize(t,(48,48)) for t in np.array_split(crop,count)],axis=1)
                candidates.append(decode(row))
            if max(map(lambda p:len(p[0]),candidates))<n or candidates[0][1]<.98:
                for ratio in (.035,.08):
                    a=max(1,round((r-x)*ratio))
                    candidates.append(decode(np.rot90(img[max(0,y-a):s+a,x+a:r-a])))
        ratio=(s-y)/(r-x)
        expected=max(1,ratio*(.87 if ratio<4 else .74)) if vertical else 1
        text,score=max(candidates,key=lambda p:p[1]*min(1,len(p[0])/expected))
        # Japanese vertical long vowels are tall strokes. A true 一 is horizontal.
        if vertical and '一' in text and re.search('[ぁ-ヿ]',text) and len(text)<=len(crop):
            glyphs=list(text)
            for i,cell in enumerate(np.array_split(crop,len(text))):
                if not i or glyphs[i]!='一' or not re.match('[ぁ-ヿ]',glyphs[i-1]):continue
                ink=cell.mean(2)<125
                if 0<ink.any(0).sum()<cell.shape[1]*.32 and ink.any(1).sum()>len(cell)*.65:
                    glyphs[i]='ー'
            text=''.join(glyphs)
        if text and score>.48:result.append((b,text,round(score,3)))
    return result

if __name__=='__main__':
    im=np.array(open_image(sys.argv[1]))
    print(*read(im,detect(im)),sep='\n')
