"""Manga text masks, confined to regions which actually have translations."""
import cv2
import numpy as np
from vision import model

def glyphs(img):
    # Overlap windows for long strips. Retain only the useful part of each
    # prediction, so text cut by a tile edge is covered by its neighbour.
    h,w=img.shape[:2]
    side=max(512,round(1.5*min(w,h)))
    stride=max(1,side*3//4)
    score=np.zeros((h,w),np.float32)
    def windows(n):
        return sorted(set(min(i,max(0,n-side)) for i in range(0,max(0,n-side)+stride,stride)))
    net=model('ctd')
    for y in windows(h):
        for x in windows(w):
            tile=img[y:y+side,x:x+side]
            H,W=tile.shape[:2]
            scale=1024/max(H,W)
            a,b=max(1,round(W*scale)),max(1,round(H*scale))
            rgb=np.full((1024,1024,3),114,np.uint8)
            rgb[:b,:a]=cv2.resize(tile,(a,b))
            feed=rgb.transpose(2,0,1)[None].astype(np.float32)/255
            p=net.run(['seg'],{'images':feed})[0][0,0,:b,:a]
            target=score[y:y+H,x:x+W]
            np.maximum(target,cv2.resize(p,(W,H)),out=target)
    return score

def disk(r):
    return cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*r+1,2*r+1))

def line_mask(gray,box,prob):
    h,w=gray.shape
    x,y,r,s=box
    short=min(r-x,s-y)
    radius=min(10,max(1,round(short*.145)))
    pad=radius*2+2
    l,t=max(0,x-pad),max(0,y-pad)
    a,b=min(w,r+pad),min(h,s+pad)
    patch=gray[t:b,l:a]
    core=np.zeros_like(patch)
    core[y-t:s-t,x-l:r-l]=1
    inner=gray[y:s,x:r]
    # Estimate polarity and threshold from this line rather than the whole page.
    cutoff,_=cv2.threshold(inner,0,255,cv2.THRESH_BINARY|cv2.THRESH_OTSU)
    dark=np.median(inner)>118
    binary=(patch<=cutoff if dark else patch>cutoff).astype('uint8')
    evidence=None if prob is None else prob[t:b,l:a]
    n,labels,stats,_=cv2.connectedComponentsWithStats(binary)
    inside=np.bincount(labels.ravel(),weights=core.ravel(),minlength=n)
    strong=(evidence>.30) if evidence is not None else np.zeros_like(binary,dtype=bool)
    support=np.bincount(labels.ravel(),weights=strong.ravel(),minlength=n)
    confident=np.count_nonzero(strong & (core>0))>max(4,inner.size*.008)
    keep=np.zeros(n,np.uint8)
    protect=np.zeros(n,np.uint8)
    for i,(u,v,W,H,area) in enumerate(stats[1:],1):
        coverage=inside[i]/area
        votes=support[i]/area
        dense=area>=.22*W*H and min(W,H)>=.45*short and max(W,H)<=3.5*short
        long=max(W,H)>1.7*short
        edge=u==0 or v==0 or u+W==a-l or v+H==b-t
        if (long and not dense or edge and coverage<.55) and votes<.42:
            protect[i]=255
        elif coverage>.22 and (not confident or votes>.08 or coverage>.92 and area<short*.45):
            keep[i]=255
        elif confident and votes>.65 and inside[i]>0:
            keep[i]=255
    ink=keep[labels]
    if confident:
        extent=cv2.dilate(core,disk(max(1,radius//2)))
        ink[(evidence>.48)&(extent>0)]=255
    # Include antialiasing and outlines at the glyph scale. Keep panel/bubble
    # contours out of both the expanded mask and the subsequent color cleanup.
    guard=cv2.dilate(protect[labels],disk(1))
    out=cv2.dilate(ink,disk(radius))
    out[guard>0]=0
    return (l,t,a,b),out

def build(img,groups,prob=None):
    gray=cv2.cvtColor(img,cv2.COLOR_RGB2GRAY)
    mask=np.zeros_like(gray)
    regions=[]
    for g in groups:
        for box in g['lines']:
            (x,y,r,s),local=line_mask(gray,box,prob)
            mask[y:s,x:r]|=local
            regions.append((x,y,r,s))
    return mask,regions

def finish(img,clean,mask,regions):
    # Use a ring of actual unmasked pixels to confirm a uniform balloon.
    # Avoid painting flat color onto gradients or line art. Never edit outside
    # the final mask, even if the ONNX model changes nearby pixels.
    result=np.where(mask[:,:,None]>0,clean,img)
    kernel=disk(2)
    for x,y,r,s in regions:
        m=mask[y:s,x:r]
        ring=(cv2.dilate(m,kernel)>0)&(m==0)
        paper=img[y:s,x:r][ring]
        if len(paper)<16:continue
        tone=np.median(paper,axis=0)
        if np.mean(np.abs(paper-tone).max(1)<14)<.86:continue
        area=result[y:s,x:r]
        selected=m>0
        colors=area[selected]
        if len(colors) and np.mean(np.abs(colors-tone).max(1)<19)>.72:
            area[selected]=tone
    return result
