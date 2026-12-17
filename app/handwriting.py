"""Additional local OCR passes, always mapped back to original image coordinates."""
import math
import re
from difflib import SequenceMatcher

from vision import cv2, np, detect, read


def windows(width, height):
    # Large pages need native-resolution tiles. Bound the total work on long strips.
    side = max(960, math.ceil(max(width, height) / 5))
    def starts(n):
        if n <= side:
            return [0]
        count = math.ceil((n-side) / (.8*side))
        return [round(i*(n-side)/count) for i in range(count+1)]
    for y in starts(height):
        for x in starts(width):
            yield x, y, min(width,x+side), min(height,y+side)


def extra_pass(img, detector, recognizer):
    h,w = img.shape[:2]
    for left,top,right,bottom in windows(w,h):
        patch = img[top:bottom,left:right]
        scale = min(2.15, 1550/max(patch.shape[:2]))
        patch = cv2.resize(patch, None, fx=scale, fy=scale, interpolation=cv2.INTER_CUBIC)
        sy,sx = (bottom-top)/patch.shape[0], (right-left)/patch.shape[1]
        boxes = []
        for x,y,r,s in detect(patch,detector):
            if ((left and x<=2) or (top and y<=2) or
                (right<w and r>=patch.shape[1]-2) or (bottom<h and s>=patch.shape[0]-2)):
                continue  # let the overlapping tile supply the complete line
            if min((r-x)*sx,(s-y)*sy)>=6:
                boxes.append((x,y,r,s))
        for (x,y,r,s),text,score in read(patch,boxes,recognizer):
            yield (left+round(x*sx),top+round(y*sy),left+round(r*sx),top+round(s*sy)),text,score


def same_line(a,b):
    x,y,r,s = a
    l,t,u,v = b
    dx,dy = min(r,u)-max(x,l), min(s,v)-max(y,t)
    if dx<=0 or dy<=0:
        return False
    return (dx >= .58*min(r-x,u-l) and dy >= .58*min(s-y,v-t)
            and dx*dy >= .36*max((r-x)*(s-y),(u-l)*(v-t)))


def crosses_columns(box,columns):
    # A second scale may read the tails of two vertical lines as a new word.
    x,y,r,s=box
    if r-x<=s-y:
        return False
    covered=[]
    for l,t,u,v in columns:
        if v-t<1.75*(s-y) or min(s,v)-max(y,t)<.72*(s-y):
            continue
        if min(r,u)-max(x,l)>.45*(u-l):
            covered.append((max(l,x),min(u,r)))
    if len(covered)<2:
        return False
    end=x
    total=0
    for l,u in sorted(covered):
        total+=max(0,u-max(end,l))
        end=max(end,u)
    return total>.73*(r-x)


def rank(box,text,score):
    x,y,r,s=box
    ratio=(s-y)/(r-x)
    coverage = min(1,len(text)/max(1,ratio*1.55))
    return score + .24*coverage + (.05 if re.search('[ぁ-ヿ]',text) else 0)


def straight_column(img,box,prob):
    """Track the stroke center over roughly one character height, without moving the page."""
    x,y,r,s=box
    w=r-x
    cols=np.arange(w)
    weight=prob[y:s,x:r]*np.exp(-.5*((cols-w/2)/(.33*w))**2)
    def smooth(values):
        return cv2.GaussianBlur(values[:,None],(1,0),max(1,w*.38)).ravel()
    center=(smooth((weight*cols).sum(1))+w*.06)/(smooth(weight.sum(1))+.12)
    half=max(6,round(w*.43))
    xs=x+np.rint(center[:,None]+np.arange(-half,half)).astype(int)
    return img[np.arange(y,s)[:,None],np.clip(xs,0,img.shape[1]-1)]


def refine(img, boxes, recognizer, prob):
    # Change framing of faint columns, retaining original boxes for masking.
    mapping={}
    for box in boxes:
        x,y,r,s=box
        width=r-x
        if width<10 or s-y<1.6*width:
            continue
        if prob is not None and np.mean(prob[y:s,x:r]>.3)<.025:
            continue
        if prob is not None:
            strip=straight_column(img,box,prob)
            for _,text,score in read(strip,[(0,0,strip.shape[1],len(strip))],recognizer):
                yield box,text,score
        for margin in (round(.15*width),-round(.12*width)):
            crop=(max(0,x+margin),y,min(img.shape[1],r-margin),s)
            mapping[crop]=box
    if not mapping:return
    for crop,text,score in read(img,list(mapping),recognizer):
        yield mapping[crop],text,score


def enhance(img, primary, detector, recognizer, prob=None, boxes=None):
    cloud=boxes is None
    if cloud:
        boxes=detect(img,detector)
    original=read(img,boxes,recognizer) if cloud else primary
    rows=list(original)
    if cloud:
        rows.extend(primary)
    rows.extend(extra_pass(img,detector,recognizer))
    good={b for b,t,c in original if c>=.96 and len(t)>1}
    weak=[b for b in boxes if b not in good]
    rows.extend(refine(img,weak[:80],recognizer,prob))
    clusters=[]
    for box,text,score in sorted(rows,key=lambda row:rank(*row),reverse=True):
        text=text.strip()
        if not text or not math.isfinite(score):
            continue
        match=next((g for g in clusters if same_line(box,g[0][0])),None)
        if match is None:
            match=[]
            clusters.append(match)
        match.append((box,text,score))

    results=[]
    trusted={tuple(b):(t,c) for b,t,c in primary if c>=.92}
    for choices in clusters:
        def quality(candidate):
            box,text,score=candidate
            # Reward a second reading only when it agrees on actual characters.
            support=max((SequenceMatcher(None,text[:80],t[:80]).ratio()
                         for other,t,c in choices if other!=box and c>=.5),default=0)
            # Prefer complete words when another crop only dropped a small kana.
            shorter=any(len(t)+1==len(text) and t==re.sub('[ぁぃぅぇぉっゃゅょァィゥェォッャュョ]','',text,count=1)
                        for b,t,c in choices)
            return rank(box,text,score)+.08*support+(.04 if shorter else 0)
        box,text,score=max(choices,key=quality)
        # Preserve confident annotations lost to tighter crops, e.g. a leading ※.
        for other,content,confidence in choices:
            if (trusted.get(tuple(other))==(content,confidence) and
                (text==content or (text in content and len(content)>len(text)))):
                box,text,score=other,content,confidence
                break
        x,y,r,s=box
        evidence=prob is not None and np.mean(prob[y:s,x:r]>.30)>.045
        if not evidence and len(choices)==1 and score<.9 and not re.search('[ぁ-ヿ一-鿿]',text):
            continue
        if len(text)==1:
            if score<.94:
                continue
        elif score<.65:
            # Never relax the cutoff for isolated marks or uncorroborated Latin noise.
            japanese=bool(re.search('[ぁ-ヿ]',text))
            agreed=any(t==text and b!=box for b,t,c in choices)
            if not (score>=.50 and evidence and
                    ((japanese and len(text)>=3 and s-y>1.45*(r-x)) or agreed)):
                continue
        if not any(same_line(box,b) for b,_,_ in results):
            results.append((box,text,score))
    columns=[b for b,t,c in results if c>=.8 and len(t)>=3 and b[3]-b[1]>1.6*(b[2]-b[0])]
    return [line for line in results if not crosses_columns(line[0],columns)]
