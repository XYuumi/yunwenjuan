"""Console operations. Full answers and IP addresses never enter the activity feed."""
import base64, json, os, re, secrets, sqlite3, time
from datetime import datetime,timezone,timedelta
from contextlib import closing
from pathlib import Path
from backend.surveys.models import check
TZ=timezone(timedelta(hours=8))
def journal(db, body, user, post):
    page=body.get('page',1)
    check(type(page)==int and 1<=page<=100000)
    filters=[body.get(k,'') for k in ('q','actor','event','day','endDay')]
    check(all(type(v) is str and len(v)<=120 for v in filters))
    query,actor,event,start,end=(v.strip() for v in filters)
    for day in (start,end):
        if day:
            try:
                check(datetime.strptime(day,'%Y-%m-%d').strftime('%Y-%m-%d')==day)
            except ValueError:
                check(False,'日期无效')
    check(not (start and end) or start<=end,'结束日期不能早于开始日期')
    sql=' FROM journal WHERE 1=1'
    args=[]
    if query:
        sql+=" AND instr(lower(actor||' '||event||' '||target||' '||detail),lower(?))>0"
        args.append(query)
    for field, value in [('actor=?',actor),('event=?',event),('created>=?',start)]:
        if value:
            sql+=' AND '+field
            args.append(value)
    if end or start:
        sql+=' AND created<=?'
        args.append((end or start)+' 23:59:59')
    count=db.execute('SELECT count(*)'+sql,args).fetchone()[0]
    if body.get('export'):
        import csv, io
        check(post and body['export'] is True)
        check(count<=5000,'最多导出 5000 条，请缩小范围')
        stream=io.StringIO()
        writer=csv.writer(stream)
        writer.writerow(['时间','操作人','操作类型','对象'])
        for row in db.execute('SELECT created,actor,event,target'+sql+' ORDER BY id DESC LIMIT 5000',args):
            writer.writerow(["'"+v if v and v.lstrip().startswith(('=','+','-','@')) else v for v in row])
        log(db,user,'导出操作日志',detail=str(count))
        return dict(csv=stream.getvalue(),count=count)
    rows=db.execute('SELECT *'+sql+' ORDER BY id DESC LIMIT 20 OFFSET ?',args+[(page-1)*20])
    events=db.execute('SELECT DISTINCT event FROM journal ORDER BY event')
    return dict(count=count, rows=[dict(r) for r in rows], events=[r[0] for r in events])


def date():
    return datetime.now(TZ).strftime('%Y-%m-%d %H:%M:%S')

def init(db):
    db.executescript("""
    CREATE TABLE IF NOT EXISTS journal(id INTEGER PRIMARY KEY,actor TEXT,event TEXT,target TEXT,detail TEXT,created TEXT);
    CREATE INDEX IF NOT EXISTS journal_event ON journal(event,id);
    CREATE INDEX IF NOT EXISTS journal_date ON journal(created);
    CREATE TABLE IF NOT EXISTS prefs(id INTEGER PRIMARY KEY,register_ok INTEGER,always_on INTEGER,notice TEXT);
    INSERT OR IGNORE INTO prefs VALUES(1,1,0,'');
    CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY,name TEXT,kind TEXT,title TEXT,created TEXT,seen INTEGER DEFAULT 0);
    CREATE INDEX IF NOT EXISTS inbox ON messages(name,seen);
    CREATE TABLE IF NOT EXISTS devices(key TEXT PRIMARY KEY,label TEXT,created TEXT);
    CREATE TRIGGER IF NOT EXISTS forget_device AFTER DELETE ON sessions BEGIN DELETE FROM devices WHERE key=old.key; END;
    CREATE TABLE IF NOT EXISTS decisions(id INTEGER PRIMARY KEY,until TEXT,note TEXT);
    CREATE TABLE IF NOT EXISTS feedback(id INTEGER PRIMARY KEY,name TEXT,kind TEXT,topic TEXT,summary TEXT,created TEXT,reply TEXT DEFAULT '');
    CREATE TABLE IF NOT EXISTS branding(id INTEGER PRIMARY KEY,logo BLOB);
    CREATE TRIGGER IF NOT EXISTS move_inbox AFTER UPDATE OF name ON users BEGIN
        UPDATE messages SET name=new.name WHERE name=old.name;
        UPDATE feedback SET name=new.name WHERE name=old.name;
    END;
    """)

