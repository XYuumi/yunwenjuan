"""Integration tests use synthetic accounts, forms and responses in a temporary DB."""
from contextlib import closing
from datetime import datetime,timedelta
from pathlib import Path
import io
import json
import sys
import tempfile
import time
from zipfile import ZipFile

sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import server
from backend.collaboration import teams

KIND='q0000000000000001'
EDIT='q0000000000000002'


def request(actor,action='list',status=200,**body):
    h=object.__new__(server.Handler)
    h.command='POST'
    h.path='/api/platform/teams' if actor=='admin' else '/api/teams'
    if action.startswith(('library:','reminders:','subscriptions:','metrics:')):
        route,action=action.split(':')
        h.path=h.path.replace('/teams','/'+route)
    if action.startswith('brief:'):
        h.path=h.path.replace('/teams','/briefs')
        action=action.split(':')[1]
    raw=json.dumps(dict(body,action=action)).encode()
    h.headers={'Cookie':('dq_admin=' if actor=='admin' else 'dq=')+'test-'+actor,
               'X-Survey':'1','Content-Length':str(len(raw)),'Content-Type':'application/json'}
    h.rfile=io.BytesIO(raw)
    h.client_address=('127.0.0.1',0)
    def reply(data,status=200,**kwargs):
        h.answer=(status,data)
    h.reply=reply
    h.do_GET()
    code,data=h.answer
    assert status==code,(actor,action,status,code,str(data)[:100])
    return data


def download(**kwargs):
    with ZipFile(io.BytesIO(request('analyst','export',kind=KIND,**kwargs))) as z:
        return z.read('xl/worksheets/sheet1.xml').decode()


