"""Offline editing commands. Projects contain pixels and text, never paths or provider settings."""
import base64, io, json, re, time, uuid
from pathlib import Path
from PIL import Image, ImageOps

LIMIT = 36_000_000  # Leave room for the WebView message envelope.
PREFIX = 'data:image/png;base64,'


def png(image):
    buf = io.BytesIO()
    image.save(buf, 'PNG', compress_level=3)
    return PREFIX + base64.b64encode(buf.getvalue()).decode('ascii')


def check_size(image):
    if image.width * image.height > 40_000_000 or max(image.size) > 32767:
        raise ValueError('画布过大 · Canvas too large')


def decode(value, size=None):
    if not value.startswith(PREFIX):
        raise ValueError('Invalid PNG')
    with Image.open(io.BytesIO(base64.b64decode(value[len(PREFIX):], validate=True)), formats=['PNG']) as im:
        check_size(im)
        if size is not None and im.size != size:
            raise ValueError('尺寸不符 · Size mismatch')
        return im.copy()


def validate(doc):
    if doc['version'] != 1 or len(doc['layers']) > 1500:
        raise ValueError('不支持此工程 · Unsupported project')
    w, h = size = decode(doc['source']).size
    for key in ('base', 'mask'):
        if doc.get(key):
            decode(doc[key], size)
    area = 0
    for item in [doc, *doc['layers']]:
        if not re.fullmatch(r'(?:[0-9a-f]{24})?', item.get('font', '')):
            raise ValueError('Invalid font ID')
    for layer in doc['layers']:
        x, y, r, s = layer['box']
        if not (0 <= x < r <= w and 0 <= y < s <= h and all(type(i) is int for i in layer['box'])):
            raise ValueError('文字框越界 · Invalid bounds')
        for k in ('text', 'translation'):
            if not isinstance(layer[k], str) or len(layer[k]) > 4096:
                raise ValueError('Invalid text')
        if layer.get('sprite'):
            area += (r-x)*(s-y)
            if area > 45_000_000:
                raise ValueError('Too many layers')
            decode(layer['sprite'], (r-x, s-y))
        if not isinstance(layer.get('size', 0), int) or not 0 <= layer.get('size', 0) <= 512:
            raise ValueError('Invalid font size')
    return doc


def project_path(image):
    return Path('data/projects') / image.parent.name / (image.stem + '.mflow')


def write_project(path, doc):
    payload = json.dumps(doc, ensure_ascii=False, separators=(',', ':')).encode('utf8')
    if len(payload) > LIMIT:
        raise ValueError('工程过大，请导出 PNG · Project too large')
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix('.part')
    try:
        tmp.write_bytes(payload)
        tmp.replace(path)
    finally:
        tmp.unlink(missing_ok=True)


