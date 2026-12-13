"""Real in-process HTTP handlers with a disposable database, no source workbooks."""
import io
import json
import os
import sys
import tempfile
import time
from contextlib import closing
from pathlib import Path

sys.path.insert(0,str(Path(__file__).resolve().parents[1]))


def request(user,url,body,status=200):
    h=object.__new__(server.Handler)
    h.command='POST'
    h.path='/api/'+url
    h.client_address=('127.0.0.1',0)
    raw=json.dumps(body).encode()
    h.headers={'Content-Length':str(len(raw)),'Content-Type':'application/json','X-Survey':'1','Cookie':'dq=test-'+user}
    h.rfile=io.BytesIO(raw)
    def reply(data,status=200,**kwargs):
        h.result=(status,data)
    h.reply=reply
    h.do_GET()
    assert h.result[0]==status,(user,url,status,h.result)
    return h.result[1]


def exercise(db):
    for name in ('owner','alice','bob','guest'):
        db.execute("INSERT INTO users VALUES (?,'','')",(name,))
        db.execute('INSERT INTO sessions VALUES (?,?,?)',(server.digest('test-'+name),name,time.time()+1800))
    db.commit()
    initial=dict(title='Version 1',questions=[
        dict(uid=1,kind='one',title='First',options=['Yes','No']),
        dict(uid=2,kind='text',title='Why?',when={'id':'1','value':'Yes'},pageBreak=True)])
    kind=request('owner','create',dict(initial,publishSettings=dict(deadline='2032-01-01T10:00',quota=20),
                                       responseMode='once',responseIdentity='account'))['kind']
    db.execute("INSERT INTO team_projects VALUES(1,'owner','Team')")
    db.execute("INSERT INTO team_forms VALUES(1,?)",(kind,))
    for name in ('alice','bob'):
        flags=dict.fromkeys(teams.FLAGS,False)
        flags.update(edit=True,publish=name=='alice')
        db.execute("""INSERT INTO team_members(project,user,label,role,flags,expires,token)
                      VALUES (1,?,?,'editor',?,'','')""",(name,name,json.dumps(flags)))
    db.commit()
    base=dict(kind=kind,project=1)
    def rev(actor,action='open',status=200,**args):
        return request(actor,'revisions',dict(base,action=action,**args),status)
    first=rev('alice')
    assert first['canPublish'] and first['shared'] and not rev('bob')['canPublish']
    assert not first['settings']
    rev('guest',status=403)
    request('alice','revisions',dict(kind=kind,action='open'),403)
    key='edit-'+kind
    model=dict(initial,title='Version 2',responseMode='repeat')
    payload=dict(project=1,key=key,editVersion=first['editVersion'],rev='',content=model)
    saved=request('bob','studio/save',payload)
    current=rev('owner')
    assert current['rev']==saved['rev'] and current['author']=='bob'
    assert 'responseMode' not in current['content']
    request('alice','studio/save',payload,409)
    assert db.execute("SELECT count(*) FROM team_notices WHERE event='编辑冲突'").fetchone()[0]==1
    request('guest','studio/load',payload,403)
    submit=dict(model,edit=kind,project=1,editVersion=first['editVersion'],draft=dict(key=key,rev=saved['rev']),
                publishSettings=dict(deadline='',quota=1),responseMode='repeat',allowResume=False)
    request('bob','create',submit,403)
    request('alice','create',dict(submit,draft=None),409)
    request('alice','create',submit)
    assert db.execute("SELECT quota FROM controls WHERE kind=?",(kind,)).fetchone()[0]==20
    assert db.execute("SELECT deadline FROM forms WHERE kind=?",(kind,)).fetchone()[0]=='2032-01-01T10:00'
    assert server.distribute.schedule(db,kind)['responseMode']=='once'
    assert not rev('owner')['rev']
    request('owner','create',submit,409)
    request('owner','create',dict(initial,edit=kind),409)
    hist=rev('bob','history')
    assert [x['title'] for x in hist['items']]==['Version 2','Version 1']
    assert hist['items'][0]['author']=='alice'
    choice=dict(id=hist['items'][1]['id'],editVersion=hist['editVersion'],rev='')
    restored=rev('bob','restore',**choice)
    assert restored['key']==key and restored['rev']
    rev('owner','restore',409,**choice)
    opened=rev('alice')
    assert opened['schema']['title']=='Version 2' and opened['content']['title']=='Version 1'
    assert opened['content']['questions'][1]['source']==1 and opened['content']['questions'][1]['pageBreak']
    db.execute("UPDATE team_members SET expires='2001-01-01 00:00' WHERE user='bob'")
    db.commit()
    rev('bob','history',403)
    request('bob','studio/save',dict(payload,editVersion=hist['editVersion'],rev=restored['rev']),403)
    db.execute("INSERT INTO answers(kind,token,created,content) VALUES (?,'example','2026-01-01','{}')",(kind,))
    db.commit()
    choice['rev']=restored['rev']
    rev('owner','restore',409,**choice)
    assert rev('alice','history')['locked']
    copy=rev('owner','restore',copy=True,**choice)
    assert copy['key'].startswith('d-')
    assert request('owner','studio/load',dict(key=copy['key']))['content']['title']=='Version 1'
    request('owner','create',dict(submit,editVersion=hist['editVersion'],draft={'key':key,'rev':choice['rev']}),409)
    assert db.execute('SELECT count(*) FROM answers WHERE kind=?',(kind,)).fetchone()[0]==1
    assert rev('owner')['schema']['title']=='Version 2'
    db.execute("DELETE FROM revision_snapshots WHERE kind=?",(kind,))
    db.commit()
    legacy=rev('owner','history')['items'][0]
    assert legacy['current'] and not legacy['date'] and not legacy['author']
    print('PASS collaborative editing, revocation, conflict, publishing, schedule isolation, snapshot restore and original answers')


if __name__=='__main__':
    with tempfile.TemporaryDirectory() as root:
        os.environ['DQ_DATA']=root
        import server
        from backend.collaboration import teams
        server.DB=Path(root)/'test.db'
        server.setup()
        with closing(server.connect()) as conn:
            exercise(conn)
