"""Collection rules and non-public binary answers."""
import hashlib, hmac, json, re, secrets, time
from backend.surveys.models import check, upload
from backend.platform import operations

def init(db):
    db.executescript("""
    CREATE TABLE IF NOT EXISTS fill_rules(kind TEXT PRIMARY KEY,salt TEXT,verifier TEXT,users TEXT,maximum INTEGER,rev INTEGER);
    CREATE TABLE IF NOT EXISTS option_usage(
        kind TEXT, qid TEXT, value TEXT, quantity INTEGER NOT NULL CHECK(quantity>=0),
        PRIMARY KEY(kind,qid,value)
    );
    CREATE TABLE IF NOT EXISTS participation(kind TEXT,name TEXT,quantity INTEGER,PRIMARY KEY(kind,name));
    CREATE TABLE IF NOT EXISTS binaries(answer INTEGER,qid TEXT,name TEXT,mime TEXT,content BLOB,PRIMARY KEY(answer,qid));
    CREATE TABLE IF NOT EXISTS upload_proofs(token TEXT PRIMARY KEY,proof TEXT);
    CREATE TABLE IF NOT EXISTS survey_brand(kind TEXT PRIMARY KEY,logo TEXT,accent TEXT,banner INTEGER);
    CREATE TRIGGER IF NOT EXISTS participation_rename AFTER UPDATE OF name ON users BEGIN
        UPDATE participation SET name=new.name WHERE name=old.name;
        UPDATE fill_rules SET users=replace(users, json_quote(old.name), json_quote(new.name)),rev=rev+1
            WHERE instr(users,json_quote(old.name))>0;
    END;
    """)

def rules(db,k):
    return db.execute('SELECT salt,verifier,users,maximum,rev FROM fill_rules WHERE kind=?',(k,)).fetchone() or ('','','[]',0,0)

def describe(db,k):
    _,hash_,users,maximum,rev=rules(db,k)
    return dict(locked=bool(hash_),users=json.loads(users),maximum=maximum,rev=rev)

def configure(db,user,k,data,password):
    check(type(data) is dict)
    salt,verifier,_,_,rev=rules(db,k)
    check(data.get('rev')==rev,'填写限制已经变更，请刷新后重试',409)
    names,cap,pin=data.get('users'),data.get('maximum'),data.get('code','')
    check(type(names) is list and len(names)<=100 and all(type(n) is str and len(n)<=32 and n!='admin' and db.execute("SELECT 1 FROM users WHERE name=?",(n,)).fetchone() for n in names),'请填写已注册的普通用户名，最多 100 人')
    check(type(cap) is int and 0<=cap<=1000,'每人次数应在 0 到 1000 之间')
    if data.get('remove') is True:
        salt=verifier=''
    elif pin:
        check(type(pin) is str and 6<=len(pin)<=64 and pin.strip()==pin,'口令应为 6 到 64 位，首尾不能有空格')
        salt=secrets.token_hex(16)
        verifier=password(pin,salt)
    db.execute('INSERT OR REPLACE INTO fill_rules VALUES(?,?,?,?,?,?)',(k,salt,verifier,json.dumps(list(dict.fromkeys(names)),ensure_ascii=False),cap,rev+1))
    operations.log(db,user,'调整填写限制',k,'口令'+('开启' if verifier else '关闭')+' · 指定 '+str(len(names))+' 人 · 次数 '+str(cap))

def proof(db,k,rev,until,user):
    secret=db.execute('SELECT secret FROM config').fetchone()[0]
    return hmac.new(secret.encode(),f'gate:{k}:{rev}:{until}:{user}'.encode(),'sha256').hexdigest()

def unlock(h,db,k,user,body,password):
    h.rate('unlock',8)
    salt,verifier,_,_,rev=rules(db,k)
    code=body.get('code')
    check(verifier and type(code) is str and len(code)<=64 and hmac.compare_digest(password(code,salt),verifier),'问卷口令有误',403)
    until=int(time.time())+10800
    h.cookie=f'wj_{k}={until}.{proof(db,k,rev,until,user)}; Path=/api/; Max-Age=10800; HttpOnly; SameSite=Lax'
    h.reply(dict(ok=True))

