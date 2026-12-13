"""Admin reset integration checks. No live sessions, email or production writes."""
import io, json, sys, tempfile, time
from contextlib import closing
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import server
from backend.platform import identity

def request(cookie,path,data=None,status=200):
    h=object.__new__(server.Handler)
    raw=json.dumps(data).encode()
    h.path='/api/'+path
    h.headers={'Content-Type':'application/json','Content-Length':str(len(raw)),'X-Survey':'1','Cookie':cookie}
    h.client_address=('127.0.0.1',0)
    h.command='GET' if data is None else 'POST'
    h.rfile=io.BytesIO(raw)
    h.reply=lambda payload,status=200,**kwargs:setattr(h,'result',(status,payload))
    h.do_GET()
    code,result=h.result
    assert code==status,(path,status,code)
    return result

with tempfile.TemporaryDirectory() as temp:
    server.DB=Path(temp)/'isolated.db'
    server.setup()
    admin='dq_admin=test-admin'
    user='dq=test-user'
    addr='test@example.invalid'
    login='15000000000'
    with closing(server.connect()) as db,db:
        db.execute("UPDATE users SET salt='a',hash=? WHERE name='admin'",(server.password('admin-credential','a'),))
        db.execute("INSERT INTO users VALUES('owner','b',?)",(server.password('owner-credential','b'),))
        db.execute("INSERT INTO login_names VALUES('owner',?,'150****0000')",(identity.login_hash(db,login),))
        db.execute("INSERT INTO emails VALUES('owner',?)",(addr,))
        for token,name in [('test-admin','admin'),('test-user','owner'),('test-other','owner')]:
            db.execute('INSERT INTO sessions VALUES(?,?,?)',(server.digest(token),name,time.time()+300))
            db.execute("INSERT INTO devices VALUES(?,'test','')",(server.digest(token),))
    assert request(admin,'platform/user-lookup',{'account':login})['name']=='owner'
    request(user,'user-lookup',{'account':login},403)
    request(user,'platform/user-lookup',{'account':login},401)
    owner,=request(admin,'platform/users')
    assert owner['loginHint']=='150****0000' and owner['devices']==2 and not {'hash','salt'} & owner.keys()
    route='platform/user-password'
    data=dict(name='owner',resetTag=owner['resetTag'],adminPassword='admin-credential',
              password='new-credential',confirm='new-credential')
    request('',route,data,401)
    request(user,route,data,401)
    request(user,'user-password',data,403)
    request(admin,'user-password',data,403)
    request(admin,route,dict(data,name='admin'),400)
    request(admin,route,dict(data,password='short'),400)
    request(admin,route,dict(data,confirm='not-matching'),400)
    request(admin,route,dict(data,adminPassword='wrong-credential'),403)
    assert request(user,'session')['user']=='owner'
    with patch.object(identity,'mail_ready',return_value=True),patch.object(identity,'mail') as mail:
        challenge='dq_challenge=test-browser'
        proof=request(challenge,'captcha',{'scope':'reset'})['captchaId']
        request(challenge,'reset',dict(name=login,address=addr,captchaId=proof,captcha=identity.codes[proof][3]))
        code=mail.call_args[0][1]
        assert request(admin,route,data)=={}
        request('','reset',dict(name=login,address=addr,code=code,password='invalidated-code'),400)
    assert not request(user,'session')['user'] and not request('dq=test-other','session')['user']
    assert request(admin,'platform/session')['admin']
    request(admin,route,data,409)
    with closing(server.connect()) as db,db:
        assert db.execute('SELECT count(*) FROM devices').fetchone()[0]==1
        assert db.execute("SELECT count(*) FROM journal WHERE actor='admin' AND event='重置用户密码' AND target='owner'").fetchone()[0]==1
        assert not db.execute("SELECT 1 FROM journal WHERE (actor||event||target||detail) LIKE '%credential%'").fetchone()
        assert db.execute("SELECT count(*) FROM messages WHERE name='owner' AND title NOT LIKE '%credential%'").fetchone()[0]==1
    request('','login',dict(name=login,password='owner-credential'),401)
    request('','login',dict(name=login,password='new-credential'))
    request(admin,'platform/user-state',dict(name='owner',disabled=True))
    fresh=request(admin,'platform/users')[0]
    request(admin,route,dict(data,resetTag=fresh['resetTag'],password='another-credential',confirm='another-credential'))
    assert request(admin,'platform/users')[0]['disabled']
    request('','login',dict(name=login,password='another-credential'),403)
print('PASS admin-only reset, password confirmation, stale forms, revocation, alias login, email invalidation, audit and disabled state')
