"""Survey distribution, opt-in resumption settings, and session attribution."""
import base64
from backend.surveys import collection, responses
from datetime import datetime, timedelta, timezone
from functools import lru_cache
import hashlib
import json
from html import escape
import json
import os
import re
import secrets
import struct
import threading
import time
from urllib.parse import urlencode, urlsplit
from urllib.request import urlopen
import zlib

from backend.surveys.models import check, Problem, valid_text
from backend.platform import site_config
from backend.surveys.survey import SCHEMA

KIND = r'(tourist|operator|q[a-f0-9]{16})'


def init(db):
    db.execute('CREATE TABLE IF NOT EXISTS survey_guards(kind TEXT PRIMARY KEY,settings TEXT,revision INTEGER)')
    for stmt in [
        """CREATE TABLE IF NOT EXISTS distribution (
            kind TEXT PRIMARY KEY,opens TEXT DEFAULT '',closing TEXT DEFAULT '',resume INT DEFAULT 1,
            title TEXT DEFAULT '',summary TEXT DEFAULT '',timeline TEXT DEFAULT '',cover BLOB,version TEXT DEFAULT '1')""",
        """CREATE TABLE IF NOT EXISTS channels (
            kind TEXT,id TEXT PRIMARY KEY,name TEXT, UNIQUE(kind,name))""",
        """CREATE TABLE IF NOT EXISTS visits (
            kind TEXT,token TEXT PRIMARY KEY,channel TEXT,started INT DEFAULT 0,submitted INT DEFAULT 0,created TEXT)""",
        'CREATE INDEX IF NOT EXISTS visits_kind ON visits(kind,channel)'
    ]:
        db.execute(stmt)


GUARD_KEYS=('noCopy','hideShare','requestsOff','exportOff','privateResults')

def guards(db,kind):
    row=db.execute('SELECT settings,revision FROM survey_guards WHERE kind=?',(kind,)).fetchone()
    values=dict.fromkeys(GUARD_KEYS,False)
    if row:values.update(json.loads(row[0]))
    return dict(**values,guardVersion=row[1] if row else 0)

def save_guards(db,kind,body,user):
    from backend.platform import operations
    state=guards(db,kind)
    check(type(body.get('guardVersion'))==int and state['guardVersion']==body['guardVersion'],'内容已更新，请刷新重试',409)
    data=body.get('guards')
    check(type(data)==dict and set(data)==set(GUARD_KEYS) and all(type(v)==bool for v in data.values()))
    diff=[key+('+' if data[key] else '-') for key in data if data[key]!=state[key]]
    if diff:
        db.execute('INSERT OR REPLACE INTO survey_guards VALUES(?,?,?)',(kind,json.dumps(data),state['guardVersion']+1))
        operations.log(db,user,'问卷权限设置',kind,','.join(diff))

def minute():
    return datetime.now(timezone(timedelta(hours=8))).strftime('%Y-%m-%dT%H:%M')


def schedule(db, kind):
    start, closing, resume = db.execute('SELECT opens,closing,resume FROM distribution WHERE kind=?',
                                        (kind,)).fetchone() or ('', '', True)
    return dict(opensAt=start, closing=closing, allowResume=bool(resume), responseMode=responses.mode(db,kind), responseIdentity=responses.identity(db,kind))


def set_schedule(db, kind, body, end):
    if 'responseMode' in body or 'responseIdentity' in body:
        selected=body.get('responseMode',responses.mode(db,kind))
        fallback=responses.identity(db,kind) if db.execute('SELECT 1 FROM response_modes WHERE kind=?',(kind,)).fetchone() else 'account'
        responses.configure(db,kind,selected,body.get('responseIdentity',fallback))
    fields = schedule(db, kind)
    fields.update({k: body[k] for k in fields if k in body})
    start, closing, resume = fields['opensAt'], fields['closing'], fields['allowResume']
    check(type(resume) is bool and type(start) is str, '请检查开放设置')
    check(closing == '' or valid_text(closing, 300), '结束语请控制在 300 字内')
    if start:
        try:
            valid = datetime.strptime(start, '%Y-%m-%dT%H:%M').isoformat(timespec='minutes') == start
        except ValueError:
            valid = False
        check(valid, '请检查开放时间')
        check(not end or type(end) is str and start < end, '开放时间必须早于截止时间')
    db.execute('INSERT OR IGNORE INTO distribution(kind) VALUES(?)', (kind,))
    db.execute('UPDATE distribution SET opens=?,closing=?,resume=? WHERE kind=?',
               (start, closing.strip(), int(resume), kind))