def project_data(clean, mask, groups, values, target, font=''):
    from layout import render
    doc = dict(version=1, layers=[], target=target, font=font)
    if clean is not None:
        doc['base'] = png(clean)
    if mask is not None:
        overlay = Image.new('RGBA', (mask.shape[1], mask.shape[0]), '#ef3156')
        overlay.putalpha(Image.fromarray(mask))
        doc['mask'] = png(overlay)
    for i, g in enumerate(groups):
        box = list(map(int, g['box']))
        x, y, r, s = box
        layer = dict(box=box, text=g['text'], translation=values[i] if values else '',
                     vertical=bool(g['vertical']) and target != 'English')
        if values:
            layer['white'] = sum(clean.getpixel(((x+r)//2,(s+y)//2))) <= 340
            # Preserve the exact automatic lettering until this particular layer is edited.
            local = dict(g, box=[0, 0, r-x, s-y])
            layer['sprite'] = png(render(clean.crop(box), [local], [values[i]], target, transparent=True))
        doc['layers'].append(layer)
    return doc


def retain_project(filename, arr, clean, mask, groups, values, target, font=''):
    doc = project_data(clean, mask, groups, values, target, font)
    doc['source'] = png(Image.fromarray(arr))
    write_project(project_path(filename), doc)


def open_page(path):
    if path.parent.parent.resolve() == Path('output').resolve() and path.suffix.lower() == '.png':
        project = project_path(path)
        if project.is_file():
            path = project
    if path.suffix.lower() == '.mflow':
        if path.stat().st_size > LIMIT:
            raise ValueError('工程过大 · Project too large')
        return dict(name=path.name, doc=validate(json.loads(path.read_text(encoding='utf8'))))
    with Image.open(path, formats=['PNG', 'JPEG', 'WEBP', 'BMP']) as im:
        check_size(im)
        src = png(ImageOps.exif_transpose(im).convert('RGB'))
    if len(src) > LIMIT:
        raise ValueError('图片过大，请先分页 · Split the page first')
    return dict(name=path.name, doc=dict(version=1, source=src, layers=[]))


def recognize(crop, detector, recognizer):
    import numpy as np
    import cv2
    from vision import detect, read
    # The user's rectangle is itself a detection. Try reading it directly too,
    # so a second detector miss cannot veto a faint handwritten line.
    scale = min(4, 1500 / max(crop.size))
    img = cv2.resize(np.asarray(crop.convert('RGB')), None, fx=scale, fy=scale, interpolation=cv2.INTER_CUBIC)
    h, w = img.shape[:2]
    if min(h, w) < 6:
        raise ValueError('请缩小选区 · Select one line')
    border = 24
    framed = cv2.copyMakeBorder(img, border, border, border, border, cv2.BORDER_REPLICATE)
    rows = read(framed, detect(framed, detector), recognizer)
    candidates = []
    if rows:
        rows.sort(key=lambda p: (-p[0][0],p[0][1]) if h>w else (p[0][1],p[0][0]))
        candidates.append((''.join(t for _,t,_ in rows), sum(c for _,_,c in rows)/len(rows)))
    for view in (img, cv2.normalize(img,None,0,255,cv2.NORM_MINMAX)):
        candidates.extend((t,c) for _,t,c in read(view, [(0,0,w,h)], recognizer))
    if not candidates:
        raise ValueError('未读到文字，试试缩紧到单列或手动输入 · No text, tighten the box or type it')
    text, confidence = max(candidates,key=lambda p:p[1]+min(8,len(p[0]))*.035)
    return dict(text=text, confidence=round(confidence*100))


def repair(base, mask, fast):
    import cv2, numpy as np
    arr = np.array(base.convert('RGB'))
    alpha = np.asarray(mask.convert('RGBA'))[:,:,3]
    pixels = (alpha > 12).astype('uint8') * 255
    if not pixels.any() or pixels.all():
        raise ValueError('请标出要消除的笔画 · Select only the strokes')
    if fast:
        clean = Image.fromarray(cv2.inpaint(arr, pixels, 3, cv2.INPAINT_TELEA))
    else:
        from layout import erase
        clean = erase(arr, [], prepared=(pixels, []))
    result = png(clean)
    if len(result) > LIMIT:
        raise ValueError('画布过大 · Canvas too large')
    return dict(base=result)


def handle(o):
    cmd = o['cmd']
    if cmd == 'open':
        return open_page(Path(o['path']))
    if cmd == 'ocr':
        return recognize(decode(o['crop']), o['det'], o['rec'])
    if cmd == 'repair':
        base = decode(o['base'])
        return repair(base, decode(o['mask'], base.size), o.get('fast'))
    if cmd in ('save','export'):
        folder = Path('output') / ('Studio-' + time.strftime('%Y%m%d-%H%M%S') + '-' + uuid.uuid4().hex[:6])
        if cmd == 'save':
            write_project(folder/'page.mflow', validate(o['doc']))
        else:
            picture = decode(o['png']).convert('RGB')
            folder.mkdir(parents=True)
            picture.save(folder/'page.png')
        return dict(folder=str(folder.resolve()))
    raise ValueError('Unknown command')
