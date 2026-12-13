from backend.platform.assets import PATHS as ASSETS, TYPES as PUBLIC_TYPES
from backend.reporting import stats
import sys
import gzip
from functools import lru_cache
from backend.platform import experience
from backend.surveys import locales, collection, bank, responses
from backend.platform import identity, operations
from backend.surveys import studio, distribute
from backend.reporting import insights
from backend.reporting import history_import
from backend.platform import site_config
from backend.collaboration import teams, revisions
from backend.reporting import briefs, reminders, subscriptions
from backend.platform import metrics
from backend.surveys import organize
from backend.collaboration import library
from pathlib import Path
import hashlib, hmac, ipaddress, json, os, re, secrets, sqlite3, threading, time
from collections import defaultdict, Counter
from backend.surveys.models import canonical, check, Problem, custom_schema, validate_custom, original_answers, custom_row
from contextlib import closing
from datetime import datetime, timezone, timedelta
from http.cookies import SimpleCookie
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit, quote
from backend.surveys.survey import ROOT, PUBLIC, META, SCHEMA, validate, format_row
from backend.reporting.workbook import source, online_export, custom_export

DATA=Path(os.getenv('DQ_DATA') or ROOT/'private').resolve()
DB=DATA/'survey.db'
def source_file(size):
    matches=[p for p in DATA.glob(f'* {size}份.xlsx') if p.is_file() and not p.name.startswith('~$')]
    if not matches:
        return None
    if len(matches)!=1:
        raise RuntimeError(f'请在 private/ 放置唯一一份以“ {size}份.xlsx”结尾的授权工作簿。详见 README.md。')
    return matches[0]

FILES={k:source_file(v[2]) for k,v in META.items()}
ORIGINAL={k:source(p) for k,p in FILES.items() if p}
HISTORY={k:history_import.index_records(k,source_data) for k,source_data in ORIGINAL.items()}
for k,(_,rows) in ORIGINAL.items():
    assert len(rows)==META[k][2]
TZ=timezone(timedelta(hours=8))
PAGES=['/','/tourist','/operator','/results','/admin','/about','/mine','/create','/templates','/privacy','/features']
LIMITS=defaultdict(list)
lock=threading.Lock()

def now():
    return datetime.now(TZ)

def digest(s):
    return hashlib.sha256(s.encode()).hexdigest()

def password(pwd,salt):
    return hashlib.pbkdf2_hmac('sha256',pwd.encode(),salt.encode(),500000).hex()

def connect():
    db=sqlite3.connect(DB,timeout=10)
    db.row_factory=sqlite3.Row
    return db

def setup():
    DB.parent.mkdir(parents=True,exist_ok=True,mode=0o700)
    with closing(connect()) as db, db:
        db.executescript("""
        CREATE TABLE IF NOT EXISTS users (name TEXT PRIMARY KEY,salt TEXT,hash TEXT);
        CREATE TABLE IF NOT EXISTS sessions (key TEXT PRIMARY KEY,name TEXT,expires INT);
        CREATE TABLE IF NOT EXISTS requests (id INTEGER PRIMARY KEY,name TEXT,kind TEXT,level TEXT,reason TEXT,created TEXT,state TEXT);
        CREATE TABLE IF NOT EXISTS forms (kind TEXT PRIMARY KEY,deadline TEXT);
        CREATE TABLE IF NOT EXISTS published (kind TEXT PRIMARY KEY,owner TEXT,schema TEXT);
        CREATE TABLE IF NOT EXISTS details (token TEXT PRIMARY KEY,ip TEXT,started TEXT,duration INT);
        CREATE TABLE IF NOT EXISTS historical_details (
            kind TEXT NOT NULL, code TEXT NOT NULL, day TEXT NOT NULL,
            ip TEXT NOT NULL, started TEXT NOT NULL, submitted TEXT NOT NULL,
            PRIMARY KEY(kind,code,day));
        CREATE TABLE IF NOT EXISTS site_settings (id INTEGER PRIMARY KEY CHECK(id=1),content TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS config (secret TEXT);
        CREATE TABLE IF NOT EXISTS answers (id INTEGER PRIMARY KEY,kind TEXT,token TEXT UNIQUE,created TEXT,content TEXT);
        CREATE TABLE IF NOT EXISTS controls (kind TEXT PRIMARY KEY,paused INT DEFAULT 0,quota INT DEFAULT 0,created TEXT DEFAULT '');
        CREATE TABLE IF NOT EXISTS disabled (name TEXT PRIMARY KEY);
        CREATE INDEX IF NOT EXISTS answer_kind ON answers(kind);
        CREATE INDEX IF NOT EXISTS user_requests ON requests(kind,name,state);
        """)
        for kind in META:
            if kind in ORIGINAL:
                db.execute("INSERT OR IGNORE INTO forms VALUES (?,'')",(kind,))
            elif db.execute("SELECT 1 FROM forms WHERE kind=?",(kind,)).fetchone():
                raise RuntimeError(f'既有数据库缺少 {kind} 的配套工作簿，已停止启动，请核对数据目录。')
        for module in (identity,operations,studio,distribute,insights,experience,locales,collection,bank,responses,stats,history_import,teams,revisions,briefs,library,reminders,subscriptions,metrics,organize):
            module.init(db)
        if not db.execute('SELECT 1 FROM config').fetchone():
            db.execute('INSERT INTO config VALUES (?)',(secrets.token_hex(32),))
        if not db.execute("SELECT 1 FROM users WHERE name='admin'").fetchone():
            pwd=secrets.token_urlsafe(16)
            salt=secrets.token_hex(16)
            db.execute("INSERT INTO users VALUES ('admin',?,?)",(salt,password(pwd,salt)))
            (DB.parent/'管理员登录.txt').write_text(f'管理账号  admin\n管理密码  {pwd}\n\n请妥善保管，勿分享此文件或整个网站目录。',encoding='utf-8-sig')

