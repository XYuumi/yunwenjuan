import sys, tempfile, json, hashlib, base64, secrets
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import server
from backend.platform import identity
from contextlib import closing
temp=tempfile.TemporaryDirectory()
server.DB=Path(temp.name)/'temporary.db'
server.setup()
server.setup()
def invoke(role,endpoint,data=None,expected=200,browser=None):
    h=object.__new__(server.Handler)
    raw=json.dumps(data).encode()
    h.command='GET' if data is None else 'POST'
    h.path='/api/'+('platform/' if role=='admin' else '')+endpoint
    h.headers={'Content-Type':'application/json','Content-Length':str(len(raw)),'X-Survey':'1','Cookie':browser.dq}
    import io
    h.rfile=io.BytesIO(raw);h.client_address=('127.0.0.1',0)
    def reply(payload,status=200,**kwargs):
        assert status==expected,(endpoint,status,str(payload)[:80],expected)
        h.out=payload
    h.reply=reply
    h.do_GET()
    if hasattr(h,'cookie'):
        browser.dq=(browser.dq+'; '+h.cookie.split(';')[0]).strip('; ')
    return h.out
class Client:
    def __init__(self,role):self.dq='';self.role=role
    def __call__(self,*args):return invoke(self.role,*args,browser=self)
    def challenge(self,scope):
        issued=self('captcha',dict(scope=scope))
        cid=issued['captchaId']
        assert base64.b64decode(issued['png']).startswith(b'\x89PNG')
        assert self('audio/'+cid).startswith(b'RIFF')
        assert len(self('audio/'+cid+'?lang=en'))==44+9800*len(identity.codes[cid][3])
        return dict(captchaId=cid,captcha=identity.codes[cid][3])
    def register(self,name):
        data=dict(name=name,password='temporary-pass-1')
        self('register',data,428)
        proof=self.challenge('register')
        self('register',{**data,**proof})
        self('register',{**data,**proof},428)
        assert self('session')['user']==name
with closing(server.connect()) as db,db:
    db.execute('UPDATE users SET hash=?,salt=?',(server.password('temporary-admin','salt'),'salt'))
a=Client('admin')
b=Client('owner')
c=Client('viewer')
anon=Client('anon')
a('login',dict(name='admin',password='temporary-admin'),428)
a('login',dict(name='admin',password='temporary-admin',**a.challenge('admin')))
assert a('session')['admin']
b.register('owner')
c.register('viewer')
pref=dict(lang='en-US',accent='blue',size='large',motion='auto',density='compact',mode='dark')
opt=dict(account='owner',prefs=pref)
anon('preferences',opt,401)
c('preferences',opt,409)
b('preferences',dict(account='owner',prefs={**pref,'mode':'invalid'}),400)
b('preferences',opt)
assert b('session')['preferences']==pref and not c('session')['preferences']
note=dict(action='save',version='1.11.4',title='测试',content='仅供验收',id=0,released='2025-09-01')
for cl in (anon,b,c):cl('releases',note,403)
nid=a('releases',note)['id']
assert not any(r['id']==nid for r in anon('releases')['items'])
assert note['version'] not in anon('releases')['dates']
a('releases',note,409)
a('releases',dict(action='publish',id=nid,revision=1))
a('releases',dict(action='withdraw',id=nid,revision=1),409)
assert anon('releases')['dates'][note['version']]=='2025-09-01'
edit=dict(note,id=nid,revision=2,content='编辑后立即可见',released='2025-08-01',displayTime='19:05')
for invalid in [dict(released='2025-02-29'),dict(released='2090-02-12'),dict(displayTime='25:01'),dict(released=None)]:
    a('releases',dict(edit,**invalid),400)
for cl in (anon,b,c):cl('releases',edit,403)
with closing(server.connect()) as db:
    original=db.execute('SELECT released FROM release_notes WHERE id=?',(nid,)).fetchone()[0]
