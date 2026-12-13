"""Short lived challenges for a single-process instance. No secret leaves the server."""
import base64, hashlib, hmac, io, math, os, secrets, smtplib, ssl, struct, threading, time, wave, zlib
from email.message import EmailMessage
from pathlib import Path
from http.cookies import SimpleCookie
from backend.surveys.models import check, Problem
from backend.platform import operations as ops

guard = threading.Lock()
codes,attempts={},{}
voice=zlib.decompress((Path(__file__).resolve().parents[1]/'audio'/'digits.bin').read_bytes())
voice_en=zlib.decompress((Path(__file__).resolve().parents[1]/'audio'/'digits-en.bin').read_bytes())
paths=['20 40 61 67 48 28 07 01 20','02 30 38','01 20 50 61 63 06 08 68','00 50 61 63 54 24 54 65 67 58 08','56 06 05 40 50 58','60 00 04 54 65 67 58 08','60 20 01 07 18 58 67 65 54 04','00 60 60 18','14 03 01 10 50 61 63 54 14 05 07 18 58 67 65 54','08 48 67 61 50 10 01 03 14 64']

def render(code):
    r=secrets.SystemRandom()
    w,h=132,44
    pix=[bytearray(b'\xf0\xf6\xff'*w) for _ in range(h)]
    def dot(x,y,c):
        if 0<=x<w and 0<=y<h: pix[y][x*3:x*3+3]=c
    for _ in range(280): dot(r.randrange(w),r.randrange(h),b'\xa6\xc3\xe7')
    for i in range(2):
        for x in range(w): dot(x,int(15+12*i+9*math.sin(x/17+i)),b'\x98\xb7\xe2')
    for i,d in enumerate(code):
        x0,y0=11+30*i+r.randint(-2,2),r.randint(6,12)
        skew=r.uniform(-.65,.55)
        pts=[(x0+int(p[0])*3+int(p[1])*skew,y0+int(p[1])*3) for p in paths[int(d)].split()]
        c=r.choice([b'\x1a\x41\x87',b'\x12\x67\x69',b'\x49\x36\x97'])
        for (x,y),(a,b) in zip(pts,pts[1:]):
            for t in range(33):
                for dx in range(-2,3):
                    for dy in range(-2,3):
                        if dx*dx+dy*dy<=5: dot(round(x+(a-x)*t/32)+dx,round(y+(b-y)*t/32)+dy,c)
    def chunk(tag,s):
        return struct.pack('>I',len(s))+tag+s+struct.pack('>I',zlib.crc32(tag+s))
    return b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',w,h,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(b''.join(b'\0'+v for v in pix)))+chunk(b'IEND',b'')

def init(db):
    db.executescript("""
    CREATE TABLE IF NOT EXISTS login_names (name TEXT PRIMARY KEY, proof TEXT NOT NULL UNIQUE, masked TEXT NOT NULL);
    CREATE TRIGGER IF NOT EXISTS move_login AFTER UPDATE OF name ON users BEGIN
      UPDATE login_names SET name=new.name WHERE name=old.name;
    END;
    CREATE TABLE IF NOT EXISTS factors (name TEXT PRIMARY KEY,seed TEXT,last INTEGER);
    CREATE TABLE IF NOT EXISTS recovery (name TEXT,proof TEXT PRIMARY KEY);
    CREATE TABLE IF NOT EXISTS login_environments(name TEXT,proof TEXT,seen INT,PRIMARY KEY(name,proof));
    CREATE TABLE IF NOT EXISTS enrollment(key TEXT PRIMARY KEY,proof TEXT,expires INT);
    CREATE TRIGGER IF NOT EXISTS end_enrollment AFTER DELETE ON sessions BEGIN
      DELETE FROM enrollment WHERE key=old.key;
    END;
    CREATE TRIGGER IF NOT EXISTS move_verification AFTER UPDATE OF name ON users BEGIN
      UPDATE factors SET name=new.name WHERE name=old.name;
      UPDATE recovery SET name=new.name WHERE name=old.name;
      UPDATE login_environments SET name=new.name WHERE name=old.name;
    END;
    CREATE TABLE IF NOT EXISTS emails (name TEXT PRIMARY KEY,address TEXT UNIQUE);
    CREATE TRIGGER IF NOT EXISTS move_mail AFTER UPDATE OF name ON users BEGIN
      UPDATE emails SET name=new.name WHERE name=old.name;
    END;
    """)