def admit(h,db,k,user,cookies,post,policy='repeat',existing=False,browser=False):
    _,verifier,users,cap,rev=rules(db,k)
    names=json.loads(users)
    if cap or names or (policy!='repeat' and not browser):
        if not user or user=='admin':
            if not post:
                h.reply(dict(error='请先登录普通账号',loginRequired=True),401)
                return False
            check(False,'登录已过期，请重新登录',401)
        check(not names or user in names,'此问卷仅限指定账号填写',403)
        if cap and not existing:
            n=db.execute('SELECT quantity FROM participation WHERE kind=? AND name=?',(k,user)).fetchone()
            check(not n or n[0]<cap,'已达到该账号的填写次数上限',423)
    if verifier:
        key='wj_'+k
        until,_,mac=(cookies[key].value if key in cookies else '').partition('.')
        if not (re.fullmatch('[0-9]{10}',until) and int(until)>time.time() and hmac.compare_digest(proof(db,k,rev,until,user),mac)):
            if not post:
                h.reply(dict(error='请先输入问卷口令',passcode=True),401)
                return False
            check(False,'口令已失效，请重新打开问卷',403)
    check(not (policy=='once' and existing),'您已填写过这份问卷，不能重复提交。',423)
    if post and not existing and not browser and (cap or names or policy!='repeat'):
        db.execute('INSERT INTO participation VALUES (?,?,1) ON CONFLICT(kind,name) DO UPDATE SET quantity=quantity+1',(k,user))
    return True

def fingerprint(answers):
    return hashlib.sha256(json.dumps(answers,sort_keys=True,ensure_ascii=False,separators=(',',':')).encode()).hexdigest()

def separate(db,schema,answers,token):
    blobs=[]
    clean=dict(answers)
    for q in schema['steps'][0]['questions']:
        key=q['id']
        if key in answers and q['kind'] in ('signature','file'):
            signed=q['kind']=='signature'
            name,mime,raw=upload(answers[key],signed)
            blobs.append((key,name,mime,raw))
            clean[key]='已签名' if signed else '附件：'+name
    if blobs:
        size=db.execute('SELECT coalesce(sum(length(content)),0) FROM binaries').fetchone()[0]
        check(size+sum(len(x[3]) for x in blobs)<=2*1024**3,'附件存储空间不足，请联系管理员',507)
        db.execute('INSERT INTO upload_proofs VALUES (?,?)',(token,fingerprint(answers)))
    return clean,blobs

def download(h,db,k,user,row,qid):
    h.rate('attachment',60)
    item=db.execute("""SELECT name,content FROM binaries WHERE qid=? AND answer=(
        SELECT id FROM answers WHERE kind=? ORDER BY id LIMIT 1 OFFSET ?)""",(qid,k,int(row)-1)).fetchone()
    check(item,'附件不存在',404)
    operations.log(db,user,'下载答卷附件',k,f'第{row}份 · 第{qid}题')
    db.commit()
    h.reply(item[1],mime='application/octet-stream',filename=item[0])

def brand(db,k):
    logo,accent,banner=db.execute('SELECT logo,accent,banner FROM survey_brand WHERE kind=?',(k,)).fetchone() or ('','',0)
    return dict(logo=logo,accent=accent,banner=bool(banner))


def quota_rules(schema):
    for q in schema['steps'][0]['questions']:
        for rule in q.get('quotas',()):
            yield q['id'],rule['value'],rule['limit']


def selected(answers,key,value):
    answer=answers.get(key)
    return value in answer if isinstance(answer,list) else value==answer


def full_options(db,kind,schema,prior):
    limits={(key,value):limit for key,value,limit in quota_rules(schema)}
    if not limits:
        return {}
    previous=json.loads(prior['content']) if prior else {}
    full={}
    for key,value,n in db.execute('SELECT qid,value,quantity FROM option_usage WHERE kind=?',(kind,)):
        limit=limits.get((key,value))
        if limit and n>=limit and not selected(previous,key,value):
            full.setdefault(key,[]).append(value)
    return full


def check_quotas(db,kind,schema,answers,prior):
    # Reserve only changes, in the same BEGIN IMMEDIATE as the answer and its receipt.
    rules=list(quota_rules(schema))
    if not rules:
        return
    previous=json.loads(prior['content']) if prior else {}
    for key,value,limit in rules:
        delta=selected(answers,key,value)-selected(previous,key,value)
        if not delta:
            continue
        params=(kind,key,value)
        db.execute('INSERT OR IGNORE INTO option_usage VALUES (?,?,?,0)',params)
        changed=db.execute('''UPDATE option_usage SET quantity=quantity+?
            WHERE kind=? AND qid=? AND value=? AND quantity+?<=?''',(delta,*params,delta,limit))
        if not changed.rowcount:
            index=schema['steps'][0]['questions'][int(key)-1]['options'].index(value)
            check(False,f'Q{key} · 选项配额已满 ({index+1})',422)
