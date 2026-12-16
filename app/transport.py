"""Provider transport. Never return credentials, response bodies or full URLs in errors."""
import json
import re
import urllib.error
import urllib.parse as url
import urllib.request as http

class NoRedirect(http.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None

OPERATIONS = {'chat':'chat/completions', 'responses':'responses', 'anthropic':'messages', 'gemini':'models/{model}:generateContent'}
CHATS = {'chat','deep','zai','kimi','ark','bailian','minimax','step'}

def protocol(o):
    name = o['engine']
    if name == 'custom':
        name = o.get('protocol', 'chat')
    if name in CHATS:
        return 'chat'
    if name not in OPERATIONS:
        raise ValueError('Unknown API protocol')
    return name

def address(o, listing=False):
    kind = protocol(o)
    raw = o['endpoint'].strip()
    fixed = raw.endswith('#')
    if fixed:
        raw = raw[:-1]
    p = url.urlsplit(raw)
    local = p.hostname in ('localhost','127.0.0.1','::1')
    try:
        port = p.port
    except ValueError:
        raise ValueError('端口无效 · Invalid port') from None
    if (not p.hostname or port == 0 or p.username is not None or p.password is not None or
        re.search(r'[\\?#\s\x00-\x1f]', raw) or '{' in p.netloc or '}' in p.netloc or
        not (p.scheme == 'https' or local and p.scheme == 'http')):
        raise ValueError('请使用 HTTPS 地址，勿带密钥或参数 · Invalid API URL')
    if not raw.isascii():
        raise ValueError('请对 URL 中的非 ASCII 字符编码 · Encode URL characters')
    path = p.path.rstrip('/')
    match = re.search(r'/(chat/completions|responses|messages|models/[^/]+:(?:streamGenerateContent|generateContent))$', path)
    if match:
        if not (match[1] == OPERATIONS[kind] or kind == 'gemini' and match[1].startswith('models/')):
            raise ValueError('协议与路径不一致 · Protocol / path mismatch')
        base = path[:match.start()]
    elif fixed:
        base = path.rpartition('/')[0]
    else:
        base = path
        if not re.search(r'/v[0-9]+(?:beta[0-9]*|alpha[0-9]*)?$', base):
            base += '/v1beta' if kind == 'gemini' else '/v1'
        path = base + '/' + OPERATIONS[kind]
    if listing:
        if fixed and not match:
            raise ValueError('自定义路径无法推断模型列表，请手填 · Enter a model manually')
        path = base + '/models'
    else:
        model = o['model'].strip()
        if kind == 'gemini':
            model = model.removeprefix('models/')
        if not model or model in ('.','..'):
            raise ValueError('请填写模型 ID · Model ID required')
        if kind == 'gemini' and match and not fixed:
            # Old full Gemini URLs may contain a literal model ID.
            path = base + '/' + OPERATIONS[kind]
        path = path.replace('{model}', url.quote(model, safe=''))
        if kind == 'gemini' and o.get('stream') and not fixed and path.endswith(':generateContent'):
            path = path.removesuffix(':generateContent') + ':streamGenerateContent'
        if fixed:
            path = p.path.replace('{model}', url.quote(model, safe=''))
    query = 'alt=sse' if kind == 'gemini' and path.endswith(':streamGenerateContent') else ''
    return url.urlunsplit((p.scheme,p.netloc,path,query,''))

def headers(o):
    key = o.get('key','').strip()
    local = url.urlsplit(o['endpoint'].strip()).hostname in ('localhost','127.0.0.1','::1')
    if not key and not local:
        raise ValueError('请填写 API Key · API key required')
    if not key.isascii() or re.search(r'[\x00-\x20\x7f]',key):
        raise ValueError('请检查密钥空格和字符 · Invalid API key characters')
    kind = protocol(o)
    h = {'Content-Type':'application/json'}
    if kind == 'anthropic':
        h['anthropic-version'] = '2023-06-01'
    auth = o.get('auth','auto') if o['engine']=='custom' else 'auto'
    if auth == 'auto':
        auth = {'gemini':'x-goog-api-key','anthropic':'x-api-key'}.get(kind,'bearer')
    if auth not in ('bearer','x-api-key','x-goog-api-key'):
        raise ValueError('Unknown authentication')
    if key:
        if auth == 'bearer':
            h['Authorization'] = 'Bearer '+key
        else:
            h[auth] = key
    return h

def events(response):
    """Read SSE records, not TCP chunks. Bound total data and never log raw output."""
    size = 0
    lines = []
    for line in response:
        size += len(line)
        if size > 8*1024*1024:
            raise ValueError('响应过大 · Response too large')
        line = line.decode('utf-8-sig').rstrip('\r\n')
        if line.startswith('data:'):
            lines.append(line[5:].lstrip(' '))
        elif not line and lines:
            data = '\n'.join(lines)
            if data.strip() == '[DONE]':
                yield {'type':'[DONE]'}
                return
            yield json.loads(data)
            lines = []
    if lines:
        yield json.loads('\n'.join(lines))

def request(o, body=None):
    from adapters import read_stream
    endpoint = address(o, listing=body is None)
    data = None if body is None else json.dumps(body,ensure_ascii=False).encode()
    h = headers(o)
    if body is not None and (('alt=sse' in endpoint) if protocol(o)=='gemini' else o.get('stream')):
        h['Accept'] = 'text/event-stream'
    req = http.Request(endpoint,data,headers=h)
    try:
        with http.build_opener(NoRedirect).open(req,timeout=30 if body is None else 180) as r:
            mime = str(getattr(r,'headers',{}).get('Content-Type','')).lower()
            if 'text/html' in mime:
                raise ValueError('收到网页，请核对 API 地址 · HTML instead of JSON')
            if 'text/event-stream' in mime and body is not None:
                return read_stream(protocol(o), events(r))
            payload = r.read(8*1024*1024+1)
            if len(payload)>8*1024*1024:
                raise ValueError('响应过大 · Response too large')
            obj = json.loads(payload)
            if not isinstance(obj,dict) or obj.get('error'):
                raise ValueError('接口返回错误对象 · Provider error')
            return obj
    except urllib.error.HTTPError as e:
        hint = {400:'参数或模型 · Parameters',401:'鉴权 · API key',403:'权限 · Access',
                404:'地址或模型 ID · Path or model',405:'请求路径 · Path',422:'请求格式 · Format',
                429:'额度或频率 · Quota or rate limit'}.get(e.code)
        if 300 <= e.code < 400:
            hint = '请使用最终地址 · Redirect blocked'
        raise ValueError(f'HTTP {e.code} · {hint or "服务端 · Provider"}') from None
    except (json.JSONDecodeError,UnicodeError):
        raise ValueError('接口响应无法解析 · Invalid JSON / SSE') from None
    except TimeoutError:
        raise ValueError('请求超时 · Timeout') from None
    except (KeyError, TypeError, AttributeError, IndexError):
        raise ValueError('流式格式不匹配 · Invalid stream format') from None
    except OSError:
        raise ValueError('网络或证书错误 · Network / TLS') from None

def model_listing(o):
    d = request(o)
    gemini = protocol(o)=='gemini'
    rows = d.get('models') if gemini else d.get('data')
    if gemini and not isinstance(rows,list):
        rows = d.get('data')
    if not isinstance(rows,list):
        raise ValueError('列表不可用，请手填 · Enter a model manually')
    ids = set()
    for row in rows:
        if not isinstance(row,dict):
            continue
        if gemini:
            # Some relays send null for every capability. Only filter explicit exclusions.
            methods = row.get('supportedGenerationMethods')
            if isinstance(methods,str):
                methods = [methods]
            if isinstance(methods,list) and methods and 'generateContent' not in methods:
                continue
            name = row.get('name') or row.get('id')
            if isinstance(name,str):
                name = name.removeprefix('models/')
        else:
            name = row.get('id')
        if isinstance(name,str):
            name = name.strip()
        if isinstance(name,str) and 0<len(name)<=200 and name.isprintable():
            ids.add(name)
    if not ids:
        raise ValueError('无可用列表，请手填 · Enter a model manually')
    partial = bool(d.get('nextPageToken') or d.get('has_more') or len(ids)>1000)
    return dict(models=sorted(ids)[:1000],partial=partial)

def list_models(o):
    return model_listing(o)['models']
