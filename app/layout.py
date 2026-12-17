from vision import *

def group(lines,*,prefiltered=False):
    groups=[]
    for b,t,c in sorted(lines,key=lambda a:-(a[2]+(.08 if len(a[1])>1 else 0))):
        x,y,r,s=b
        if not prefiltered and (c<.65 or (len(t)==1 and c<.94)): continue
        if any(max(0,min(r,B[2])-max(x,B[0]))*max(0,min(s,B[3])-max(y,B[1]))>.52*(r-x)*(s-y) for g in groups for B,_ in g):continue
        groups.append([(b,t)])
    def nearby(a,b):
        x,y,r,s=a
        X,Y,R,S=b
        if (s-y>r-x)!=(S-Y>R-X):return False
        if s-y<=r-x: return False
        return min(s,S)-max(y,Y)>.22*min(s-y,S-Y) and max(x,X)-min(r,R)<.34*min(r-x,R-X)
    i=0
    while i<len(groups):
        for j in range(i+1,len(groups)):
            if any(nearby(a,b) for a,_ in groups[i] for b,_ in groups[j]):
                groups[i]+=groups.pop(j)
                break
        else:i+=1
    out=[]
    for g in groups:
        g.sort(key=lambda p:-p[0][0])
        X,Y,R,S=zip(*(b for b,t in g))
        out.append(dict(box=[min(X),min(Y),max(R),max(S)],vertical=S[0]-Y[0]>R[0]-X[0],text=''.join(t for b,t in g),lines=[b for b,t in g]))
    return sorted(out,key=lambda g:(round(g['box'][1]/100),-g['box'][0]))

def erase(img,groups,gpu=None,prepared=None):
    import masking
    h,w=img.shape[:2]
    mask,regions=prepared if prepared is not None else masking.build(img,groups)
    if not mask.any():raise ValueError('未找到可安全擦除的笔画 · Empty mask')
    scale=min(1,1024/max(w,h))
    size=tuple(max(64,math.ceil(i*scale/64)*64) for i in (w,h))
    image=cv2.resize(img,size).transpose(2,0,1)[None].astype('float32')/255
    m=(cv2.resize(mask,size)>30)[None,None].astype('float32')
    if gpu is not None:
        from restoration import predict
        pred=predict(image,m,gpu)
    else:
        pred=model('lamalarge').run(None,{'image':image,'mask':m})[0][0].transpose(1,2,0)
    if pred.max()<2:pred=pred*255
    clean=cv2.resize(pred.clip(0,255).astype('uint8'),(w,h))
    return Image.fromarray(masking.finish(img,clean,mask,regions))

from lettering import font,runs