def run(db):
    schema=server.custom_schema(dict(title='Logic',design={'accent':'#116699','back':'dots'},questions=[
        dict(kind='multi',title='A',options=['a','b'],jump=dict(value='b',to='3')),
        dict(kind='one',title='B',options=['c','d']),
        dict(kind='text',title='C'),dict(kind='text',title='D',when=dict(id='2',value='c'))]))
    assert server.validate_custom(schema,{'1':['b'],'3':'yes'})
    assert not server.validate_custom(schema,{'1':['a'],'3':'yes'})
    assert not server.validate_custom(schema,{'1':['b'],'2':'c','3':'yes','4':'bad'})
    assert server.validate_custom(schema,{'1':['a'],'2':'c','3':'yes','4':'yes'})
    people=['owner','editor','analyst','viewer','external','admin']
    for user in people:
        if user!='admin':
            db.execute("INSERT INTO users VALUES(?,'','')",(user,))
        db.execute('INSERT INTO sessions VALUES(?,?,?)',(server.digest('test-'+user),user,time.time()+600))
    schema=server.custom_schema(dict(title='Test',questions=[
        dict(title='Choice',kind='one',options=['A','B']),
        dict(title='Note',kind='text'),dict(title='Mailbox',kind='email')]))
    for kind in (KIND,EDIT):
        db.execute("INSERT INTO forms VALUES(?,'')",(kind,))
        db.execute("INSERT INTO published VALUES(?,'owner',?)",(kind,json.dumps(schema)))
    for n,choice in enumerate(('A','B','A'),1):
        content=json.dumps({'1':choice,'2':'PrivateNote'+str(n),'3':'confidential@example.invalid'})
        db.execute('INSERT INTO answers(kind,token,created,content) VALUES(?,?,?,?)',
                   (KIND,'token'+str(n),f'2026-03-0{n}T10:00:00+08:00',content))
        db.execute("INSERT INTO details VALUES(?,?,?,45)",('token'+str(n),f'192.0.2.{n}',f'2026-03-0{n}T09:59:15'))
    db.commit()
    request('',status=401)
    request('admin',status=403)
    pid=request('owner','create',name='Test group')['id']
    other=request('external','create',name='Second group')['id']
    request('external','attach',403,project=other,kind=KIND)
    for kind in (KIND,EDIT):
        request('owner','attach',project=pid,kind=kind)
    request('owner','invite',400,project=pid,role='viewer',user='editor',permissions={'publish':True})
    request('owner','invite',400,project=pid,role='viewer',user='editor',permissions={'ip':True})
    mids={}
    for user in ('analyst','viewer','editor'):
        sent=request('owner','invite',project=pid,role=user,user=user)
        mids[user]=sent['id']
        assert 'token' not in sent['projects'][0]['members'][0]
        assert teams.unread(db,user)==1
        invitation=request(user)['invites'][0]
        ticket=dict(token=invitation['token'],project=pid)
        request(user,'report',403,project=pid,kind=KIND)
        request('external','accept',410,**ticket)
        request(user,'accept',410,project=other,token=ticket['token'])
        request(user,'accept',**ticket)
        request(user,'accept',410,**ticket)
        assert not request(user)['invites']
        assert request(user,'read')['notifications'][0]['read']
    assert teams.can(db,'editor',EDIT,'edit')==pid
    assert teams.can(db,'editor',EDIT,'publish') is None
    request('viewer','update',403,project=pid,member=mids['viewer'],role='analyst')
    request('external','remove',404,project=other,member=mids['viewer'])
    request('viewer','preview',project=pid,kind=EDIT)
    request('external','preview',403,project=pid,kind=EDIT)
    request('external','activity',403,project=pid)
    request('owner','activity',400,project=pid,before=-1)
    request('owner','activity',400,project=pid,before=True)
    db.executemany("INSERT INTO team_events(project,actor,event,kind,target,created) VALUES(?,?,?,?,?,?)",
                   [(pid,'viewer','preview '+str(n),KIND,'private label','2026-04-01 12:00:00') for n in range(205)])
    db.commit()
    latest=request('viewer')['projects'][0]
    assert len(latest['activity'])==200 and latest['activity'][0]['event']=='preview 204'
    older=request('viewer','activity',project=pid,before=latest['activityBefore'])
    assert older['activity'][0]['event']=='preview 4' and older['activityBefore'] is None
    assert all(r['actor']=='viewer' and not r['target'] for r in latest['activity']+older['activity'])
    assert request('owner','activity',project=pid)['activity'][0]['target']=='private label'
    report=dict(project=pid,kind=KIND)
    # Discussion is scoped to one shared survey. Tasks require the owner to
    # assign them, and can only be updated by the assignee or the owner.
    request('external','thread',403,**report)
    request('owner','comment',400,content=' ',**report)
    request('viewer','assign',403,assignee='owner',content='Test',**report)
    request('owner','assign',400,assignee='external',content='Test',**report)
    request('viewer','comment',content='<title>PrivateNote</title>',**report)
    notice=request('owner')['notifications'][0]
    assert notice['event']=='发表评论' and notice['kind']==KIND and 'PrivateNote' not in str(notice)
    assigned=request('owner','assign',assignee='viewer',content='Verify draft',**report)['id']
    assert request('viewer')['notifications'][0]['event']=='分派任务'
    assert not request('viewer','thread',project=pid,kind=EDIT)['items']
    assert request('viewer','thread',scope='mine',**report)['items'][0]['id']==assigned
    assert not request('viewer','thread',**report)['people']
    assert 'viewer' in request('owner','thread',**report)['people']
    assert len(request('viewer','thread',scope='comments',**report)['items'])==1
    request('editor','resolve',403,id=assigned,version=1,done=True,**report)
    request('owner','resolve',403,id=assigned,version=1,done=True,project=pid,kind=EDIT)
    request('viewer','resolve',id=assigned,version=1,done=True,**report)
    request('owner','resolve',409,id=assigned,version=1,done=True,**report)
    assert request('owner','thread',scope='done',**report)['items'][0]['version']==2
    request('owner','resolve',id=assigned,version=2,done=False,**report)
    assert request('viewer','thread',scope='open',**report)['items'][0]['version']==3
    assert not request('viewer','thread',scope='done',**report)['items']
    request('external','library:publish',403,category='Demo',**report)
    request('viewer','library:publish',403,category='Demo',**report)
    request('owner','library:publish',category='Service',**report)
    request('viewer','library:star',value=True,**report)
    assert any(f.get('template',{}).get('favorite') for f in request('viewer')['projects'][0]['forms'])
    key=request('viewer','library:copy',**report)['key']
    draft=db.execute("SELECT content FROM studio_drafts WHERE owner='viewer' AND key=?",(key,)).fetchone()[0]
    assert 'PrivateNote' not in draft and '192.0.2.' not in draft and len(json.loads(draft)['questions'])==3
    request('external','library:copy',403,**report)
    request('owner','library:remove',**report)
    request('viewer','library:copy',404,**report)
    assert not db.execute('SELECT * FROM team_stars').fetchone()
    request('owner','library:publish',category='Service',**report)
    from backend.reporting import reminders
    request('analyst','reminders:read',403,kind=KIND)
    cfg=dict(kind=KIND,version=0,goal=3,hours=24)
    request('owner','reminders:save',400,**dict(cfg,hours=12))
    assert request('owner','reminders:save',**cfg)['total']==3
    request('owner','reminders:save',409,**cfg)
    with db:
        db.execute("UPDATE forms SET deadline='2028-01-03T12:00' WHERE kind=?",(KIND,))
        for day in (1,2,2,3):
            reminders.evaluate(db,KIND,datetime(2028,1,day,12,tzinfo=server.TZ))
        db.execute("UPDATE forms SET deadline='' WHERE kind=?",(KIND,))
    assert db.execute("SELECT count(*) FROM messages WHERE kind=? AND (title LIKE '收集目标%' OR title LIKE '问卷即将%')",(KIND,)).fetchone()[0]==2
    request('viewer','report',403,**report)
    request('editor','detail',403,serial=1,**report)
    request('analyst','detail',403,serial=1,**report)
    request('analyst','export',403,**report)
    summary=request('analyst','report',**report)
    assert summary['total']==3 and summary['questions'][0]['options'][0]['count']==2
    assert 'PrivateNote' not in str(summary) and '192.0.2.' not in str(summary)
    from backend.reporting import briefs
    from datetime import date
    assert briefs.period(date(2024,3,1),'month')==(date(2024,1,1),date(2024,2,1),date(2024,3,1))
    assert briefs.period(date(2026,3,9),'week')[1]==date(2026,3,2)
    request('analyst','brief:period',403,mode='month',start='2025-01-01',**report)
    for mode,start in [('month','2025-01-02'),('week','2026-12-13'),('day','2026-02-30'),('day','9999-12-31')]:
        request('owner','brief:period',400,mode=mode,start=start,kind=KIND)
    for mode,start,count in [('month','2026-03-01',3),('week','2026-03-02',2),('day','2026-03-03',1),('day','2026-02-28',0)]:
        live=request('owner','brief:period',mode=mode,start=start,kind=KIND)
        assert live['summary']['total']==count
        assert 'PrivateNote' not in str(live) and '192.0.2.' not in str(live)
    assert not db.execute('SELECT 1 FROM brief_editions WHERE kind=?',(KIND,)).fetchone()
    request('','brief:screen',401,kind=KIND)
    request('analyst','brief:screen',403,**report)
    wall=request('owner','brief:screen',kind=KIND)
    assert set(wall)=={'summary'} and set(wall['summary'])=={'total','title','days','charts'}
    request('','brief:read',401,kind=KIND)
    request('viewer','brief:read',403,**report)
    request('analyst','brief:pdf',403,**report)
    request('analyst','brief:configure',403,**report)
    request('analyst','brief:read',403,serials=[1],**report)
    result=request('owner','brief:read',kind=KIND,serials=[2])
    assert result['summary']['total']==1 and result['summary']['charts'][0]['options'][1]['count']==1
    request('analyst','subscriptions:set',403,project=pid,kind=KIND,cadence='off')
    request('admin','subscriptions:list',403)
    request('owner','metrics:read',403,days=7)
    request('admin','metrics:read',400,days=5)
    stats118=request('admin','metrics:read',days=0)
    assert stats118['total']==3 and stats118['series']==[('2026-03',3)]
    assert 'PrivateNote' not in str(stats118) and '192.0.2.' not in str(stats118)
    opts=dict(kind=KIND,pins=['2','1'],shared=False,cadence='both',version=0)
    request('owner','brief:configure',400,**dict(opts,pins=['1','1']))
    first=request('owner','brief:configure',**opts)
    request('owner','brief:configure',409,**opts)
    assert len(first['editions'])==2
    assert not request('analyst','brief:read',**report)['editions']
    eid=first['editions'][0]['id']
    request('analyst','brief:read',403,edition=eid,**report)
    request('owner','brief:read',404,kind=EDIT,edition=eid)
    opts.update(shared=True,version=1)
    request('owner','brief:configure',**opts)
    briefs.tick(server.connect)
    assert len(request('analyst','brief:read',**report)['editions'])==2
    assert 'texts' not in str(request('analyst','brief:read',edition=eid,**report))
    with db:
        db.execute('BEGIN IMMEDIATE')
        briefs.generate(db,KIND,date(2026,4,1))
        briefs.generate(db,KIND,date(2026,4,1))
    march=db.execute("SELECT summary FROM brief_editions WHERE mode='month' AND start='2026-03-01'").fetchone()
    assert json.loads(march[0])['total']==3 and 'PrivateNote' not in march[0]
    sub=dict(kind=KIND,project=pid)
    assert any(r['kind']==KIND for r in request('analyst','subscriptions:list')['items'])
    request('external','subscriptions:set',403,**sub,cadence='off')
    request('analyst','subscriptions:set',**sub,cadence='week')
    request('owner','subscriptions:set',kind=KIND,project=0,cadence='off')
    before=db.execute('SELECT count(*) FROM messages').fetchone()[0]
    last=db.execute('SELECT coalesce(max(id),0) FROM team_notices').fetchone()[0]
    with db:
        briefs.generate(db,KIND,date(2030,5,1))
    assert db.execute('SELECT count(*) FROM messages').fetchone()[0]==before
    assert [r[0] for r in db.execute("SELECT event FROM team_notices WHERE id>? AND recipient='analyst'",(last,))]==['问卷周报已生成']
    request('owner','subscriptions:set',kind=KIND,project=0,cadence='both')
    request('analyst','subscriptions:set',**sub,cadence='both')
    def update(**permissions):
        return request('owner','update',project=pid,member=mids['analyst'],role='analyst',
                       permissions=dict(stats=True,export=True,**permissions))
    update()
    pdf=request('analyst','brief:pdf',**report)
    assert pdf['canExport'] and 'PrivateNote' not in str(pdf) and '192.0.2.' not in str(pdf)
    request('owner','brief:configure',**dict(opts,version=2,shared=False,cadence='off'))
    request('analyst','brief:pdf',403,edition=eid,**report)
    assert 'PrivateNote' not in download(project=pid)
    request('analyst','export',403,fields=['ip'],**report)
    update(individual=True)
    assert 'PrivateNote' not in str(request('analyst','detail',serial=1,**report))
    assert '192.0.2.' not in download(project=pid)
    request('analyst','export',403,fields=['ip'],**report)
    update(individual=True,text=True,ip=True)
    for name,f in [('subset',{'groupBy':'1','pick':'A','from':'2026-03-02'}),
                   ('invalid',{'keyword':'PrivateNote'}),('hidden',{'rules':[dict(field='2',op='has',value='')]})]:
        db.execute("INSERT INTO report_filters VALUES('owner',?,'online',?,?)",(KIND,name,json.dumps(f)))
    db.commit()
    for name in ['invalid','hidden']:
        request('owner','share',400,name=name,**report)
    result=request('owner','share',name='subset',**report)
    fid=next(f for f in result['projects'][0]['forms'] if f['kind']==KIND)['filters'][0]['id']
    assert request('analyst','report',filter=fid,**report)['total']==1
    detail=request('analyst','detail',serial=1,filter=fid,**report)
    assert detail['ip']=='192.0.2.3' and 'PrivateNote3' in str(detail) and 'confidential' not in str(detail)
    request('analyst','detail',404,serial=2,filter=fid,**report)
    sheet=download(project=pid,filter=fid,fields=['ip','duration','started'])
    assert 'PrivateNote3' in sheet and '192.0.2.3' in sheet
    assert '192.0.2.2' not in sheet and 'confidential' not in sheet and 'PrivateNote2' not in sheet
    request('owner','unshare',filter=fid,**report)
    request('analyst','report',404,filter=fid,**report)
    db.execute("INSERT INTO survey_guards VALUES(?,?,1)",(KIND,json.dumps(dict(noCopy=True))))
    db.commit()
    request('analyst','export',403,**report)
    request('viewer','library:copy',403,**report)
    db.execute('UPDATE survey_guards SET settings=?',(json.dumps(dict(privateResults=True)),))
    db.commit()
    for action in ('report','detail','preview','export','thread'):
        request('analyst',action,403,**report)
    db.execute('DELETE FROM survey_guards')
    soon=(datetime.now(server.TZ)+timedelta(hours=2)).strftime('%Y-%m-%d %H:%M')
    db.execute("UPDATE team_members SET expires=? WHERE user='analyst'",(soon,))
    db.commit()
    before=teams.unread(db,'analyst')
    assert teams.unread(db,'analyst')==before
    db.execute("UPDATE team_members SET expires='2020-01-01 09:00' WHERE user='analyst'")
    db.commit()
    assert teams.unread(db,'analyst')==before+1
    db.commit()
    request('analyst','report',403,**report)
    request('analyst','thread',403,**report)
    request('owner','assign',400,assignee='analyst',content='Test',**report)
    request('analyst','detail',403,serial=1,**report)
    request('analyst','export',403,**report)
    request('analyst','brief:pdf',403,**report)
    request('owner','remove',member=mids['editor'],project=pid)
    request('editor','activity',403,project=pid,before=latest['activityBefore'])
    request('editor','thread',403,**report)
    request('editor','comment',403,content='Bye',**report)
    assert teams.can(db,'editor',EDIT,'edit') is None
    request('owner','invite',project=pid,user='editor',role='editor')
    old=request('editor')['invites'][0]
    request('owner','remove',project=pid,member=old['id'])
    request('editor','accept',410,project=pid,token=old['token'])
    request('owner','invite',project=pid,user='editor',role='editor')
    request('editor','decline',project=pid,token=request('editor')['invites'][0]['token'])
    assert not request('editor')['invites']
    request('owner','invite',project=pid,user='notRegistered',role='editor')
    db.execute("INSERT INTO users VALUES('notRegistered','','')")
    db.execute("INSERT INTO sessions VALUES(?,'notRegistered',?)",(server.digest('test-notRegistered'),time.time()+600))
    db.commit()
    assert not request('notRegistered')['invites']
    db.execute("INSERT INTO disabled VALUES('owner')")
    db.commit()
    request('viewer','preview',403,**report)
    assert not request('viewer')['projects']
    db.execute("DELETE FROM disabled")
    db.execute("INSERT INTO disabled VALUES('viewer')")
    db.commit()
    request('viewer','preview',403,**report)
    db.execute("DELETE FROM disabled")
    db.execute("UPDATE users SET name='renamed' WHERE name='owner'")
    db.execute("UPDATE published SET owner='renamed' WHERE owner='owner'")
    db.execute("INSERT INTO users VALUES('owner','','')")
    db.commit()
    request('viewer','preview',**report)
    assert not request('owner')['projects']
    db.execute("UPDATE users SET name='newViewer' WHERE name='viewer'")
    db.execute("INSERT INTO users VALUES('viewer','','')")
    db.execute("INSERT INTO sessions VALUES(?,'newViewer',?)",(server.digest('test-newViewer'),time.time()+600))
    db.commit()
    assert not request('viewer')['projects']
    request('viewer','preview',403,**report)
    request('newViewer','preview',**report)
    assert request('newViewer','thread',scope='mine',**report)['items'][0]['assignee']=='newViewer'
    db.execute("UPDATE published SET owner='external' WHERE kind=?",(KIND,))
    db.commit()
    request('newViewer','preview',403,**report)
    request('newViewer','thread',403,**report)
    for table in ('brief_settings','brief_editions','collection_alerts','team_templates'):
        assert not db.execute('SELECT 1 FROM '+table+' WHERE kind=?',(KIND,)).fetchone()
    assert all('PrivateNote' not in str(tuple(r)) for r in db.execute('SELECT * FROM team_events'))
    print('PASS calendar reports, PDF grants, team permissions, invitations, isolation, filters, protected XLSX, expiry and revocation')


if __name__=='__main__':
    with tempfile.TemporaryDirectory() as temp:
        server.DB=Path(temp)/'test.db'
        server.setup()
        server.setup()
        with closing(server.connect()) as db:
            run(db)
