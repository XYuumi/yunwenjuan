"""Check atomic, private organization of personal surveys on a new database."""
from contextlib import closing
from pathlib import Path
import io
import json
import sys
import tempfile
import time

sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import server
from backend.surveys import organize

K1,K2,K3=('q'+str(i).zfill(16) for i in range(3))


def call(action,actor='alpha',status=200,**args):
    h=object.__new__(server.Handler)
    h.command='POST'
    h.path='/api/platform/organize' if actor=='admin' else '/api/organize'
    raw=json.dumps({'action':action,'user':actor,**args}).encode()
    h.headers={'Cookie':('dq_admin=' if actor=='admin' else 'dq=')+'test-'+actor,
               'X-Survey':'1','Content-Length':str(len(raw)),'Content-Type':'application/json'}
    h.rfile=io.BytesIO(raw)
    h.client_address=('127.0.0.1',0)
    def reply(data,status=200,**kwargs):
        h.answer=(status,data)
    h.reply=reply
    h.do_GET()
    code,data=h.answer
    assert code==status,(actor,action,code,data)
    return data


def test(db):
    with db:
        for user in ['alpha','beta','admin']:
            if user!='admin':
                db.execute("INSERT INTO users VALUES(?,'','')",(user,))
            db.execute('INSERT INTO sessions VALUES(?,?,?)',(server.digest('test-'+user),user,time.time()+600))
        for kind in [K1,K2,K3]:
            db.execute("INSERT INTO forms VALUES(?,'')",(kind,))
            db.execute("INSERT INTO published VALUES(?,?,'{}')",(kind,'beta' if kind==K3 else 'alpha'))
    both=[K1,K2]
    call('move',actor='',status=401,kinds=both,value='A')
    call('move',actor='admin',status=403,kinds=both,value='A')
    call('move',user='beta',status=403,kinds=both,value='A')
    call('move',status=403,kinds=[K1,K3],value='A')
    call('move',status=400,kinds=[K1,K1],value='A')
    call('move',status=400,kinds=both,value='x'*25)
    assert not organize.summary(db,'alpha',False)['items']
    call('create',field='folder',value='A')
    call('create',field='folder',value='A',status=409)
    call('create',actor='beta',field='folder',value='A')
    call('create',field='tags',value='B')
    call('create',field='tags',value='x,y',status=400)
    call('move',kinds=both,value='A')
    call('pin',kinds=both)
    call('add',kinds=both,values=['B','B','C'])
    call('add',kinds=[K2],values=list('123456'))
    call('add',kinds=both,values=['D'],status=400)
    state=organize.summary(db,'alpha',False)
    assert state['items'][K1]['tags']==['B','C'] and 'D' not in state['labels']['tags']
    call('rename',field='folder',old='A',value='F')
    call('rename',field='tags',old='B',value='Z')
    state=call('remove',kinds=[K1],values=['C'])
    assert state['items'][K1]==dict(folder='F',tags=['Z'],pinned=True,trashed='')
    assert K3 not in state['items']
    assert organize.summary(db,'beta',False)['labels']==dict(folder=['A'],tags=[])
    call('unpin',kinds=[K2])
    call('delete',field='tags',old='Z')
    call('delete',field='folder',old='F')
    with db:
        db.execute("UPDATE studio_items SET archived='2026-01-01' WHERE kind=?",(K2,))
    call('move',kinds=both,value='X',status=409)
    state=organize.summary(db,'alpha',False)
    assert state['items'][K1]['folder']=='' and not state['items'][K1]['tags']
    assert state['items'][K2]['trashed'] and not state['items'][K2]['pinned']
    with db:
        db.execute("UPDATE published SET owner='beta' WHERE kind=?",(K1,))
    call('move',kinds=[K1],value='X',status=403)
    assert K1 not in organize.summary(db,'beta',False)['items']
    print('PASS organization, tags, pinning, atomic rollback, ownership, archive, transfer and private names')


if __name__=='__main__':
    with tempfile.TemporaryDirectory() as folder:
        server.DB=Path(folder)/'test.db'
        server.setup()
        server.setup()
        with closing(server.connect()) as db:
            test(db)