def log(db,actor,event,target='',detail=''):
    db.execute('INSERT INTO journal(actor,event,target,detail,created) VALUES (?,?,?,?,?)',(actor,event,target,detail,date()))

def notify(db,name,title,kind=''):
    if name: db.execute('INSERT INTO messages(name,kind,title,created) VALUES (?,?,?,?)',(name,kind,title,date()))

def owner(db,k):
    row=db.execute('SELECT owner FROM published WHERE kind=?',(k,)).fetchone()
    return row[0] if row else 'admin'

def policy(db):
    r,a,n=db.execute('SELECT register_ok,always_on,notice FROM prefs').fetchone()
    from backend.platform import identity
    return dict(register=bool(r),always=bool(a),notice=n,mail=identity.mail_ready(),
                branded=bool(db.execute('SELECT 1 FROM branding').fetchone()))

def session(db,user,admin):
    info=policy(db)
    if user:
        info['unread']=db.execute('SELECT count(*) FROM messages WHERE name=? AND seen=0',(user,)).fetchone()[0]
    if admin:
        info['openCases']=db.execute("SELECT count(*) FROM feedback WHERE reply=''").fetchone()[0]
        info['users']=db.execute("SELECT count(*)-1 FROM users").fetchone()[0]
        info['recent']=[dict(r) for r in db.execute('SELECT * FROM journal ORDER BY id DESC LIMIT 5')]
    return info

def expiry(db):
    db.execute("""UPDATE requests SET state='expired' WHERE state='approved' AND id IN
               (SELECT id FROM decisions WHERE until<>'' AND until<=?)""",(date()[:16].replace(' ','T'),))

def decision(db,row,state,body,user):
    until=body.get('until','') if state=='approved' else ''
    if until:
        check(datetime.strptime(until,'%Y-%m-%dT%H:%M').strftime('%Y-%m-%dT%H:%M')==until and until>date()[:16].replace(' ','T'),'授权到期时间须晚于当前时间')
    note=body.get('note','').strip()
    check(len(note)<=150)
    db.execute('INSERT OR REPLACE INTO decisions VALUES (?,?,?)',(row['id'],until,note))
    label=dict(approved='已通过',rejected='已拒绝',revoked='已撤销')[state]
    log(db,user,'权限'+label,row['kind'],row['name'])
    notify(db,row['name'],'问卷权限'+label+('，有效至 '+until.replace('T',' ') if until else '')+(' · '+note if note else ''),row['kind'])

