"""Run against the actual HTTP handler with a temporary SQLite database only."""
from contextlib import closing
from io import BytesIO
import json
from pathlib import Path
import sys
import tempfile
import time
from zipfile import ZipFile

sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import server


def call(endpoint, actor='', expected=200, **payload):
    h = object.__new__(server.Handler)
    body = json.dumps(payload).encode()
    h.command = 'POST'
    h.path = ('/api/platform/' if actor=='admin' else '/api/')+'stats-'+endpoint
    h.headers = {'Content-Type':'application/json','X-Survey':'1','Content-Length':str(len(body)),
                 'Cookie':('dq_admin=' if actor=='admin' else 'dq=')+'test-'+actor}
    h.rfile = BytesIO(body)
    h.client_address = ('127.0.0.1',0)
    def reply(data,status=200,**kwargs):
        assert status==expected,(endpoint,status,expected,str(data)[:80])
        h.result=data
    h.reply=reply
    h.do_GET()
    return h.result


def share(action='create',kind='tourist',source='original',actor='owner',**kw):
    return call('share',actor,kind=kind,action=action,source=source,**kw)


def workbook(token,fields=None):
    with ZipFile(BytesIO(call('export',token=token,fields=fields or []))) as book:
        assert not any('sheet2.' in path for path in book.namelist())
        return ''.join(book.read(p).decode('utf8') for p in book.namelist())


