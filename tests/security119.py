"""Security center integration checks. No live sessions, email or production writes."""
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

    other='dq=test-other'
    devices=request(user,'devices')['devices']
    assert len(devices)==2 and all('key' not in d for d in devices)
    target=next(d['id'] for d in devices if not d['current'])
    request(admin,'platform/devices',{'device':target},409)
    assert len(request(user,'devices',{'device':target})['devices'])==1
    request(other,'devices',None,401)
    proof={'password':'owner-credential'}
    challenge=request(user,'factor',proof)
    seed=challenge['seed']
    stamp=int(time.time()/30)
    code=identity.totp(seed,stamp)
    request(user,'factor',dict(proof,seed='A'*32,code=code),400)
    codes=request(user,'factor',dict(proof,seed=seed,code=code))['codes']
    assert len(set(codes))==8 and request(user,'devices')['mfa']
    with closing(server.connect()) as db,db:
        assert not identity.check_factor(db,'owner',code)
        assert not identity.check_factor(db,'owner','')
        assert identity.check_factor(db,'owner',identity.totp(seed,stamp+1))
        assert not identity.check_factor(db,'owner',identity.totp(seed,stamp+1))
        db.execute("UPDATE users SET name='renamed' WHERE name='owner'")
        db.execute("UPDATE sessions SET name='renamed' WHERE name='owner'")
        assert not identity.check_factor(db,'renamed','')
        identity.record_environment(db,'renamed','Firefox','Windows','192.0.2.1')
        identity.record_environment(db,'renamed','Firefox','Windows','192.0.2.2')
        identity.record_environment(db,'renamed','Firefox','Windows','198.51.100.2')
        assert db.execute("SELECT count(*) FROM messages WHERE name='renamed' AND title LIKE '检测到%'").fetchone()[0]==1
    login_data=dict(proof,name=login)
    assert request('','login',login_data,401)['factorRequired']
    request('','login',dict(login_data,factor=codes[0]))
    request('','login',dict(login_data,factor=codes[0]),401)
    admin_proof={'password':'admin-credential'}
    admin_seed=request(admin,'platform/factor',admin_proof)['seed']
    request(admin,'platform/factor',dict(admin_proof,seed=admin_seed,code=identity.totp(admin_seed,int(time.time()/30))))
    request(user,'factor',dict(proof,disable=True,code=codes[1]))
    assert not request(user,'devices')['mfa'] and request(admin,'platform/devices')['mfa']
    assert len(request(user,'devices')['devices'])==1
    from backend.platform.site_config import DEFAULTS
    data=dict(DEFAULTS,accent='#113344',doneTitle='OK')
    request(user,'site',data,403)
    request(admin,'platform/site',dict(data,accent='bad'),400)
    request(admin,'platform/site',data)
    assert request('','session')['site']['doneTitle']=='OK'
print('PASS session revocation, MFA enrollment, rename, replay, recovery, new environment, branding')