def handle(h,db,path,b,user,admin,post,key,root,owns):
    from backend.surveys import distribute
    from backend.platform import identity
    if path=='/api/logo' and not post:
        row=db.execute('SELECT logo FROM branding').fetchone()
        h.reply(row[0] if row else (root/'public'/'assets'/'logo.svg').read_bytes(),mime='image/png' if row else 'image/svg+xml')
        return True
    if path=='/api/feedback' and post:
        h.rate('feedback',4)
        text=b.get('text','').strip()
        kind=b.get('kind','')
        topic=b.get('topic')
        check(5<=len(text)<=500 and topic in ['问卷举报','使用问题','产品建议'],'请填写 5 至 500 字的说明')
        check(not kind or db.execute('SELECT 1 FROM forms WHERE kind=?',(kind,)).fetchone())
        db.execute('INSERT INTO feedback(name,kind,topic,summary,created) VALUES(?,?,?,?,?)',(user,kind,topic,text,date()))
        notify(db,'admin','收到新的'+topic,kind)
        db.commit()
        h.reply({})
        return True
    if path not in ['/api/'+p for p in ('inbox','devices','inspect','policy','branding','journal','cases','health','backup','batch','transfer')]:return False
    check(user,'请先登录',401)
    action=path[5:]
    result={}
    if action=='inbox':
        if post:
            db.execute('UPDATE messages SET seen=1 WHERE name=? AND (?=0 OR id=?)',(user,b.get('id',0),b.get('id',0)))
        result=[dict(r) for r in db.execute('SELECT * FROM messages WHERE name=? ORDER BY id DESC LIMIT 200',(user,))]
    elif action=='devices':
        if post:
            db.execute('BEGIN IMMEDIATE')
            check(db.execute('SELECT 1 FROM sessions WHERE key=? AND name=? AND expires>?',(key,user,time.time())).fetchone(),'请先登录',401)
        rows=db.execute("""SELECT label,created,expires,key FROM sessions LEFT JOIN devices USING(key)
                        WHERE name=? AND expires>? ORDER BY expires DESC""",(user,time.time())).fetchall()
        if post:
            if 'device' in b:
                target=next((r['key'] for r in rows if r['key']!=key and identity.digest(r['key'])==b['device']),None)
                check(target,'此设备已退出登录',409)
                db.execute('DELETE FROM sessions WHERE key=? AND name=?',(target,user))
                log(db,user,'退出指定设备')
                rows=[r for r in rows if r['key']!=target]
            else:
                check(not b,'操作无效')
                db.execute('DELETE FROM sessions WHERE name=? AND key<>?',(user,key))
                log(db,user,'退出其他设备')
                rows=[r for r in rows if r['key']==key]
        row=db.execute('SELECT address FROM emails WHERE name=?',(user,)).fetchone()
        result=dict(devices=[dict(id=identity.digest(r['key']),label=r['label'],created=r['created'],
                                  expires=r['expires'],current=r['key']==key) for r in rows],
                    mfa=bool(db.execute('SELECT 1 FROM factors WHERE name=?',(user,)).fetchone()),email=row[0] if row else '')
    elif action=='inspect':
        check(post and owns(db,user,b.get('kind')),'无权查看敏感字段',403)
        log(db,user,'查看答卷详情',b.get('kind'))
    else:
        check(admin,'需要管理员权限',403)
        if action=='policy':
            if post:
                notice=b.get('notice','').strip()
                check(len(notice)<=160 and all(type(b.get(k))==bool for k in ['register','always']))
                db.execute('UPDATE prefs SET register_ok=?,always_on=?,notice=?',(b['register'],b['always'],notice))
                log(db,user,'更新注册策略和公告')
            result=policy(db)
        elif action=='branding' and post:
            data=b.get('png','')
            if data:
                logo=base64.b64decode(data,validate=True)
                check(logo.startswith(b'\x89PNG\r\n\x1a\n') and len(logo)<160000,'请使用较小的 PNG 图标')
                db.execute('INSERT OR REPLACE INTO branding VALUES(1,?)',(logo,))
            else: db.execute('DELETE FROM branding')
            log(db,user,'更新站点图标')
        elif action=='journal':
            result=journal(db,b,user,post)
        elif action=='cases':
            if post:
                note=b.get('note','').strip()
                check(1<=len(note)<=300,'请填写处理结果')
                row=db.execute('SELECT * FROM feedback WHERE id=?',(b.get('id'),)).fetchone()
                check(row and db.execute("UPDATE feedback SET reply=? WHERE id=? AND reply=''",(note,row['id'])).rowcount,'已处理或不存在',409)
                notify(db,row['name'],'反馈回复 · '+note,row['kind'])
                log(db,user,'处理反馈',row['kind'],'#'+str(row['id']))
            result=[dict(r) for r in db.execute("SELECT * FROM feedback ORDER BY reply='' DESC,id DESC LIMIT 500")]
        elif action in ('health','backup'):
            base=Path(db.execute('PRAGMA database_list').fetchone()[2]).parent
            target=base/'snapshots'
            if action=='backup':
                check(post)
                h.rate('backup',2)
                target.mkdir(mode=0o700,exist_ok=True)
                check(len(list(target.glob('*.db')))<20,'已有 20 份快照，请先在服务器归档旧快照')
                dest=target/(datetime.now(TZ).strftime('%Y%m%d-%H%M%S-')+secrets.token_hex(3)+'.db')
                with closing(sqlite3.connect(dest)) as copy:
                    db.backup(copy)
                    check(copy.execute('PRAGMA quick_check').fetchone()[0]=='ok','快照校验失败')
                log(db,user,'数据库快照校验通过',dest.name)
            files=sorted(target.glob('*.db'),reverse=True)
            suspects=[dict(r) for r in db.execute("""SELECT kind, substr(created,1,10) AS day,count(*) AS n,
                    sum(CASE WHEN duration<10 THEN 1 ELSE 0 END) AS fast,
                    count(ip)-count(distinct nullif(ip,'')) AS repeated
                    FROM answers JOIN details USING(token)
                    WHERE created>=? GROUP BY kind,day HAVING fast>0 OR repeated>0 ORDER BY day DESC LIMIT 30""",
                    ((datetime.now(TZ)-timedelta(days=7)).isoformat(timespec='seconds'),))]
            volume=db.execute('SELECT count(*),coalesce(sum(length(content)),0) FROM binaries').fetchone()
            result=dict(suspects=suspects,stored=volume[0],storage=volume[1],check=db.execute('PRAGMA quick_check').fetchone()[0],size=db.execute('PRAGMA page_count').fetchone()[0]*db.execute('PRAGMA page_size').fetchone()[0],
                wx=distribute.wx_enabled(),mail=identity.mail_ready(),secure=os.getenv('SURVEY_SECURE_COOKIE')=='1',
                snapshots=[dict(name=p.name,size=p.stat().st_size,created=datetime.fromtimestamp(p.stat().st_mtime,TZ).strftime('%Y-%m-%d %H:%M:%S')) for p in files],
                cert=(base/'certificate-expiry.txt').read_text().strip()[:10] if (base/'certificate-expiry.txt').exists() else '',
                errors=[dict(r) for r in db.execute("SELECT substr(created,1,10) AS day,count(*) AS n FROM journal WHERE event='服务异常' GROUP BY day ORDER BY day DESC LIMIT 7")])
        elif action in ('batch','transfer') and post:
            db.execute('BEGIN IMMEDIATE')
            keys=b.get('keys')
            note=b.get('note','').strip()
            check(type(keys)==list and 1<=len(keys)<=100 and 1<=len(note)<=120,'请确认问卷及操作原因')
            for k in set(keys):
                check(db.execute('SELECT 1 FROM forms WHERE kind=?',(k,)).fetchone(),'问卷不存在')
                old=owner(db,k)
                if action=='batch':
                    check(type(b.get('pause'))==bool)
                    db.execute('INSERT OR IGNORE INTO controls(kind) VALUES(?)',(k,))
                    db.execute('UPDATE controls SET paused=? WHERE kind=?',(b['pause'],k))
                    title='暂停收集' if b['pause'] else '恢复收集'
                else:
                    from backend.platform import identity
                    name=identity.resolve_login(db,b.get('name')) or b.get('name')
                    check(isinstance(name,str) and len(keys)==1 and name not in [old,'admin'] and db.execute('SELECT 1 FROM users WHERE name=? AND name NOT IN (SELECT name FROM disabled)',(name,)).fetchone(),'请输入其他正常的普通用户账号')
                    check(b.get('previous')==old,'问卷归属已变化，请刷新',409)
                    from backend.surveys import studio
                    check(not studio.trashed(db,k),'请先恢复回收站中的问卷')
                    db.execute('UPDATE published SET owner=? WHERE kind=?',(name,k))
                    db.execute("UPDATE requests SET state='revoked' WHERE kind=? AND state IN ('approved','pending')",(k,))
                    title='问卷转交 · '+old+' → '+name
                    notify(db,name,'收到转交问卷 · '+note,k)
                notify(db,old,title+' · '+note,k)
                log(db,user,title,k,note)
        else: check(False,'不支持的操作',405)
    db.commit()
    h.reply(result)
    return True