a('releases',edit)
a('releases',edit,409)
server.setup()
published=anon('releases')
assert published['dates'][note['version']]=='2025-08-01'
updated=next(r for r in published['items'] if r['id']==nid)
assert updated['content']==edit['content'] and updated['displayTime']=='19:05'
with closing(server.connect()) as db:
    assert db.execute('SELECT released FROM release_notes WHERE id=?',(nid,)).fetchone()[0]==original
    assert db.execute('SELECT detail FROM journal WHERE target=? ORDER BY id DESC',(note['version'],)).fetchone()[0]=='2025-08-01 19:05'
a('releases',dict(action='withdraw',id=nid,revision=3))
assert note['version'] not in anon('releases')['dates']
assert len(anon('releases')['items'])==19
assert anon('releases')['version']=='1.19.0'
existing=next(r for r in a('releases')['items'] if r['version']=='1.11.1')
a('releases',dict(existing,action='save',released='2026-12-09'))
assert anon('releases')['dates']['1.11.1']=='2026-12-09'
print('PASS account preferences, invalid input, draft visibility, publishing and stale revisions')
with closing(server.connect()) as db,db:
 for k in server.META: db.execute('INSERT INTO published VALUES(?,?,?)',(k,'owner',''))
for k in server.META:
 for cl in (anon,b,c):
    cl('history-template/'+k,None,403)
    cl('history',dict(kind=k,text='x'),403)
    cl('history',dict(kind=k,text='x',token='x'),403)
 assert len(a('history-template/'+k))>300
 assert b('export/'+k+'/original')==server.FILES[k].read_bytes()
 assert len(a('result/'+k+'/original')['answers'])==server.META[k][2]
 assert a('insights/'+k+'/original/export',{'serials':[1,2]})[:2]==b'PK'
 c('result/'+k+'/original',None,403)
 c('apply/'+k,dict(level='view',reason='check'))
 rid=b('admin/requests')[0]['id']
 b('admin/decide',dict(state='approved',id=rid,until='2099-01-01T00:00'))
 assert c('result/'+k+'/original')['details']==[]
 c('export/'+k+'/original',None,403)
 c('inspect',dict(kind=k),403)
 with closing(server.connect()) as db,db:db.execute("UPDATE decisions SET until='2000-01-01T00:00' WHERE id=?",(rid,))
 c('result/'+k+'/original',None,403)
print('PASS login captcha audio, registration, replay, 18 forbidden import requests, original exports, expiry, permissions')
for k in server.META:
 loc=anon('form/'+k)['translations']
 assert len(loc['versions'])==6
 for labels in loc['versions'].values():assert set(labels)==set(loc['source'])
 for cl in anon,c:cl('locales',dict(kind=k),403)
 assert b('locales',dict(kind=k))['versions']['ja-JP']['live']==loc['versions']['ja-JP']
test=b('create',dict(title='测试译文',questions=[
 dict(title='类型',kind='one',options=['是','否']),
 dict(title='补充',kind='long',when=dict(id='1',value='是'))],publishSettings=dict(quota=0,deadline='')))['kind']
p=b('locales',dict(kind=test))
draft={'title':'テスト','step.0':'質問','1.title':'選んでください','1.options.0':'はい','1.options.1':'いいえ','2.title':'補足'}
base=dict(kind=test,lang='ja-JP',tag=p['tag'])
b('locales',dict(base,action='save',revision=0,values={'title':'未公開'}))
assert not anon('form/'+test)['translations']['versions']
b('locales',dict(base,action='publish',revision=0,values=draft),409)
b('locales',dict(base,action='publish',revision=1,values={'title':'未完成'}),400)
b('locales',dict(base,action='publish',revision=1,values={**draft,'1.options.1':'はい'}),400)
for idx,lang in enumerate(('ja-JP','en-US')):
 labels=draft if not idx else dict(zip(draft,['Test','Items','Select','Yes','No','Remarks']))
 b('locales',dict(base,lang=lang,action='publish',revision=1-idx,values=labels))
 page=anon('form/'+test)
 assert page['translations']['versions'][lang]==labels
 submit=dict(token=secrets.token_hex(16),started=page['started'],signature=page['signature'])
 anon('submit/'+test,dict(submit,answers={'1':labels['1.options.0'],'2':'回答'}),400)
 anon('submit/'+test,dict(submit,answers={'1':'是','2':('原文','Response')[idx]}))
