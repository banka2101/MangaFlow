from unittest.mock import patch
from urllib.error import HTTPError
import io,json,updates
def run(repo='https://github.com/manga/flow.git',tag='v0.10.0',code=None,**opts):
    with patch('urllib.request.build_opener') as factory:
        opener=factory.return_value.open
        if code:opener.side_effect=HTTPError('',code,'error',{},None)
        else:opener.return_value=io.BytesIO(json.dumps(dict(tag_name=tag,**opts)).encode())
        result=updates.check(repo,'0.4.0')
        if repo in ('https://github.com/manga/flow.git','manga/flow'):
            req=opener.call_args.args[0]
            assert req.full_url=='https://api.github.com/repos/manga/flow/releases/latest'
            assert not req.has_header('Authorization')
        else:opener.assert_not_called()
        return result['status']
assert run()=='newVersion' and run('manga/flow','0.4.0')=='upToDate'
assert run(tag='v0.3.9')=='upToDate'
assert run(tag='v1.2.3-beta',prerelease=True)=='noRelease'
assert run(tag='foo')=='badVersion'
assert run('')=='noRepo'
for value in ['https://github.com.evil.com/x/y','../bad','a/..','user/a?token=key','user/a/more','https://me:pw@github.com/u/r']:
    assert run(value)=='invalidRepo'
for code,status in [(404,'noRelease'),(429,'limited'),(403,'limited'),(502,'netError')]:
    assert run(code=code)==status
print('Release check tests passed')