def login_hash(db,account):
    secret=db.execute('SELECT secret FROM config LIMIT 1').fetchone()[0]
    return hmac.new(secret.encode(),b'login-id:'+account.encode(),hashlib.sha256).hexdigest()

def login_hint(db,name):
    row=db.execute('SELECT masked FROM login_names WHERE name=?',(name,)).fetchone() if name else None
    return row[0] if row else ''

def login_taken(db,value):
    return bool(db.execute('SELECT 1 FROM users WHERE name=? UNION ALL SELECT 1 FROM login_names WHERE proof=?',
                           (value,login_hash(db,value))).fetchone())

def resolve_login(db,value):
    if not isinstance(value,str) or not (2<=len(value)<=32):return ''
    mapped=db.execute('SELECT name FROM login_names WHERE proof=?',(login_hash(db,value),)).fetchone()
    if mapped:return mapped[0]
    return '' if login_hint(db,value) else value

def browser(h):
    c=SimpleCookie()
    c.load(h.headers.get('Cookie',''))
    return c['dq_challenge'].value if 'dq_challenge' in c else ''

def issue(h,body,platform):
    h.rate('captcha',36)
    scope=body.get('scope')
    check(scope in (('admin',) if platform else ('login','register','submit','reset')))
    sid=browser(h)
    if not sid:
        sid=secrets.token_hex(16)
        h.cookie='dq_challenge='+sid+'; Path=/; HttpOnly; SameSite=Strict'
    cid=secrets.token_hex(16)
    digits=''.join(secrets.choice('23456789') for _ in range(4))
    with guard:
        for k,v in list(codes.items()):
            if v[0]<time.time(): del codes[k]
        old=body.get('previous','')
        if old in codes and codes[old][1]==sid: del codes[old]
        check(len(codes)<4000,'请求较多，请稍后重试',429)
        codes[cid]=(time.time()+120,sid,scope,digits)
    h.reply(dict(captchaId=cid,png=base64.b64encode(render(digits)).decode()))

def audio(h,cid):
    h.rate('audio',30)
    with guard: v=codes.get(cid)
    check(v and v[0]>time.time() and v[1]==browser(h),'请刷新验证码',410)
    f=io.BytesIO()
    with wave.open(f,'wb') as wav:
        wav.setparams((1,1,7350,0,'NONE',''))
        bank,width=(voice_en,9800) if h.path.endswith('?lang=en') else (voice,7600)
        wav.writeframes(b''.join(bank[int(d)*width:(int(d)+1)*width] for d in v[3]))
    h.reply(f.getvalue(),mime='audio/wav')

def verify(h,body,scope):
    with guard: v=codes.pop(body.get('captchaId',''),None)
    check(v and v[0]>time.time() and v[1:3]==(browser(h),scope) and v[3]==body.get('captcha'),'请重新输入图片验证码',428)

def frequent(h,group,limit,seconds=300):
    key=(group,h.client_ip())
    with guard:
        t=time.time()
        a=attempts[key]=[s for s in attempts.get(key,[]) if s>t-seconds]+[t]
        if len(attempts)>3000:
            for k,v in list(attempts.items()):
                if v[-1]<t-600: del attempts[k]
        return len(a)>limit

def digest(s):
    return hashlib.sha256(s.encode()).hexdigest()

def totp(seed,n):
    raw=hmac.new(base64.b32decode(seed),struct.pack('>Q',n),hashlib.sha1).digest()
    return '%06d'%((struct.unpack_from('>I',raw,raw[-1]&15)[0]&0x7fffffff)%1000000)

def check_factor(db,name,code):
    f=db.execute('SELECT seed,last FROM factors WHERE name=?',(name,)).fetchone()
    if not f: return True
    if db.execute('DELETE FROM recovery WHERE name=? AND proof=?',(name,digest(code))).rowcount: return True
    n=int(time.time()/30)
    for i in [n,n-1,n+1]:
        if i>f[1] and code==totp(f[0],i):
            return bool(db.execute('UPDATE factors SET last=? WHERE name=? AND last<?',(i,name,i)).rowcount)
    return False

