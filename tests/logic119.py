"""Advanced display rules, snapshot round trips and concurrent quota enforcement."""
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from pathlib import Path
from threading import Barrier
import io
import json
import os
import secrets
import sys
import tempfile
import time

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from backend.surveys.models import Problem, custom_schema, validate_custom
from backend.collaboration.revisions import as_draft, shared_content


def conditions():
    rules = [dict(id='1', value='A'), dict(id='2', value='B')]
    questions = [
        dict(title='First', kind='one', options=['A','D'], shuffleOptions=True,
             quotas=[dict(value='A', limit=1)]),
        dict(title='Second', kind='multi', options=['B','C']),
        dict(title='Both', kind='text', when=dict(match='all', rules=rules)),
        dict(title='Either', kind='text', when=dict(match='any', rules=rules)),
    ]
    body = dict(title='Logic', questions=questions, shuffleQuestions=True)
    schema = custom_schema(body)
    draft = shared_content(as_draft(schema))
    assert draft['questions'][3]['extraRules']==[dict(source=2, value='B')]
    assert custom_schema(draft)==schema
    for first,second in [('A',['C']),('D',['B','C']),('D',['C']),('A',['B'])]:
        answers = {'1':first,'2':second}
        if first=='A' or 'B' in second:
            answers['4']='Either'
        if first=='A' and 'B' in second:
            answers['3']='Both'
        assert validate_custom(schema, answers)
        for key in ['3','4']:
            wrong = dict(answers)
            if key in answers:
                del wrong[key]
            else:
                wrong[key]='Unexpected'
            assert not validate_custom(schema, wrong)
    questions[0]['jump']=dict(to='3',value='D')
    schema = custom_schema(body)
    assert validate_custom(schema, {'1':'D'})
    assert not validate_custom(schema, {'1':'D','2':['B'],'4':'Hidden answer'})
    for change in [dict(when=dict(match='all',rules=rules*2)),
                   dict(when=dict(match='all',rules=[rules[0],dict(id='1',value='D')])),
                   dict(when=dict(match='any',rules=[dict(id='3',value='A')])),
                   dict(when=dict(match='xor',rules=rules)),
                   dict(when=dict(match='all',rules=[])), dict(shuffleOptions=True)]:
        try:
            custom_schema(dict(body, questions=questions[:2]+[dict(questions[2],**change)]))
        except Problem:
            continue
        raise AssertionError(change)
    for quota in [[dict(value='A',limit=n)] for n in [0,-1,True,'1',1.5,1000001]]+[
            [dict(value='missing',limit=1)],[dict(value='A',limit=1)]*2]:
        try:
            custom_schema(dict(body, questions=[dict(questions[0],quotas=quota)]+questions[1:]))
        except Problem:
            continue
        raise AssertionError(quota)


def wire(user, path, body=None):
    h=object.__new__(server.Handler)
    h.path='/api/'+path
    h.command='GET' if body is None else 'POST'
    raw=json.dumps(body).encode() if body is not None else b''
    h.client_address=('127.0.0.1',0)
    h.headers={'Content-Length':str(len(raw)), 'Content-Type':'application/json',
               'X-Survey':'1','Cookie':'dq=test-'+user}
    h.rfile=io.BytesIO(raw)
    def reply(data,status=200,**kwargs):
        h.result=(status,data)
    h.reply=reply
    h.do_GET()
    return h.result


def quotas():
    users=['alice','bob']
    with closing(server.connect()) as db, db:
        for name in users:
            db.execute("INSERT INTO users VALUES (?,'','')",(name,))
            db.execute("INSERT INTO sessions VALUES (?,?,?)",(server.digest('test-'+name),name,time.time()+360))
    status,result=wire('alice','create',dict(title='Slots',shuffleQuestions=True,responseMode='edit',responseIdentity='account',
        questions=[dict(title='Options',kind='multi',options=['A','B','C'],
                        quotas=[dict(value=v,limit=1) for v in ['A','B']])]))
    assert status==200, result
    k=result['kind']
    def opened(name):
        code,info=wire(name,'form/'+k)
        assert code==200, info
        return info
    def payload(name,values):
        f=opened(name)
        return dict(answers={'1':values},token=secrets.token_hex(16),started=f['started'],
                    signature=f['signature'],revision=(f.get('previous') or {}).get('revision',0))
    def submit(name,data):
        return wire(name,'submit/'+k,data)
    ready=Barrier(2)
    def compete(user):
        data=payload(user,['B'])
        ready.wait(timeout=10)
        return submit(user,data)[0],data
    with ThreadPoolExecutor(max_workers=2) as pool:
        results=list(pool.map(compete,users))
    assert sorted(r[0] for r in results)==[200,422], results
    n=next(i for i,r in enumerate(results) if r[0]==200)
    winner,other=users[n],users[1-n]
    assert submit(winner,results[n][1])[1]['received']
    assert opened(winner)['fullOptions']=={}
    seed=opened(winner)['previous']['orderSeed']
    assert 0<=seed<2**32
    assert opened(other)['fullOptions']=={'1':['B']}
    # A partial reservation (A before B) must roll back on failure.
    assert submit(other,payload(other,['A','B']))[0]==422
    assert submit(other,payload(other,['A']))[0]==200
    assert submit(winner,payload(winner,['A']))[0]==422
    assert opened(winner)['previous']['answers']=={'1':['B']}
    assert submit(winner,payload(winner,['B','C']))[0]==200
    assert submit(winner,payload(winner,['C']))[0]==200
    assert opened(winner)['previous']['orderSeed']==seed
    assert opened(other)['fullOptions']=={}
    assert submit(other,payload(other,['A','B']))[0]==200
    with closing(server.connect()) as db:
        assert db.execute('SELECT count(*) FROM answers WHERE kind=?',(k,)).fetchone()[0]==2
        assert dict(db.execute('SELECT value,quantity FROM option_usage WHERE kind=?',(k,)))=={'A':1,'B':1}


if __name__=='__main__':
    conditions()
    with tempfile.TemporaryDirectory() as folder:
        os.environ['DQ_DATA']=folder
        import server
        server.DB=Path(folder)/'logic.db'
        server.setup()
        quotas()
    print('PASS conditions, invalid rules, snapshots, concurrent submissions, quota rollback, retries and edits')