data=b('result/'+test+'/online')
assert [r['1'] for r in data['answers']]==['是','是']
assert {r['2'] for r in data['answers']}=={'原文','Response'}
assert b('export/'+test+'/online')[:2]==b'PK'
b('locales',dict(base,action='withdraw',revision=2))
assert 'ja-JP' not in anon('form/'+test)['translations']['versions']
gates=dict(noCopy=False,hideShare=False,exportOff=False,requestsOff=False,privateResults=False)
def change_guards(**kw):
    body=dict(kind=test,guards={**gates,**kw},guardVersion=b('session')['forms'][test]['guardVersion'])
    for client in (c,anon):client('guards',body,403)
    b('guards',body)
    b('guards',body,409)
c('apply/'+test,dict(reason='research',level='export'))
rid=next(r['id'] for r in b('admin/requests') if r['kind']==test)
b('admin/decide',dict(id=rid,state='approved'))
assert c('export/'+test+'/online')[:2]==b'PK'
change_guards(noCopy=True,hideShare=True)
assert anon('form/'+test)['distribution']['noCopy']
assert anon('form/'+test)['distribution']['hideShare']
for mode in ('noCopy','exportOff'):
 if mode=='exportOff':change_guards(exportOff=True)
 assert c('session?q='+test)['forms'][test]['access']=='view'
 assert c('result/'+test+'/online')['details']==[]
 c('export/'+test+'/online',None,403)
 c('insights/'+test+'/online/export',{'serials':[1]},403)
 c('apply/'+test,dict(reason='research',level='export'),403)
 assert b('export/'+test+'/online')[:2]==b'PK'
change_guards(privateResults=True)
c('result/'+test+'/online',None,403)
c('apply/'+test,dict(reason='research',level='view'),403)
change_guards(requestsOff=True)
assert c('export/'+test+'/online')[:2]==b'PK'
c('apply/'+test,dict(reason='research',level='view'),403)
change_guards()
print('PASS privilege checks, restricted access, share settings, full and filtered exports, restore')
print('PASS all built-in translations, draft isolation, conflicts, duplicate labels, unified answers, export, withdrawal')
b('policy',{},403)
b('backup',{},403)
b('journal',{},403)
q=b('create',dict(title='test',questions=[dict(title='其他建议',kind='long',required=False)],publishSettings=dict(quota=1,deadline='')))['kind']
d=anon('form/'+q)
data=dict(token=secrets.token_hex(16),started=d['started'],signature=d['signature'],answers={'1':'test'})
anon('submit/'+q,data)
assert anon('submit/'+q,data)['received']
assert len(b('result/'+q+'/online')['rows'])==1
anon('form/'+q,None,423)
assert a('users')[0]['devices']==1
a('batch',dict(keys=[q],note='maintenance',pause=True))
a('transfer',dict(keys=[q],previous='owner',name='viewer',note='transfer'))
b('result/'+q+'/online',None,403)
assert c('result/'+q+'/online')['answers']==[{'1':'test'}]
a('admin/deadline',dict(kind=q,deadline='2020-01-01T00:00',paused=False,quota=0))
anon('form/'+q,None,410)
login='15000000000'
with closing(server.connect()) as db,db:
 db.execute('insert into login_names values(?,?,?)',('viewer',identity.login_hash(db,login),'150****0000'))