def require_open(db,kind,allow_full=False):
    rec=db.execute('SELECT deadline,paused,quota FROM forms LEFT JOIN controls USING(kind) WHERE kind=?',(kind,)).fetchone()
    check(rec,'问卷不存在',404)
    end,paused,quota=rec
    check(not end or end>now().strftime('%Y-%m-%dT%H:%M'),'问卷已过期，当前无法访问或提交。',410)
    check(not paused,'问卷已暂停收集',423)
    check(allow_full or not quota or db.execute('SELECT count(*) FROM answers WHERE kind=?',(kind,)).fetchone()[0]<quota,'已达到答卷收集上限',423)
    check(not studio.trashed(db,kind),"该问卷已停止收集",410)
    distribute.check_open(db,kind)
    return end

def owns(db,user,kind):
    return user=='admin' or bool(user and db.execute('SELECT 1 FROM published WHERE kind=? AND owner=?',(kind,user)).fetchone())

def rights(db,user,kind):
    if owns(db,user,kind):
        return 'export'
    gate=distribute.guards(db,kind)
    if gate['privateResults']:return ''
    levels=[r[0] for r in db.execute("SELECT level FROM requests WHERE name=? AND kind=? AND state='approved'",(user,kind))]
    return 'export' if 'export' in levels and not (gate['exportOff'] or gate['noCopy']) else 'view' if levels else ''

def online_row(kind,serial,day,answers,migrated):
    # These batches were transferred into empty streams, preserving original positions.
    if serial<=migrated:
        return ORIGINAL[kind][1][serial-1]
    row=format_row(kind,serial-migrated,day,answers)
    row[0]=serial
    return row


def stamp(db, kind, started):
    secret=db.execute('SELECT secret FROM config').fetchone()[0]
    return hmac.new(secret.encode(),(kind+started).encode(),'sha256').hexdigest()

@lru_cache(maxsize=256)
def static_bytes(name, mtime, size, compressed):
    data = ASSETS[name].read_bytes()
    return gzip.compress(data, compresslevel=5, mtime=0) if compressed else data


def accepts_gzip(header):
    for token in header.lower().split(','):
        encoding, _, weight = token.strip().partition(';')
        if encoding.strip() == 'gzip':
            if not weight:
                return True
            key, _, value = weight.strip().partition('=')
            try:
                return key.strip() == 'q' and 0 < float(value) <= 1
            except ValueError:
                return False
    return False