def horizontal(draw,box,text,ink,stroke):
    x,y,r,s=box
    for z in range(max(6,min(150,s-y,round(2*(r-x)/len(text)))),5,-1):
        pieces=list(runs(text,z))
        widths=[f.getlength(part) for part,f in pieces]
        sw=max(1,z//17)
        if sum(widths)+2*sw<=r-x:break
    left=(x+r-sum(widths))/2
    for (part,f),width in zip(pieces,widths):
        draw.text((left,(y+s)/2),part,font=f,fill=ink,anchor='lm',stroke_width=sw,stroke_fill=stroke)
        left+=width

def mixed_columns(text,width,height):
    # Latin runs take their measured advance along the column after rotation.
    tokens=re.findall(r'[A-Za-z0-9]+(?:[-. ][A-Za-z0-9]+)*|[^\s]',re.sub(r' +',' ',text).translate(str.maketrans('，。…—','︐︒︙︱')))
    for z in range(min(48,max(6,width-2),max(6,height-2)),5,-1):
        columns=[[]];used=0
        for token in tokens:
            rotate=token.isascii() and (len(token)>1 or token.isalpha())
            advance=max(z,math.ceil(font(z,token).getlength(token))+3) if rotate else z
            if used and used+advance>height-1:
                columns.append([]);used=0
            columns[-1].append((token,rotate,advance))
            used+=advance
        if used<=height and max(sum(t[2] for t in col) for col in columns)<=height and z*(1+1.13*(len(columns)-1))<=width-1:
            break
    return z,columns

def draw_mixed(im,box,text,ink,stroke):
    x,y,r,s=box
    z,columns=mixed_columns(text,r-x,s-y)
    # Clip to the OCR region even for overlong model responses.
    W=max(r-x,math.ceil(z*(1+1.13*(len(columns)-1))))
    H=max(s-y,max(sum(t[2] for t in col) for col in columns))
    patch=Image.new("RGBA",(W,H))
    for i,col in enumerate(columns):
        X=W/2+((len(columns)-1)/2-i)*z*1.13
        Y=(H-sum(t[2] for t in col))/2
        for token,rotate,advance in col:
            f=font(z,token)
            sw=max(1,z//17)
            l,t,a,b=f.getbbox(token,stroke_width=sw)
            tile=Image.new('RGBA',(max(1,a-l),max(1,b-t)))
            ImageDraw.Draw(tile).text((-l,-t),token,font=f,fill=ink,stroke_width=sw,stroke_fill=stroke)
            if rotate:tile=tile.transpose(Image.Transpose.ROTATE_270)
            tile.thumbnail((max(1,r-x),advance),Image.Resampling.LANCZOS)
            patch.alpha_composite(tile,(round(X-tile.width/2),round(Y+(advance-tile.height)/2)))
            Y+=advance
    if patch.size!=(r-x,s-y):patch=patch.resize((r-x,s-y),Image.Resampling.LANCZOS)
    im.paste(patch,(x,y),None if im.mode=='RGBA' else patch)

def english_block(text,width,height):
    """Fit upright, word-wrapped rows measured with the selected font and fallbacks."""
    words=text.split()
    def measure(size,split):
        sw=max(1,size//20)
        @lru_cache(None)
        def shape(line):
            left=right=top=bottom=advance=0
            pieces=[]
            for part,face in runs(line,size):
                a,b,c,d=face.getbbox(part,anchor='ls',stroke_width=sw)
                left=min(left,a+advance);right=max(right,c+advance)
                top=min(top,b);bottom=max(bottom,d)
                pieces.append((advance,part,face))
                advance+=face.getlength(part)
            return math.ceil(right-left),left,top,bottom,pieces
        lines=[]
        line=''
        for word in words:
            possible=(line+' '+word).strip()
            if shape(possible)[0]<=width:
                line=possible
                continue
            if line:lines.append(line)
            while shape(word)[0]>width:
                if not split or len(word)==1:return None
                end=1
                while end<len(word) and shape(word[:end+1])[0]<=width:end+=1
                if shape(word[:end])[0]>width:return None
                lines.append(word[:end]);word=word[end:]
                if len(lines)*size>height*2:return None
            line=word
        if line:lines.append(line)
        rows=[shape(line) for line in lines]
        top=min(row[2] for row in rows)
        bottom=max(row[3] for row in rows)
        step=max(round(size*1.15),bottom-top+1)
        h=bottom-top+(len(rows)-1)*step
        if h<=height:return rows,sw,top,step,h
    # Keep words intact unless it would force tiny lettering in a narrow column.
    best=None
    for split in (False,True):
        lo,hi=6,min(height+2,120)
        while lo<=hi:
            size=(lo+hi)//2
            choice=measure(size,split)
            if choice:
                best=choice
                lo=size+1
            else:hi=size-1
        if best and (hi>=10 or split):return best
    return best

def draw_english(im,box,text,ink,stroke):
    x,y,r,s=box
    margin=max(0,min(5,round(min(r-x,s-y)*.04)))
    x+=margin;y+=margin;r-=margin;s-=margin
    width,height=r-x,s-y
    # For exceptionally long answers, scale a complete layout instead of clipping.
    w,h=width,height
    block=english_block(text,w,h)
    while not block:
        w*=2;h*=2
        if w*h>16000000:raise ValueError('English text does not fit region')
        block=english_block(text,w,h)
    rows,sw,top,step,used=block
    patch=Image.new('RGBA',(w,h))
    draw=ImageDraw.Draw(patch)
    for index,(line_width,left,_,_,pieces) in enumerate(rows):
        baseline=(h-used)//2-top+index*step
        for offset,part,face in pieces:
            draw.text(((w-line_width)//2-left+offset,baseline),part,font=face,
                      fill=ink,anchor='ls',stroke_width=sw,stroke_fill=stroke)
    if patch.size!=(width,height):patch=patch.resize((width,height),Image.Resampling.LANCZOS)
    im.paste(patch,(x,y),None if im.mode=='RGBA' else patch)

def render(clean,groups,translations,target=None,transparent=False):
    im=Image.new('RGBA',clean.size) if transparent else clean.copy()
    draw=ImageDraw.Draw(im)
    for g,text in zip(groups,translations):
        x,y,r,s=g['box']; vertical=g['vertical']
        ink=(20,18,24) if sum(clean.getpixel(((x+r)//2,(s+y)//2)))>340 else (255,255,255)
        stroke=(255,255,255) if ink[0]<100 else (20,18,24)
        text=text.strip().replace('\n',' ')
        if not text: continue
        if target=='English':
            draw_english(im,g['box'],text,ink,stroke)
        elif (vertical or (s-y)>1.65*(r-x)) and re.search('[A-Za-z]|[0-9]{2}',text):
            draw_mixed(im,g['box'],text,ink,stroke)
        elif vertical:
            text=text.translate(str.maketrans('，。！？…—','︐︒！？︙︱'))
            n=len(text)
            cols=max(range(1,min(n,15)+1),key=lambda k:min((r-x)/k/1.16,(s-y)/math.ceil(n/k))*(1.05 if k==len(g['lines']) else 1))
            rows=math.ceil(n/cols)
            z=max(6,int(min((r-x)/cols/1.16,(s-y)/rows)*.91))
            segments=[]
            for col in range(cols):
                length=math.ceil(len(text)/(cols-col))
                if col<cols-1 and (text[length-1:length+1] in ('︱︱','︙︙') or text[length:length+1] in '︐︒！？︙'):
                    if (length+1)*z<=(s-y)*.95 and len(text)-length>cols-col-1:length+=1
                    elif length>1 and (len(text)-length+1)<=rows*(cols-col-1):length-=1
                segments.append(text[:length]);text=text[length:]
            for col,segment in enumerate(segments):
                for row,ch in enumerate(segment):
                    X=(x+r)/2+((cols-1)*.5-col)*z*1.16
                    Y=(y+s)/2+(row-(max(map(len,segments))-1)*.5)*z
                    draw.text((X,Y),ch,font=font(z,ch),fill=ink,anchor='mm',stroke_width=max(1,z//17),stroke_fill=stroke)
        else:
            horizontal(draw,g['box'],text,ink,stroke)
    return im