def exercise(db):
    key='q0123456789abcdef'
    with db:
        for user in ('admin','owner','other'):
            db.execute('INSERT OR IGNORE INTO users VALUES (?,?,?)',(user,'',''))
            db.execute('INSERT INTO sessions VALUES(?,?,?)',(server.digest('test-'+user),user,time.time()+3600))
        for kind in server.META:
            db.execute('INSERT INTO published VALUES (?,?,?)',(kind,'owner',''))
        schema=server.custom_schema(dict(title='问卷',questions=[
            dict(title='选项',kind='multi',options=['A','B']),
            dict(title='留言',kind='text'),dict(title='邮件',kind='email'),
            dict(title='附件',kind='file'),dict(title='签字',kind='signature'),
            dict(title='评价',kind='rating'),dict(title='优先级',kind='rank',options=['甲','乙'])]))
        db.execute('INSERT INTO forms VALUES (?,?)',(key,''))
        db.execute('INSERT INTO published VALUES (?,?,?)',(key,'owner',json.dumps(schema)))
        db.execute("INSERT INTO studio_items(kind,owner) VALUES (?,'owner')",(key,))
        for i in range(2):
            data={'1':['A','B'] if i else ['A'],'2':'=sensitive'+str(i),'3':'closed@example.org',
                  '4':'closed-file','5':'closed-signature','6':i+4,'7':['甲','乙']}
            db.execute('INSERT INTO answers(kind,token,created,content) VALUES (?,?,?,?)',
                       (key,str(i),'2026-12-12T12:01:02+08:00',json.dumps(data)))
            db.execute('INSERT INTO details VALUES (?,?,?,?)',(str(i),'192.0.2.1','',33))
    share(actor='',expected=401)
    for action in ['status','create','revoke']: share(action,actor='other',expected=403)
    share(kind=key,expected=400)
    share(permissions={'ip':True},expected=400)
    share(permissions={'text':'false'},expected=400)
    share(days=-1,expected=400)
    share(label='a'*41,expected=400)
    share(label='a\nb',expected=400)
    share('revoke',expected=400)
    share('revoke',id=True,expected=400)
    share(id=9876,expected=409)
    for kind,total,questions in [('tourist',216,21),('operator',54,18)]:
        grant=share(kind=kind,days=30)
        token=grant['links'][0]['token']
        assert token and share('status',kind=kind,actor='admin')['links'][0]['token']==token
        report=call('public',token=token)
        assert report['total']==total and len(report['questions'])==questions
        for q in report['questions']:
            assert 'texts' not in q
            if q['type'] in ('one','matrix','cash'):
                for g in q.get('groups',[q]):
                    assert sum(o['count'] for o in g['options'])==g['answered'],q['title']
        call('detail',token=token,serial=1,expected=403)
        call('export',token=token,expected=403)
        assert share('status',kind=kind,source='online')['links']==[]
        share('revoke',kind=kind,source='online',id=grant['id'],expected=409)
        share('revoke',kind=kind,id=grant['id'])
        call('public',token=token,expected=410)

    def create(**permissions):
        return share(kind=key,source='online',days=0,permissions=permissions)['links'][0]['token']
    token=create(export=True)
    call('public',token=token[:-1]+('1' if token[-1]!='1' else '0'),expected=410)
    report=call('public',token=token)
    assert report['questions'][0]['options']==[dict(label='A',count=2),dict(label='B',count=1)]
    assert report['questions'][5]['average']==4.5 and report['questions'][6]['options'][0]['count']==2
    for data in [str(report),workbook(token)]:
        assert not any(s in data for s in ('sensitive','closed','192.0.2.1','12:01:02'))
    call('detail',token=token,serial=1,expected=403,permissions={'individual':True})
    another=token
    grant=share(kind=key,source='online',label='  项目组  ',permissions={'text':True})
    old=grant['links'][0]['token']
    assert grant['links'][0]['label']=='项目组' and grant['links'][1]['token']==another
    assert grant['links'][0]['id']==grant['id']
    share('revoke',kind='operator',source='online',id=grant['id'],expected=409)
    share(kind='operator',source='online',id=grant['id'],expected=409)
    share(kind=key,source='online',id=grant['id'],days=999,expected=400)
    assert call('public',token=old)['permissions']['text']
    changed=share(kind=key,source='online',id=grant['id'],permissions={'text':True})
    assert changed['id']>grant['id'] and len(changed['links'])==2
    token=changed['links'][0]['token']
    call('public',token=old,expected=410)
    assert not call('public',token=another)['permissions']['text']
    share('revoke',kind=key,source='online',id=grant['links'][1]['id'])
    call('public',token=another,expected=410)
    assert len(call('public',token=token)['questions'][1]['texts'])==2
    call('detail',token=token,serial=1,expected=403)
    token=create(individual=True,export=True)
    for data in [str(call('detail',token=token,serial=1)),workbook(token)]:
        assert '12:01:02' in data and not any(s in data for s in ('sensitive','closed','192.0.2.1'))
    call('export',token=token,fields=['ip'],expected=403)
    token=create(individual=True,ip=True,export=True,text=True)
    assert '192.0.2.1' not in workbook(token)
    call('detail',token=token,serial=0,expected=400)
    call('detail',token=token,serial=3,expected=404)
    for data in [str(call('detail',token=token,serial=1)),workbook(token,['ip'])]:
        assert '192.0.2.1' in data and '=sensitive0' in data and 'closed' not in data and '<f>' not in data
    with db: db.execute('INSERT INTO survey_guards VALUES (?,?,?)',(key,'{"noCopy":true}',1))
    assert call('public',token=token)['noCopy']
    call('export',token=token,expected=403)
    with db: db.execute('UPDATE survey_guards SET settings=?',(json.dumps({'privateResults':True}),))
    call('public',token=token,expected=403)
    call('detail',token=token,serial=1,expected=403)
    call('export',token=token,expected=403)
    with db:
        db.execute('DELETE FROM survey_guards')
        db.execute("INSERT INTO disabled VALUES ('owner')")
    call('public',token=token,expected=403)
    with db:
        db.execute('DELETE FROM disabled')
        db.execute("UPDATE studio_items SET archived='2026-01-01'")
    call('public',token=token,expected=403)
    with db:
        db.execute("UPDATE studio_items SET archived=''")
        db.execute("UPDATE stats_shares SET expires='2000-01-01 00:00:00'")
    call('public',token=token,expected=410)
    call('detail',token=token,serial=1,expected=410)
    assert not any(token in str(tuple(row)) for row in db.execute('SELECT * FROM journal'))
    server.LIMITS.clear()
    for i in range(30):
        grant=share(label=str(i))
        assert len(grant['links'])==i+1
    share(expected=409)
    new=share(id=grant['id'],label='replacement')
    assert len(new['links'])==30 and new['id']>grant['id']
    assert len(share(source='online')['links'])==1
    assert len(share(kind='operator')['links'])==1
    print('PASS 30 independent grants per source, replacement, rollback and scoped revocation')
    print('PASS anonymous report grants, original and online totals, expiry, revocation, privacy and export scopes')


with tempfile.TemporaryDirectory() as temp:
    server.DB=Path(temp)/'isolated.db'
    server.setup()
    server.setup()
    with closing(server.connect()) as db: exercise(db)