def record_environment(db,name,agent,device,ip):
    import ipaddress
    browser=next((b for b in ('MicroMessenger','Edg','Firefox','FxiOS','CriOS','Chrome','Safari') if b in agent),'')
    try:
        address=ipaddress.ip_address(ip)
        network=ipaddress.ip_network((address,24 if address.version==4 else 56),strict=False)
    except ValueError:
        network=''
    proof=login_hash(db,'environment:'+device+'|'+browser+'|'+str(network))
    now=int(time.time())
    db.execute('DELETE FROM login_environments WHERE name=? AND seen<?',(name,now-90*86400))
    if (db.execute('SELECT 1 FROM login_environments WHERE name=?',(name,)).fetchone()
            and not db.execute('SELECT 1 FROM login_environments WHERE name=? AND proof=?',(name,proof)).fetchone()):
        ops.notify(db,name,'检测到新的登录环境，请核对登录设备')
    db.execute('INSERT OR REPLACE INTO login_environments VALUES(?,?,?)',(name,proof,now))
    return ' · '.join(filter(None,(device.replace('MicroMessenger','微信'),browser if browser!=device else '')))


def login(h,db,user,platform,body,reg,key,password):
    h.rate('login',20)
    name=body.get('name')
    pwd=body.get('password')
    policy=ops.policy(db)
    if reg: check(policy['register'] and not platform,'暂未开放注册',403)
    if reg or platform or policy['always'] or frequent(h,'login',3) or body.get('captchaId'):
        verify(h,body,'register' if reg else 'admin' if platform else 'login')
    import re
    check(isinstance(name,str) and re.fullmatch(r'[\w.-]{2,32}',name) and isinstance(pwd,str) and 8<=len(pwd)<=128,'请核对账号格式与密码长度')
    check((name=='admin')==platform,'请核对账号及登录入口',403)
    if reg:
        check(name.lower()!='admin','账号已被使用')
        db.execute('BEGIN IMMEDIATE')
        check(not login_taken(db,name),'账号已被使用',409)
        salt=secrets.token_hex(16)
        check(db.execute('INSERT OR IGNORE INTO users VALUES (?,?,?)',(name,salt,password(pwd,salt))).rowcount,'账号已被使用',409)
    else:
        account=name
        factor=body.get('factor','')
        check(type(factor) is str and len(factor)<=32)
        name=resolve_login(db,account)
        row=db.execute('SELECT * FROM users WHERE name=?',(name,)).fetchone()
        computed=password(pwd,row['salt'] if row else 'unknown')
        db.execute('BEGIN IMMEDIATE')
        if not (row and resolve_login(db,account)==name and hmac.compare_digest(row['hash'],computed) and db.execute('SELECT 1 FROM users WHERE name=? AND hash=?',(name,computed)).fetchone()):
            ops.log(db,'访客','登录失败',account[:3]+'****'+account[-4:] if len(account)==11 and account.isdigit() else name)
            db.commit()
            raise Problem(401,'账号、密码或动态口令错误')
        check(not db.execute('SELECT 1 FROM disabled WHERE name=?',(name,)).fetchone(),'此账号已被停用',403)
        if not check_factor(db,name,factor.strip()):
            if factor.strip():ops.log(db,name,'二次验证失败')
            db.commit()
            return h.reply(dict(error='请输入动态口令或恢复码' if not factor.strip() else '动态口令或恢复码无效',factorRequired=True),401)
        with guard: attempts.pop(('login',h.client_ip()),None)
    token=secrets.token_hex(32)
    db.execute('DELETE FROM sessions WHERE expires<=? OR key=?',(time.time(),key))
    db.execute('INSERT INTO sessions VALUES (?,?,?)',(digest(token),name,time.time()+43200))
    ua=h.headers.get('User-Agent','')
    device=next((v for v in ('MicroMessenger','Android','iPhone','iPad','Windows','Macintosh','Linux') if v in ua),'其他设备')
    label=record_environment(db,name,ua,device,h.client_ip())
    db.execute('INSERT INTO devices VALUES (?,?,?)',(digest(token),label,ops.date()))
    ops.log(db,name,'注册' if reg else '登录','',device)
    h.cookie=('dq_admin' if platform else 'dq')+'='+token+'; Path=/; HttpOnly; SameSite=Strict; Max-Age=43200'
    db.commit()
    h.reply({})