fresh=Client('viewer')
fresh('login',dict(name='viewer',password='temporary-pass-1',**fresh.challenge('login')),401)
fresh('login',dict(name=login,password='temporary-pass-1',**fresh.challenge('login')))
assert fresh('session')['user']=='viewer' and fresh('session')['loginHint']=='150****0000'
anon('register',dict(name=login,password='other-1234',**anon.challenge('register')),409)
b('rename',dict(name=login,password='temporary-pass-1'),409)
assert login not in json.dumps(anon('session?q='+q))
print('PASS separate sign-in ID, alias collision and masking')
a('policy',dict(register=False,always=True,notice='updates'))
anon('register',dict(name='new',password='password'),403)
assert a('backup',{})['check']=='ok'
assert len(a('health')['snapshots'])==1
anon('feedback',dict(topic='问卷举报',text='this is only an isolated test',kind=q))
a('cases',dict(id=a('cases')[0]['id'],note='ok'))
assert a('journal',dict(q='转交'))['count']==1
entry=a('journal',dict(q='转交'))['rows'][0]
filters=dict(actor=entry['actor'],event=entry['event'],day=entry['created'][:10])
assert a('journal',filters)['count']==1
assert entry['event'] in a('journal',dict(filters,export=True))['csv']
a('journal',dict(day='2026-03-11',endDay='2026-03-10'),400)
a('journal',dict(day='2026-02-30'),400)
b('journal',dict(export=True),403)
from backend.surveys import distribute
png=distribute.default_cover()
image='data:image/png;base64,'+base64.b64encode(png).decode()
survey=b('create',dict(title='审核',questions=[dict(kind='file',title='材料'),dict(kind='signature',title='确认',pageBreak=True)]))['kind']
old=anon('form/'+survey)
rules=dict(rev=0,users=['viewer'],maximum=1,code='legit-pass')
gate=dict(kind=survey,guardVersion=0,guards=dict.fromkeys(distribute.GUARD_KEYS,False),collection=rules)
b('guards',gate)
b('guards',gate,409)
c('guards',gate,403)
assert anon('form/'+survey,None,401)['loginRequired']
b('form/'+survey,None,403)
assert c('form/'+survey,None,401)['passcode']
c('unlock',dict(kind=survey,code='incorrect'),403)
c('unlock',dict(kind=survey,code=rules['code']))
data=dict(token=secrets.token_hex(16),started=old['started'],signature=old['signature'],answers={'1':dict(name='photo.png',data=image),'2':image})
anon('submit/'+survey,data,401)
assert c('form/'+survey)['form']['steps'][0]['questions'][1]['pageBreak']
bad=dict(data,answers={**data['answers'],'1':dict(name='photo.csv',data=image)})
c('submit/'+survey,bad,400)
c('submit/'+survey,data)
assert c('receipt/'+survey,dict(token=data['token']))['received']
assert c('submit/'+survey,data)['received']
c('submit/'+survey,bad,409)
c('form/'+survey,None,423)
c('submit/'+survey,dict(data,token=secrets.token_hex(16)),423)
assert b('result/'+survey+'/online')['answers']==[{'1':'附件：photo.png','2':'已签名'}]
for index in ('1','2'):
 url='attachment/'+survey+'/1/'+index
 anon(url,None,403)
 c(url,None,403)
 assert b(url)==a(url)==png
assert a('health')['stored']==2 and a('health')['suspects']
c('distribution/'+survey,dict(action='card',brand=dict(logo=image,accent='#951020',banner=True)),403)
assert b('distribution/'+survey,dict(action='card',brand=dict(logo=image,accent='#951020',banner=True)))['brand']['logo']==image
b('guards',dict(gate,collection=dict(rev=1,maximum=0,users=[],remove=True)))
assert anon('form/'+survey)['distribution']['brand']['banner']
print('PASS restricted submission, login and PIN, limits, duplicate receipts, attachments, brand and health')
a('user-state',dict(name='viewer',logoutOnly=True))
assert not c('session')['user']
print('PASS backup, quota, status, retries, transfer, review, journal and revocation')
# The same network address is shared by every test client. Never use it as identity.
identity.attempts.clear()
server.LIMITS.clear()
def make_mode(mode,source,cap=0):
 return b('create',dict(title='答卷修改',questions=[dict(kind='text',title='text'),dict(kind='file',title='file',required=False)],responseIdentity=source,responseMode=mode,publishSettings=dict(quota=cap,deadline='')))['kind']
