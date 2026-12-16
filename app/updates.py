"""Check only public releases. No credentials, auto-downloads or installation."""
import json,re,sys,urllib.request as http,urllib.error
from pathlib import Path
from providers import NoRedirect

def version(tag):
    match=re.fullmatch(r'[vV]?(\d{1,9})\.(\d{1,9})\.(\d{1,9})(?:\+[\w.-]+)?',tag,re.ASCII)
    if match:return tuple(map(int,match.groups()))

def repository(value):
    value=re.sub(r'^https://github\.com/','',value.strip(),flags=re.I).rstrip('/').removesuffix('.git')
    if re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9-]{0,38}/[A-Za-z0-9_.-]{1,100}',value) and value.split('/')[1] not in ('.','..'):return value

def check(value,current):
    repo=repository(value)
    if not repo:return dict(status='invalidRepo' if value.strip() else 'noRepo')
    request=http.Request(f'https://api.github.com/repos/{repo}/releases/latest',
        headers={'User-Agent':'MangaFlow/'+current,'Accept':'application/vnd.github+json'})
    try:
        with http.build_opener(NoRedirect).open(request,timeout=12) as response:
            release=json.loads(response.read(2097152))
        tag=release.get('tag_name','')
        if release.get('draft') or release.get('prerelease'):return dict(status='noRelease')
        remote,local=version(tag),version(current)
        if not remote or not local:return dict(status='badVersion')
        status='upToDate'
        if remote>local:status='newVersion'
        elif remote<local:status='localAhead'
        return dict(status=status,current=current,latest=tag,
                    link=f'https://github.com/{repo}/releases/latest')
    except urllib.error.HTTPError as e:
        return dict(status={404:'noRelease',403:'limited',429:'limited'}.get(e.code,'netError'))
    except (ValueError,OSError,AttributeError,TypeError):return dict(status='netError')

if __name__=='__main__':
    result=dict(status='netError')
    try:
        cfg=json.loads(Path('version.json').read_text(encoding='utf8'))
        result=check(json.loads(sys.stdin.readline()),cfg['version'])
    finally:print(json.dumps(dict(kind='update',**result)))