def mail_ready():
    return all(os.getenv('SURVEY_SMTP_'+v) for v in ('HOST','USER','PASSWORD'))

def mail(address,code):
    msg=EmailMessage()
    msg['Subject']='云问卷账号验证'
    msg['From']=os.environ['SURVEY_SMTP_USER']
    msg['To']=address
    msg.set_content('本次操作的验证码为 '+code+'，10 分钟内有效。请勿转告他人。如非本人操作，请忽略。')
    with smtplib.SMTP_SSL(os.environ['SURVEY_SMTP_HOST'],int(os.getenv('SURVEY_SMTP_PORT',465)),timeout=10,context=ssl.create_default_context()) as smtp:
        smtp.login(msg['From'],os.environ['SURVEY_SMTP_PASSWORD'])
        smtp.send_message(msg)

def reset_tag(secret,name,salt):
    # Bind an open admin form to this account and password revision, even after a rename.
    return hmac.new(secret.encode(),f'user-password:{name}:{salt}'.encode(),'sha256').hexdigest()

def admin_reset(h,db,body,key,password):
    h.rate('admin-reset',8)
    name=body.get('name')
    current,new=body.get('adminPassword'),body.get('password')
    check(type(name)==str and 2<=len(name)<=32 and name.lower()!='admin','仅限普通用户')
    check(type(current)==str and 8<=len(current)<=128,'请核对管理员密码')
    check(type(new)==str and 8<=len(new)<=128 and new.strip(),'新密码须为 8 至 128 位，不能全为空格')
    check(new==body.get('confirm'),'两次输入的新密码不一致')
    check(new!=current,'请勿使用管理员密码作为用户密码')
    salt,hashed=db.execute("SELECT salt,hash FROM users WHERE name='admin'").fetchone()
    if not hmac.compare_digest(password(current,salt),hashed):
        ops.log(db,'admin','重置用户密码验证失败')
        db.commit()
        raise Problem(403,'请核对管理员密码')
    target=db.execute('SELECT salt,hash FROM users WHERE name=?',(name,)).fetchone()
    secret=db.execute('SELECT secret FROM config').fetchone()[0]
    stale='账号或密码已变更，请刷新用户列表'
    check(target and body.get('resetTag')==reset_tag(secret,name,target[0]),stale,409)
    check(not hmac.compare_digest(password(new,target[0]),target[1]),'新密码不能与原密码相同')
    fresh=secrets.token_hex(16)
    replacement=password(new,fresh)
    db.execute('BEGIN IMMEDIATE')
    check(db.execute("""SELECT 1 FROM sessions JOIN users USING(name)
                        WHERE name='admin' AND key=? AND expires>? AND hash=?""",
                     (key,time.time(),hashed)).fetchone(),'请从管理入口登录',401)
    check(db.execute('UPDATE users SET salt=?,hash=? WHERE name=? AND salt=? AND hash=?',
                     (fresh,replacement,name,*target)).rowcount,stale,409)
    db.execute('DELETE FROM sessions WHERE name=?',(name,))
    ops.log(db,'admin','重置用户密码',name[:3]+'****'+name[-4:] if len(name)==11 and name.isdigit() else name)
    ops.notify(db,name,'管理员已重置你的密码，请在账号安全中修改密码。')
    db.commit()
    h.reply({})