def check_open(db, kind):
    start = schedule(db, kind)['opensAt']
    check(start <= minute(), '问卷尚未开放，将于 ' + start.replace('T', ' ') + '（北京时间）开放。', 423)


def available(db, kind):
    from backend.surveys import studio
    if studio.trashed(db, kind):
        return False
    rec = db.execute("""SELECT deadline,paused,quota FROM forms LEFT JOIN controls USING(kind)
                      WHERE kind=?""", (kind,)).fetchone()
    if not rec:
        return False
    end, paused, quota = rec
    now = minute()
    return bool(not paused and (not end or end > now) and schedule(db, kind)['opensAt'] <= now
                and (not quota or db.execute('SELECT count(*) FROM answers WHERE kind=?', (kind,)).fetchone()[0] < quota))


def token_of(body):
    token = body.get('token')
    check(isinstance(token, str) and re.fullmatch('[a-f0-9]{32}', token))
    return token


def received(db, kind, body, receipt=False):
    row = db.execute('SELECT kind,content FROM answers WHERE token=?', (token_of(body),)).fetchone()
    if not row:
        edit=responses.edit_receipt(db,body['token'])
        if not edit:return False
        if receipt and 'answers' not in body:return edit[0]==kind
        check(edit[0]==kind and edit[1]==collection.fingerprint(body.get('answers')),'修改已提交，请刷新后再试。',409)
        return True
    if receipt and 'answers' not in body:
        return row[0]==kind
    proof=db.execute('SELECT proof FROM upload_proofs WHERE token=?',(body['token'],)).fetchone()
    same=proof[0]==collection.fingerprint(body.get('answers')) if proof else json.loads(row[1])==body.get('answers')
    check(row[0] == kind and same,
          '此前已有答卷保存，本次内容与原答卷不一致，未重复提交。', 409)
    return True


def record(db, kind, body, event='submit'):
    token, channel = token_of(body), body.get('channel')
    if not isinstance(channel, str) or not db.execute('SELECT 1 FROM channels WHERE kind=? AND id=?',
                                                       (kind, channel)).fetchone():
        channel = ''
    db.execute('INSERT OR IGNORE INTO visits(kind,token,channel,created) VALUES(?,?,?,?)',
               (kind, token, channel, minute()))
    if event != 'open':
        db.execute('UPDATE visits SET started=1,submitted=max(submitted,?) WHERE kind=? AND token=?',
                   (int(event == 'submit'), kind, token))


def report(db, kind):
    rows = {'': dict(id='', name='未区分', opens=0, starts=0, submitted=0)}
    for i, name in db.execute('SELECT id,name FROM channels WHERE kind=? ORDER BY rowid', (kind,)):
        rows[i] = dict(id=i, name=name, opens=0, starts=0, submitted=0)
    for i, opens, starts, submitted in db.execute(
            'SELECT channel,count(*),sum(started),sum(submitted) FROM visits WHERE kind=? GROUP BY channel', (kind,)):
        if i in rows:
            rows[i].update(opens=opens, starts=starts, submitted=submitted)
    by_token = dict(db.execute("SELECT token,channel FROM visits WHERE kind=? AND submitted=1", (kind,)))
    return dict(rows=list(rows.values()), by_token=by_token)


def public_info(db, kind):
    row = db.execute('SELECT schema FROM published WHERE kind=?', (kind,)).fetchone()
    original = (json.loads(row[0]) if row and row[0] else SCHEMA[kind])['title']
    title, summary, timeline, version = db.execute(
        'SELECT title,summary,timeline,version FROM distribution WHERE kind=?', (kind,)
    ).fetchone() or ('', '', '', '1')
    gate=guards(db,kind)
    settings=schedule(db,kind)
    settings['responseIdentity']=responses.effective_identity(db,kind)
    return dict(**settings, noCopy=gate['noCopy'], hideShare=gate['hideShare'], title=title or original,
                summary=summary or '邀请您填写这份问卷，感谢您的参与。',
                timeline=timeline or title or original, cover='/api/cover/' + kind + '?v=' + version,
                brand=collection.brand(db,kind),wxEnabled=wx_enabled())