class Handler(BaseHTTPRequestHandler):
    def setup(self):
        super().setup()
        self.connection.settimeout(15)

    def log_message(self,*args):
        pass

    def client_ip(self):
        peer=self.client_address[0]
        if peer==os.environ.get('SURVEY_TRUSTED_PROXY') and self.headers.get('X-Real-IP'):
            return str(ipaddress.ip_address(self.headers['X-Real-IP']))
        return peer

    def reply(self, data, status=200, mime='application/json', filename=None):
        if mime=='application/json':
            data=json.dumps(data,ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header('Content-Type',mime+('' if filename else '; charset=utf-8'))
        self.send_header('Content-Length',str(len(data)))
        if mime in PUBLIC_TYPES.values() and status==200 and getattr(self,'static_response',None):
            cache, compressed = self.static_response
            self.send_header('Cache-Control',cache)
            self.send_header('Vary','Accept-Encoding')
            if compressed:
                self.send_header('Content-Encoding','gzip')
        else:
            self.send_header('Cache-Control','no-store')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Referrer-Policy','same-origin')
        self.send_header('Content-Security-Policy',"default-src 'self'; img-src 'self' data: blob:; script-src 'self' https://res.wx.qq.com; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'")
        if filename:
            self.send_header('Content-Disposition',"attachment; filename*=UTF-8''"+quote(filename))
        if getattr(self,'cookie',None):
            self.send_header('Set-Cookie',self.cookie+('; Secure' if os.environ.get('SURVEY_SECURE_COOKIE')=='1' else ''))
        self.end_headers()
        self.wfile.write(data)

    def rate(self,group,limit):
        key=(group,self.client_ip())
        with lock:
            t=time.monotonic()
            LIMITS[key]=[v for v in LIMITS[key] if v>t-60]
            check(len(LIMITS[key])<limit,'请求过于频繁，请稍后再试',429)
            LIMITS[key].append(t)

    def dispatch(self):
        self.static_response=None
        path=urlsplit(self.path).path
        post=self.command=='POST'
        body={}
        if post:
            check(self.headers.get('Content-Type','').split(';')[0]=='application/json' and self.headers.get('X-Survey')=='1','请求来源不正确',403)
            size=int(self.headers.get('Content-Length','0'))
            large=re.match(r'^/api/(?:platform/)?(?:create$|submit/|studio/save$|question-bank$|receipt/|distribution/)',path)
            check(0<size<=(8388608 if large else 350000),'提交内容超出大小限制，请压缩图片或附件',413)
            if large and size>350000:self.rate('media',40)
            body=json.loads(self.rfile.read(size))
            check(type(body)==dict)
        elif path in PAGES or re.fullmatch('/q[a-f0-9]{16}',path):
            with closing(connect()) as db:
                page=site_config.html((PUBLIC/'index.html').read_text(encoding='utf-8'),site_config.read(db))
                page=distribute.metadata(db,path,page,site_config.read(db))
                return self.reply(page,mime='text/html')
        elif path[1:] in PUBLIC_TYPES:
            name=path[1:]
            info=ASSETS[name].stat()
            compressed=info.st_size>=1024 and accepts_gzip(self.headers.get('Accept-Encoding',''))
            versioned=urlsplit(self.path).query=='v='+experience.VERSION
            self.static_response=('public, max-age=31536000, immutable' if versioned else 'no-cache',compressed)
            return self.reply(static_bytes(name,info.st_mtime_ns,info.st_size,compressed),mime=PUBLIC_TYPES[name])
        platform=path.startswith('/api/platform/')
        if platform:
            path=path.replace('/api/platform/','/api/',1)
        cookie='dq_admin' if platform else 'dq'
        cookies=SimpleCookie()
        cookies.load(self.headers.get('Cookie',''))
        key=digest(cookies[cookie].value if cookie in cookies else '')
        with closing(connect()) as db, db:
            found=db.execute('SELECT name FROM sessions WHERE key=? AND expires>?',(key,time.time())).fetchone()
            user=found[0] if found else ''
            if user and (user=='admin')!=platform:
                user=''
            admin=user=='admin'
            if post and path=='/api/captcha': return identity.issue(self,body,platform)
            if not post and path.startswith('/api/audio/'): return identity.audio(self,path.split('/')[-1])
            if platform and not admin and path not in ('/api/session','/api/login'):
                raise Problem(401,'请从管理入口登录')
            if post and path in ('/api/factor','/api/reset','/api/mail'):
                return identity.manage(self,db,path,user,body,key,password)
            if user and db.execute("SELECT 1 FROM decisions d JOIN requests r USING(id) WHERE r.state='approved' AND d.until<>'' AND d.until<=? LIMIT 1",(now().strftime('%Y-%m-%dT%H:%M'),)).fetchone():
                operations.expiry(db)
                db.commit()
            for module in (organize,subscriptions,metrics):
                if module.handle(self,db,path,body,user,admin,post): return
            if library.handle(self,db,path,body,user,admin,post): return
            if reminders.handle(self,db,path,body,user,admin,post): return
            if briefs.handle(self,db,path,body,user,admin,post): return
            if teams.handle(self,db,path,body,user,admin,post): return
            if stats.handle(self,db,path,body,user,admin,post): return
            if experience.handle(self,db,path,body,user,admin,post): return
            if operations.handle(self,db,path,body,user,admin,post,key,ROOT,owns): return
            m=re.fullmatch('/api/attachment/(q[a-f0-9]{16})/([1-9][0-9]{0,8})/([1-9][0-9]?)',path)
            if m and not post:
                check(user and owns(db,user,m[1]),'仅发布者或管理员可下载附件',403)
                return collection.download(self,db,m[1],user,m[2],m[3])
            if path=='/api/unlock' and post:
                kind=body.get('kind')
                check(type(kind)==str)
                require_open(db,kind, responses.mode(db,kind)=='edit')
                return collection.unlock(self,db,kind,user,body,password)
            for module in (revisions,studio,distribute,insights,bank):
                if module.handle(self,db,path,body,user,admin,post): return
            if path=='/api/site' and post:
                check(admin,'仅平台管理员可用',403)
                operations.log(db,user,'修改网站设置')
                return self.reply(site_config.save(db,body))
            if path=='/api/history' and post:
                check(platform and admin,'仅平台管理员可补录历史信息',403)
                kind=body.get('kind')
                check(type(kind)==str and kind in HISTORY,'仅支持两份历史问卷')
                plan=history_import.plan(db,kind,HISTORY[kind],body)
                if 'count' in plan: operations.log(db,user,'导入历史信息',kind,str(plan['count'])+' 条')
                return self.reply(plan)
            if path.startswith('/api/history-template/') and not post:
                check(platform and admin,'仅平台管理员可下载补录模板',403)
                kind=path.split('/')[-1]
                check(kind in HISTORY,'问卷不存在',404)
                name,content=history_import.template(kind,HISTORY[kind])
                operations.log(db,user,'下载历史模板',kind)
                return self.reply(content,mime='text/csv',filename=name)
            if path=='/api/user-lookup' and post:
                check(platform and admin,'仅平台管理员可用',403)
                self.rate('user-lookup',60)
                account=body.get('account')
                check(isinstance(account,str) and re.fullmatch('[0-9]{11}',account),'请输入完整手机号')
                return self.reply(dict(name=identity.resolve_login(db,account)))
            if path=='/api/users' and not post:
                check(admin,'仅平台管理员可用',403)
                secret=db.execute('SELECT secret FROM config').fetchone()[0]
                db.create_function('reset_tag',2,lambda name,salt:identity.reset_tag(secret,name,salt))
                return self.reply([dict(r) for r in db.execute("""
                    SELECT u.name,reset_tag(u.name,u.salt) AS resetTag,
                    (SELECT MIN(created) FROM journal WHERE actor=u.name AND event='注册') AS registered,
                    (SELECT masked FROM login_names WHERE name=u.name) AS loginHint, (SELECT MAX(created) FROM journal WHERE actor=u.name AND event IN ('登录','注册')) AS lastLogin,
                    (SELECT count(*) FROM sessions s WHERE s.name=u.name AND s.expires>strftime('%s','now')) AS devices,d.name IS NOT NULL AS disabled, count(p.kind) AS forms,
                    (SELECT count(*) FROM answers JOIN published USING(kind) WHERE owner=u.name)
                    + sum(CASE p.kind WHEN 'tourist' THEN ? WHEN 'operator' THEN ? ELSE 0 END) AS responses
                    FROM users u LEFT JOIN disabled d USING(name) LEFT JOIN published p ON p.owner=u.name
                    WHERE u.name!='admin' GROUP BY u.name ORDER BY u.rowid DESC""",(len(HISTORY.get('tourist',{}))-history_import.online_count(db,'tourist'),len(HISTORY.get('operator',{}))-history_import.online_count(db,'operator')))])
            if path=='/api/user-password' and post:
                check(platform and admin,'仅平台管理员可用',403)
                return identity.admin_reset(self,db,body,key,password)
            if path=='/api/user-state' and post:
                check(admin,'仅平台管理员可用',403)
                name=body.get('name')
                check(type(name)==str and name!='admin' and db.execute('SELECT 1 FROM users WHERE name=?',(name,)).fetchone())
                if body.get('logoutOnly') is True:
                    db.execute('DELETE FROM sessions WHERE name=?',(name,))
                    operations.log(db,user,'结束用户会话',name)
                    db.commit()
                    return self.reply({})
                check(type(body.get('disabled'))==bool)
                operations.log(db,user,'停用账号' if body.get('disabled') else '恢复账号',name,str(body.get('note',''))[:120])
                if body.get('disabled'):
                    db.execute('INSERT OR IGNORE INTO disabled VALUES (?)',(name,))
                    db.execute('DELETE FROM sessions WHERE name=?',(name,))
                else:
                    db.execute('DELETE FROM disabled WHERE name=?',(name,))
                db.commit()
                return self.reply({})
            if path=='/api/rename' and post:
                check(user and not admin,'仅普通用户可修改自己的用户名',403)
                self.rate('password',10)
                new,pwd=body.get('name'),body.get('password')
                check(isinstance(new,str) and re.fullmatch(r'[\w.-]{2,32}',new) and new.lower()!='admin',
                      '用户名需要 2–32 位中文、字母、数字或 . - _，不能使用管理员名称')
                check(new!=user and isinstance(pwd,str) and 8<=len(pwd)<=128,'请输入新用户名和当前密码')
                db.execute('BEGIN IMMEDIATE')
                row=db.execute('SELECT salt,hash FROM users WHERE name=?',(user,)).fetchone()
                check(row and hmac.compare_digest(password(pwd,row[0]),row[1]),'当前密码不正确')
                check(not identity.login_taken(db,new),'用户名已被使用',409)
                db.execute('UPDATE users SET name=? WHERE name=?',(new,user))
                db.execute('UPDATE report_filters SET username=? WHERE username=?',(new,user))
                operations.log(db,user,'修改用户名',new)
                db.execute('UPDATE published SET owner=? WHERE owner=?',(new,user))
                db.execute('UPDATE requests SET name=? WHERE name=?',(new,user))
                db.execute('UPDATE disabled SET name=? WHERE name=?',(new,user))
                db.execute('DELETE FROM sessions WHERE name=? AND key<>?',(user,key))
                db.execute('UPDATE sessions SET name=? WHERE key=?',(new,key))
                db.commit()
                return self.reply(dict(name=new))
            if path=='/api/password' and post:
                check(user,'请先登录',401)
                self.rate('password',10)
                old,new=body.get('old'),body.get('password')
                check(isinstance(old,str) and isinstance(new,str) and 8<=len(new)<=128 and old!=new,'新密码须为 8 至 128 位，且与原密码不同')
                db.execute('BEGIN IMMEDIATE')
                check(db.execute('SELECT 1 FROM sessions WHERE key=? AND name=? AND expires>?',(key,user,time.time())).fetchone(),'请先登录',401)
                row=db.execute('SELECT salt,hash FROM users WHERE name=?',(user,)).fetchone()
                check(hmac.compare_digest(password(old,row[0]),row[1]),'原密码不正确')
                salt=secrets.token_hex(16)
                operations.log(db,user,'修改密码')
                db.execute('UPDATE users SET salt=?,hash=? WHERE name=?',(salt,password(new,salt),user))
                db.execute('DELETE FROM sessions WHERE name=? AND key<>?',(user,key))
                db.commit()
                return self.reply({})
            if path=='/api/locales' and post:
                return locales.handle(self,db,body,user,owns)
            if path=='/api/definition' and post:
                kind=body.get('kind')
                check(user and type(kind)==str and owns(db,user,kind),'需要问卷管理权限',403)
                row=db.execute('SELECT schema FROM published WHERE kind=?',(kind,)).fetchone()
                check(row or kind in META,'问卷不存在',404)
                return self.reply(SCHEMA[kind] if kind in META else json.loads(row[0]))
            if path=='/api/create' and post:
                check(user,'请先登录',401)
                check(not admin,'请在用户工作台创建问卷',403)
                self.rate('create',20)
                schema=custom_schema(body)
                if body.get('edit'):
                    kind=body['edit']
                    db.execute('BEGIN IMMEDIATE')
                    can_schedule=revisions.before_publish(db,user,kind,body)
                    check(not db.execute('SELECT 1 FROM answers WHERE kind=?',(kind,)).fetchone(),'已产生答卷，请复制为新问卷后编辑',409)
                    db.execute('UPDATE published SET schema=? WHERE kind=?',(json.dumps(schema,ensure_ascii=False),kind))
                    studio.on_publish(db,user,kind,body,schema)
                    if can_schedule:
                        distribute.set_schedule(db,kind,body,db.execute('SELECT deadline FROM forms WHERE kind=?',(kind,)).fetchone()[0])
                    operations.log(db,user,'修改问卷' if body.get('edit') else '发布问卷',kind)
                    db.commit()
                    return self.reply(dict(kind=kind))
                kind='q'+secrets.token_hex(8)
                db.execute('INSERT INTO published VALUES (?,?,?)',(kind,user,json.dumps(schema,ensure_ascii=False)))
                db.execute('INSERT INTO forms VALUES (?,?)',(kind,''))
                db.execute('INSERT INTO controls(kind,created) VALUES (?,?)',(kind,now().isoformat(timespec='seconds')))
                studio.on_publish(db,user,kind,body,schema)
                distribute.set_schedule(db,kind,body,db.execute('SELECT deadline FROM forms WHERE kind=?',(kind,)).fetchone()[0])
                operations.log(db,user,'修改问卷' if body.get('edit') else '发布问卷',kind)
                db.commit()
                return self.reply(dict(kind=kind))
            if path=='/api/session' and not post:
                forms={}
                wanted=self.path.partition('?q=')[2]
                for k,end,owner,schema,paused,quota,created in db.execute('SELECT kind,deadline,owner,schema,paused,quota,created FROM forms f LEFT JOIN published USING(kind) LEFT JOIN controls USING(kind) ORDER BY f.rowid DESC'):
                    if not admin and owner!=user and k!=wanted and not db.execute('SELECT 1 FROM requests WHERE kind=? AND name=?',(k,user)).fetchone():
                        continue
                    state=db.execute('SELECT state,level FROM requests WHERE kind=? AND name=? ORDER BY id DESC LIMIT 1',(k,user)).fetchone()
                    definition=json.loads(schema) if schema else SCHEMA[k]
                    title=definition['title'] if schema else ('迪庆州游客调查问卷' if k=='tourist' else '迪庆州住宿经营者调查问卷')
                    access=rights(db,user,k)
                    num=db.execute('SELECT count(*) FROM answers WHERE kind=?',(k,)).fetchone()[0]
                    f=forms[k]=dict(title=title,owner=owns(db,user,k),deadline=end,access=access,request=dict(state) if state else None,
                                    paused=bool(paused),full=bool(quota and num>=quota))
                    f.update(distribute.guards(db,k))
                    timing=distribute.schedule(db,k)
                    f.update(timing if f['owner'] else dict(opensAt=timing['opensAt'],allowResume=timing['allowResume'],responseMode=timing['responseMode']))
                    f['trashed']=studio.trashed(db,k)
                    f['paused']=f['paused'] or bool(f['trashed'])
                    if f['owner']: f['collection']=collection.describe(db,k)
                    if access:
                        migrated=history_import.online_count(db,k) if k in META else 0
                        f.update(author=owner or 'admin',online=num,migrated=migrated,original=META[k][2]-migrated if k in META else 0,
                                 total=definition['total'],created=created or '',quota=quota or 0)

                return self.reply(dict(user=user,loginHint=identity.login_hint(db,user),teamUnread=teams.unread(db,user),forms=forms,preferences=experience.prefs(db,user),ops=operations.session(db,user,admin),studio=organize.summary(db,user,admin) if user and not admin else {},now=now().isoformat(),admin=admin,site=site_config.read(db)))
            if path=='/api/guards' and post:
                kind=body.get('kind')
                db.execute('BEGIN IMMEDIATE')
                check(user and type(kind)==str and owns(db,user,kind),'需要管理权限',403)
                check(db.execute('SELECT 1 FROM forms WHERE kind=?',(kind,)).fetchone(),'问卷不存在',404)
                distribute.save_guards(db,kind,body,user)
                if 'collection' in body:collection.configure(db,user,kind,body['collection'],password)
                db.commit()
                return self.reply(dict(**distribute.guards(db,kind),collection=collection.describe(db,kind)))
            if path=='/api/trends' and not post:
                check(user,'请先登录',401)
                data={}
                for row in db.execute('SELECT kind FROM forms'):
                    k=row[0]
                    if not owns(db,user,k): continue
                    historical=Counter(r[1 if k=='tourist' else 2] for r in ORIGINAL[k][1]) if k in ORIGINAL and not history_import.online_count(db,k) else {}
                    online=dict(db.execute('SELECT substr(created,1,10),count(*) FROM answers WHERE kind=? GROUP BY 1',(k,)))
                    data[k]=dict(original=historical,online=online)
                return self.reply(data)
            if post and path in ['/api/register','/api/login']:
                return identity.login(self,db,user,platform,body,path.endswith('/register'),key,password)
            if post and path=='/api/logout':
                db.execute('DELETE FROM sessions WHERE key=?',(key,))
                self.cookie=cookie+'=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0'
                db.commit()
                return self.reply({})
            if path.startswith('/api/admin/'):
                check(user,'需要登录',401)
                if not post and path=='/api/admin/requests':
                    return self.reply([dict(r) for r in db.execute("SELECT r.*,d.until,d.note FROM requests r LEFT JOIN decisions d USING(id) ORDER BY state='pending' DESC,id DESC") if owns(db,user,r['kind'])])
                if post and path=='/api/admin/deadline':
                    end=body.get('deadline')
                    db.execute('BEGIN IMMEDIATE')
                    check(type(body.get('kind'))==str and owns(db,user,body['kind']),'需要管理权限',403)
                    check(type(end)==str)
                    if end:
                        check(datetime.strptime(end,'%Y-%m-%dT%H:%M').strftime('%Y-%m-%dT%H:%M')==end)
                    check(db.execute('SELECT 1 FROM forms WHERE kind=?',(body['kind'],)).fetchone(),'问卷不存在',404)
                    if 'guards' in body:distribute.save_guards(db,body['kind'],body,user)
                    if 'collection' in body:collection.configure(db,user,body['kind'],body['collection'],password)
                    distribute.set_schedule(db,body['kind'],body,end)
                    operations.log(db,user,'收集设置',body['kind'],'暂停' if body.get('paused') else '更新')
                    db.execute('UPDATE forms SET deadline=? WHERE kind=?',(end,body['kind']))
                    if 'quota' in body:
                        quota=body['quota']
                        check(type(quota)==int and 0<=quota<=1000000,'请设置有效的答卷上限')
                        db.execute('INSERT OR IGNORE INTO controls(kind) VALUES (?)',(body['kind'],))
                        db.execute('UPDATE controls SET paused=?,quota=? WHERE kind=?',(int(bool(body.get('paused'))),quota,body['kind']))
                    db.commit()
                    return self.reply({})
                if post and path=='/api/admin/decide':
                    state=body.get('state')
                    check(state in ('approved','rejected','revoked') and type(body.get('id'))==int)
                    old='approved' if state=='revoked' else 'pending'
                    db.execute('BEGIN IMMEDIATE')
                    row=db.execute('SELECT * FROM requests WHERE id=? AND state=?',(body['id'],old)).fetchone()
                    check(row,'该申请已处理，请刷新',409)
                    check(owns(db,user,row['kind']),'需要管理权限',403)
                    if state=='approved':
                        db.execute("UPDATE requests SET state='revoked' WHERE name=? AND kind=? AND state='approved'",(row['name'],row['kind']))
                    operations.decision(db,row,state,body,user)
                    db.execute('UPDATE requests SET state=? WHERE id=?',(state,row['id']))
                    db.commit()
                    return self.reply({})
            m=re.fullmatch('/api/(form|submit|apply|result|export)/(tourist|operator|q[a-f0-9]{16})(?:/(original|online))?',path)
            check(m,'页面不存在',404)
            action,kind,group=m.groups()
            check(kind not in META or kind in ORIGINAL,'问卷不存在',404)
            custom=kind not in META
            if custom:
                saved=db.execute('SELECT schema FROM published WHERE kind=?',(kind,)).fetchone()
                check(saved,'问卷不存在',404)
                schema=json.loads(saved[0])
            else:
                schema=SCHEMA[kind]
            if action=='form' and not post:
                db.execute('BEGIN')
                policy=responses.mode(db,kind)
                who,scope=responses.respondent(self,db,kind,policy,user,cookies,post)
                prior=responses.latest(db,kind,who) if policy!='repeat' else None
                end=require_open(db,kind,prior is not None or (not scope and not user and policy=='edit'))
                if not collection.admit(self,db,kind,user,cookies,False,policy,prior is not None,bool(scope)):return
                started=now().isoformat(timespec='seconds')
                return self.reply(dict(form=schema,fullOptions=collection.full_options(db,kind,schema,prior) if custom else {},resumeScope=scope,previous=responses.previous(prior,schema),translations=locales.visible(db,kind,schema),distribution=distribute.public_info(db,kind),deadline=end,now=now().isoformat(),started=started,signature=stamp(db,responses.signing_key(kind+digest(json.dumps(schema,sort_keys=True)),policy,who,prior),started)))
            if post and action=='submit':
                self.rate('submit',30)
                db.execute('BEGIN IMMEDIATE')
                if distribute.received(db,kind,body): return self.reply(dict(received=True))
                policy=responses.mode(db,kind)
                who,scope=responses.respondent(self,db,kind,policy,user,cookies,post)
                prior=responses.latest(db,kind,who) if policy!='repeat' else None
                require_open(db,kind,prior is not None)
                collection.admit(self,db,kind,user,cookies,True,policy,prior is not None,bool(scope))
                revision=body.get('revision',0)
                check(type(revision)==int and revision==(prior['revision'] if prior else 0),'填写规则或答卷已更新，请重新打开问卷。',409)
                if identity.frequent(self,'submit',12,60): identity.verify(self,body,'submit')
                if custom:
                    schema=json.loads(db.execute('SELECT schema FROM published WHERE kind=?',(kind,)).fetchone()[0])
                token=body.get('token','')
                check(isinstance(token,str) and re.fullmatch('[a-f0-9]{32}',token))
                answers=body.get('answers')
                check(validate_custom(schema,answers) if custom else validate(kind,answers),'请检查必填项、数值范围及到访月份')
                started,signature=body.get('started'),body.get('signature')
                check(type(started)==str and type(signature)==str and hmac.compare_digest(stamp(db,responses.signing_key(kind+digest(json.dumps(schema,sort_keys=True)),policy,who,prior),started),signature),'请重新打开问卷')
                if custom:collection.check_quotas(db,kind,schema,answers,prior)
                when=now()
                seconds=max(0,int((when-datetime.fromisoformat(started)).total_seconds()))
                if prior:responses.record_edit(db,prior,body,self.client_ip(),when,seconds)
                answers,blobs=collection.separate(db,schema,answers,token) if custom else (answers,[])
                content=json.dumps(answers,ensure_ascii=False)
                if prior:
                    answer=prior['answer']
                    db.execute('UPDATE answers SET content=? WHERE id=?',(content,answer))
                else:
                    answer=db.execute('INSERT INTO answers(kind,token,created,content) VALUES(?,?,?,?)',
                               (kind,token,when.isoformat(timespec='seconds'),content)).lastrowid
                    responses.link(db,kind,who,answer)
                if blobs:
                    db.executemany('INSERT INTO binaries VALUES(?,?,?,?,?)',[(answer,*b) for b in blobs])
                if prior:
                    db.commit()
                    return self.reply(dict(updated=True,revision=revision+1))
                db.execute('INSERT OR IGNORE INTO details VALUES(?,?,?,?)',(token,self.client_ip(),started,seconds))
                distribute.record(db,kind,body)
                reminders.evaluate(db,kind)
                quota=db.execute("SELECT quota FROM controls WHERE kind=?",(kind,)).fetchone()
                if quota and quota[0] and db.execute('SELECT count(*) FROM answers WHERE kind=?',(kind,)).fetchone()[0]==quota[0]:
                    operations.notify(db,operations.owner(db,kind),'在线答卷已达上限',kind)
                db.commit()
                return self.reply({})
            check(user,'请先登录并申请权限',401)
            if post and action=='apply':
                reason,level=body.get('reason'),body.get('level')
                check(type(reason)==str and 2<=len(reason.strip())<=240 and level in ('view','export'),'请填写申请理由')
                db.execute('BEGIN IMMEDIATE')
                gate=distribute.guards(db,kind)
                check(not (gate['requestsOff'] or gate['privateResults']),'发布者已关闭权限申请',403)
                check(level!='export' or not (gate['exportOff'] or gate['noCopy']),'发布者已关闭协作者导出',403)
                current=rights(db,user,kind)
                check(not current or (current=='view' and level=='export'),'已有对应权限')
                check(not db.execute("SELECT 1 FROM requests WHERE kind=? AND name=? AND state='pending'",(kind,user)).fetchone(),'已有待审核申请')
                db.execute("INSERT INTO requests(name,kind,level,reason,created,state) VALUES(?,?,?,?,?,'pending')",(user,kind,level,reason.strip(),now().strftime('%Y-%m-%d %H:%M')))
                operations.notify(db,operations.owner(db,kind),user+' 申请查看问卷结果',kind)
                operations.log(db,user,'申请结果权限',kind)
                db.commit()
                return self.reply({})
            access=rights(db,user,kind)
            check(access and (action!='export' or access=='export'),'尚未获得对应权限',403)
            check(group and (action=='export' or (action=='result' and not post)))
            if action=='export':db.execute('BEGIN IMMEDIATE')
            if custom:
                check(group=='online')
                items=schema['steps'][0]['questions']
                headers=['序号','提交时间']+[q['title'] for q in items]
            else:
                headers,rows=ORIGINAL[kind]
            online=group=='online'
            migrated=history_import.online_count(db,kind) if not custom else 0
            if migrated and not online:
                rows=[]
            extra,details,answers_list,mutations=[],[],[],[]
            if online:
                rows=[]
                changes=responses.changes(db,kind) if owns(db,user,kind) else {}
                for i,item in enumerate(db.execute('SELECT id,created,content,ip,started,duration FROM answers LEFT JOIN details USING(token) WHERE kind=? ORDER BY id',(kind,)),1):
                    a=json.loads(item['content'])
                    if (kind=='tourist' and '22' in a) or (kind=='operator' and type(a.get('18'))==list):
                        a=canonical(kind,a)
                    answers_list.append(a)
                    if custom:
                        rows.append([f'R-{i:03}',item['created'][:19].replace('T',' ')]+custom_row(items,a))
                    else:
                        rows.append(online_row(kind,i,item['created'][:10],a,migrated))
                        extra.append(a.get('21' if kind=='tourist' else '18',''))
                    if owns(db,user,kind):
                        mutations.append(changes.get(item['id']))
                        details.append([item['ip'],(item['started'] or '')[:19].replace('T',' '),item['created'][:19].replace('T',' '),item['duration']])
            operations.log(db,user,'读取答卷' if action=='result' else '导出 Excel',kind,'在线新增' if online else '原始问卷')
            if action=='result':
                if not online:
                    answers_list=[original_answers(kind,r) for r in rows]
                    if owns(db,user,kind) and not migrated:
                        details=history_import.details(db,kind,HISTORY[kind])
                return self.reply(dict(headers=headers,rows=rows,meta=None if online or migrated else META[kind],batchMeta=META[kind] if online and migrated else None,extra=extra,details=details,
                                       schema=schema,answers=answers_list,mutations=mutations,insights=insights.context(db,user,kind,group,owns(db,user,kind),len(rows))))
            check(len(rows),'暂无答卷')
            if custom:
                data=custom_export(FILES['tourist'],headers,rows)
                filename='在线问卷数据.xlsx'
            else:
                p=FILES[kind]
                data=online_export(p,rows,kind=='tourist',migrated) if online and len(rows)!=migrated else p.read_bytes()
                filename=SCHEMA[kind]['title']+f'在线数据 {len(rows)}份.xlsx' if online else p.name
            fields=body.get('fields',[])
            if isinstance(fields,list) and 'suggestions' in fields:
                check(online and migrated and owns(db,user,kind),'未授权导出这些信息',403)
                body={**body,'fields':[k for k in fields if k!='suggestions']}
                data=insights.append_fields(data,['其他建议'],[[v or '无'] for v in extra])
            data=insights.extra_columns(db,sys.modules[__name__],kind,group,body,data,insights.EXPORT_FIELDS if owns(db,user,kind) else ())
            return self.reply(data,mime='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',filename=filename)

    def do_GET(self):
        try:
            self.dispatch()
        except Problem as e:
            self.reply(dict(error=e.args[1]),e.args[0])
        except (ConnectionError,TimeoutError):
            pass
        except (ValueError,TypeError,RecursionError):
            self.reply(dict(error='请求格式不正确'),400)
        except Exception:
            import traceback
            traceback.print_exc()
            try:
                with closing(connect()) as db,db: operations.log(db,'系统','服务异常')
            except sqlite3.Error: pass
            self.reply(dict(error='服务暂时不可用，请稍后重试'),500)
    do_POST=do_GET

if __name__=='__main__':
    httpd=ThreadingHTTPServer(('127.0.0.1',int(os.environ.get('DQ_PORT',8765))),Handler)
    setup()
    briefs.start(connect)
    httpd.serve_forever()