def manage(h,db,path,user,body,key,password):
    if path=='/api/factor':
        check(user,'请先登录',401)
        h.rate('factor',8)
        db.execute('BEGIN IMMEDIATE')
        check(db.execute('SELECT 1 FROM sessions WHERE key=? AND name=? AND expires>?',(key,user,time.time())).fetchone(),'请先登录',401)
        check(type(body.get('password')) is str and len(body['password'])<=128 and type(body.get('code','')) is str)
        salt,hashed=db.execute("SELECT salt,hash FROM users WHERE name=?",(user,)).fetchone()
        check(hmac.compare_digest(password(body.get('password',''),salt),hashed),'请核对当前密码')
        if body.get('disable'):
            check(db.execute('SELECT 1 FROM factors WHERE name=?',(user,)).fetchone() and check_factor(db,user,body.get('code','').strip()),'动态口令不正确')
            db.execute('DELETE FROM factors WHERE name=?',(user,))
            db.execute('DELETE FROM recovery WHERE name=?',(user,))
            result={}
        else:
            check(not db.execute('SELECT 1 FROM factors WHERE name=?',(user,)).fetchone(),'已启用验证')
            seed=body.get('seed')
            if not seed:
                seed=base64.b32encode(secrets.token_bytes(20)).decode()
                db.execute('INSERT OR REPLACE INTO enrollment VALUES(?,?,?)',(key,digest(seed),time.time()+600))
                db.commit()
                return h.reply(dict(seed=seed))
            import re
            check(type(seed) is str and re.fullmatch('[A-Z2-7]{32}',seed),'密钥无效')
            check(db.execute('SELECT 1 FROM enrollment WHERE key=? AND proof=? AND expires>?',(key,digest(seed),time.time())).fetchone(),'设置已过期，请重新开始')
            n=int(time.time()/30)
            check(totp(seed,n)==body.get('code'),'口令错误，请确认时间后重试')
            db.execute('DELETE FROM enrollment WHERE key=?',(key,))
            db.execute('INSERT INTO factors VALUES (?,?,?)',(user,seed,n))
            recovery_codes=[secrets.token_hex(6) for _ in range(8)]
            db.executemany('INSERT INTO recovery VALUES (?,?)',[(user,digest(v)) for v in recovery_codes])
            result=dict(codes=recovery_codes)
        db.execute('DELETE FROM sessions WHERE name=? AND key<>?',(user,key))
        ops.log(db,user,'关闭二次验证' if body.get('disable') else '启用二次验证')
        db.commit()
        return h.reply(result)
    import re
    check(mail_ready(),'尚未配置邮件服务',503)
    h.rate('recover',6)
    reset=path=='/api/reset'
    check(reset or user,'请先登录',401)
    name=resolve_login(db,body.get('name')) if reset else user
    check(type(name)==str and name.lower()!='admin','仅限普通用户')
    addr=body.get('address','').strip().lower()
    check(re.fullmatch(r'[\w.+-]{1,64}@[\w.-]{1,130}\.[\w-]{2,20}',addr),'请核对邮箱地址')
    code=body.get('code','').strip()
    ref=(path,name,addr)
    if not code:
        if reset: verify(h,body,'reset')
        account=db.execute('SELECT salt FROM users WHERE name=?',(name,)).fetchone()
        if account and (not reset or db.execute("SELECT 1 FROM emails WHERE name=? AND address=?",(name,addr)).fetchone()):
            code='%06d'%secrets.randbelow(1000000)
            try: mail(addr,code)
            except Exception: raise Problem(503,'邮件服务暂不可用')
            with guard: codes[ref]=(time.time()+600,None,account[0],code)
        return h.reply({})
    with guard: v=codes.pop(ref,None)
    check(v and v[0]>time.time() and code==v[3],'邮箱验证码无效或已过期，请重新获取')
    db.execute('BEGIN IMMEDIATE')
    check(db.execute('SELECT 1 FROM users WHERE name=? AND salt=?',(name,v[2])).fetchone(),'邮箱验证码无效或已过期，请重新获取')
    if reset:
        check(db.execute('SELECT 1 FROM emails WHERE name=? AND address=?',(name,addr)).fetchone(),'请核对邮箱')
        new=body.get('password')
        check(type(new)==str and 8<=len(new)<=128,'请核对新密码长度')
        salt=secrets.token_hex(16)
        db.execute('UPDATE users SET salt=?,hash=? WHERE name=?',(salt,password(new,salt),name))
        db.execute('DELETE FROM sessions WHERE name=?',(name,))
    else:
        salt,hashed=db.execute('SELECT salt,hash FROM users WHERE name=?',(user,)).fetchone()
        check(hmac.compare_digest(password(body.get('password',''),salt),hashed),'请核对当前密码')
        db.execute('DELETE FROM emails WHERE name=?',(name,))
        check(db.execute('INSERT OR IGNORE INTO emails VALUES (?,?)',(name,addr)).rowcount,'该邮箱已被使用')
    ops.log(db,name,'重置密码' if reset else '绑定邮箱')
    db.commit()
    h.reply({})