def metadata(db, path, page, site):
    match = re.fullmatch('/' + KIND, path)
    if not match or not available(db, match[1]):
        return page
    info = public_info(db, match[1])
    title, summary = escape(info['title']), escape(info['summary'])
    markup = re.sub('<title>.*?</title>', lambda _: '<title>' + title + '</title>', page.decode(), count=1)
    image = ('https://' + site['domain'] if site.get('domain') else '') + info['cover']
    tags = (f'<meta name="description" content="{summary}">\n'
            f'<meta property="og:title" content="{title}"><meta property="og:description" content="{summary}">'
            f'<meta property="og:image" content="{escape(image)}"><meta property="og:type" content="website">')
    return re.sub(r'<meta name="description" content="[^"]*">', lambda _: tags, markup, count=1).encode()


def encode_png(rgb):
    # Accept only raw square RGB pixels. Discard the source file and all metadata.
    check(len(rgb) == 240 * 240 * 3, '请重新选择封面')
    def chunk(name, data):
        return struct.pack('>I', len(data)) + name + data + struct.pack('>I', zlib.crc32(name + data))
    scan = b''.join(b'\0' + rgb[i:i+720] for i in range(0, len(rgb), 720))
    return (b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', 240, 240, 8, 2, 0, 0, 0))
            + chunk(b'IDAT', zlib.compress(scan)) + chunk(b'IEND', b''))