def response(form,value):
 return dict(token=secrets.token_hex(16),started=form['started'],signature=form['signature'],revision=(form['previous'] or {}).get('revision',0),answers={'1':value})
guest=Client('guest')
other=Client('other')
same=Client('same')
once=make_mode('once','browser')
one=guest('form/'+once)
assert one['resumeScope'] and one['distribution']['responseIdentity']=='browser'
same.dq=guest.dq
assert same('form/'+once)['resumeScope']==one['resumeScope']
req=response(one,'mine')
other('submit/'+once,req,403)
guest('submit/'+once,req)
assert same('submit/'+once,req)['received']
same('submit/'+once,response(one,'again'),423)
same('form/'+once,None,423)
two=other('form/'+once)
assert two['resumeScope']!=one['resumeScope']
other('submit/'+once,response(two,'other'))
assert len(b('result/'+once+'/online')['rows'])==2
print('PASS device-limited forms, cookie checks, IP independence')
editable=make_mode('edit','browser',1)
before=guest('form/'+editable)
assert before['resumeScope']!=one['resumeScope']
item=response(before,'initial')
item['answers']['2']={'name':'before.png','data':image}
guest('submit/'+editable,item)
first=b('result/'+editable+'/online')
other('form/'+editable,None,423)
p=same('form/'+editable)
assert p['previous']['answers']=={'1':'initial'} and p['previous']['reenter']==['2']
req=response(p,'corrected')
assert same('submit/'+editable,req)['updated']
assert guest('submit/'+editable,req)['received']
assert guest('receipt/'+editable,dict(token=item['token']))['received']
guest('submit/'+editable,response(p,'stale'),409)
after=b('result/'+editable+'/online')
assert after['answers']==[{'1':'corrected'}] and after['details']==first['details']
assert after['mutations'][0]['revision']==2 and len(after['rows'])==1
assert after['rows'][0][:2]==first['rows'][0][:2]
b('attachment/'+editable+'/1/2',None,404)
new=guest('form/'+editable)
assert new['previous']['revision']==2
b('admin/deadline',dict(kind=editable,deadline='2000-01-01T00:00',quota=1))
guest('submit/'+editable,response(new,'late'),410)
guest('form/'+editable,None,410)
print('PASS quota, initial timestamps, binary privacy and removal, stale revision, idempotency and deadline')
identity.attempts.clear()
server.LIMITS.clear()
account_form=make_mode('edit','account')
assert guest('form/'+account_form,None,401)['loginRequired']
person=b('form/'+account_form)
b('submit/'+account_form,response(person,'private'))
# User-specific signature, current revision and access must all match.
second=Client('viewer')
second('login',dict(name=login,password='temporary-pass-1',**second.challenge('login')))
assert second('form/'+account_form)['previous'] is None
second('submit/'+account_form,response(person,'wrong account'),400)
original=b('form/'+account_form)
assert original['previous']['answers']=={'1':'private'}
b('admin/deadline',dict(kind=account_form,deadline='',quota=0,responseMode='once'))
b('submit/'+account_form,response(original,'blocked'),423)
b('admin/deadline',dict(kind=account_form,deadline='',quota=0,responseMode='repeat'))
b('submit/'+account_form,response(original,'old mode'),409)
assert b('form/'+account_form)['previous'] is None
assert len(b('result/'+account_form+'/online')['rows'])==1
print('PASS cross-account isolation and changing submission policies')
temp.cleanup()