@lru_cache(maxsize=1)
def default_cover():
    def pixel(x, y):
        if (54 <= x <= 108 and abs(y - x - 48) <= 15) or (98 <= x <= 185 and abs(y + x - 254) <= 15):
            return b'\xff\xff\xff'
        return bytes((33, 130 - y // 4, 251))
    return encode_png(b''.join(pixel(x, y) for y in range(240) for x in range(240)))


def update(db, kind, body):
    if body.get('action') == 'channel':
        name = body.get('name')
        check(valid_text(name, 32), '请输入 1 至 32 字的渠道名称')
        check(db.execute('SELECT count(*) FROM channels WHERE kind=?', (kind,)).fetchone()[0] < 200, '最多添加 200 个渠道')
        result = db.execute('INSERT OR IGNORE INTO channels VALUES(?,?,?)', (kind, secrets.token_hex(6), name.strip()))
        check(result.rowcount, '渠道名称已存在')
        return
    check(body.get('action') == 'card')
    if 'brand' in body:
        brand=body['brand']
        check(type(brand) is dict)
        logo,accent,banner=brand.get('logo',''),brand.get('accent',''),brand.get('banner',False)
        check(type(logo) is str and type(accent) is str and (not accent or re.fullmatch(r'#[0-9a-fA-F]{6}',accent)) and type(banner) is bool)
        if logo:
            from backend.surveys.models import decode_blob
            decode_blob(logo,163840,('image/png','image/jpeg'))
        db.execute('INSERT OR REPLACE INTO survey_brand VALUES(?,?,?,?)',(kind,logo,accent,int(banner)))
    values = []
    for key, maximum in [('title', 64), ('summary', 120), ('timeline', 48)]:
        value = body.get(key, '')
        check(value == '' or valid_text(value, maximum), '请检查分享文案长度')
        values.append(value.strip())
    db.execute('INSERT OR IGNORE INTO distribution(kind) VALUES(?)', (kind,))
    db.execute('UPDATE distribution SET title=?,summary=?,timeline=? WHERE kind=?', (*values, kind))
    if 'pixels' in body:
        pixels = body['pixels']
        check(type(pixels) is str and len(pixels) in (0, 230400), '封面尺寸无效')
        cover = encode_png(base64.b64decode(pixels, validate=True)) if pixels else None
        db.execute('UPDATE distribution SET cover=?,version=? WHERE kind=?', (cover, secrets.token_hex(8), kind))


_ticket = ('', 0)
_ticket_lock = threading.Lock()


def wx_enabled():
    return bool(os.getenv('SURVEY_WECHAT_ENABLED') == '1' and os.getenv('SURVEY_WECHAT_APPID')
                and os.getenv('SURVEY_WECHAT_SECRET'))


def wx_ticket():
    global _ticket
    def fetch(route, **payload):
        with urlopen('https://api.weixin.qq.com/cgi-bin/' + route + '?' + urlencode(payload), timeout=4) as f:
            return json.loads(f.read(65536))
    with _ticket_lock:
        if time.monotonic() >= _ticket[1]:
            try:
                token = fetch('token', grant_type='client_credential', appid=os.environ['SURVEY_WECHAT_APPID'],
                              secret=os.environ['SURVEY_WECHAT_SECRET'])
                data = fetch('ticket/getticket', access_token=token['access_token'], type='jsapi')
                _ticket = data['ticket'], time.monotonic() + max(0, int(data['expires_in']) - 300)
            except Exception:
                raise Problem(503, '微信分享暂不可用，请使用二维码或链接') from None
        return _ticket[0]


def wx_config(db, kind, url):
    check(wx_enabled(), '微信分享未开启', 503)
    check(isinstance(url, str) and len(url) <= 2048 and url.isascii() and url.isprintable()
          and not any(c in url for c in '\\ #'), '地址无效')
    target = urlsplit(url)
    domain = site_config.read(db).get('domain')
    check(domain and target.scheme == 'https' and target.netloc == domain and target.path == '/' + kind,
          '仅可签名本站公开问卷地址', 403)
    nonce, stamp = secrets.token_hex(12), int(time.time())
    payload = f'jsapi_ticket={wx_ticket()}&noncestr={nonce}&timestamp={stamp}&url={url}'
    return dict(appId=os.environ['SURVEY_WECHAT_APPID'], nonceStr=nonce, timestamp=stamp,
                signature=hashlib.sha1(payload.encode()).hexdigest())


def handle(h, db, path, body, user, admin, post):
    m = re.fullmatch('/api/(distribution|cover|delivery|receipt|wx-config)/' + KIND, path)
    if not m:
        return False
    action, kind = m.groups()
    check(post == (action in ('delivery', 'receipt', 'wx-config')) or action == 'distribution', '请求方式错误', 405)
    owner = admin or (user and db.execute('SELECT 1 FROM published WHERE owner=? AND kind=?', (user, kind)).fetchone())
    if action == 'distribution':
        check(owner, '仅发布者可管理分享设置', 403)
        check(db.execute('SELECT 1 FROM forms WHERE kind=?', (kind,)).fetchone(), '问卷不存在', 404)
        if post:
            h.rate('distribution', 40)
            from backend.platform import operations
            update(db, kind, body)
            operations.log(db,user,'新增渠道' if body['action']=='channel' else '更新分享卡片',kind)
            db.commit()
        data = public_info(db, kind)
        channels = [dict(id=i, name=name) for i, name in db.execute(
            'SELECT id,name FROM channels WHERE kind=? ORDER BY rowid', (kind,))]
        h.reply(dict(**data, channels=channels, available=available(db, kind)))
    elif action == 'receipt':
        h.rate('receipt', 60)
        h.reply(dict(received=received(db, kind, body, True)))
    elif action == 'cover':
        check(owner or available(db, kind), '问卷未开放', 404)
        row = db.execute('SELECT cover FROM distribution WHERE kind=?', (kind,)).fetchone()
        h.reply(row[0] if row and row[0] else default_cover(), mime='image/png')
    else:
        check(available(db, kind), '问卷未开放', 423)
        if action == 'wx-config':
            h.rate('wx-config', 80)
            h.reply(wx_config(db, kind, body.get('url')))
        else:
            h.rate('delivery', 600)
            event = body.get('event')
            check(event in ('open', 'start'))
            if not re.search(r'bot|preview|spider|crawler|prefetch', h.headers.get('User-Agent', ''), re.I):
                record(db, kind, body, event)
                db.commit()
            h.reply({})
    return True
