"""Response ownership, edit receipts and optimistic revisions.

The first answer id, token, channel, submission time and details remain stable.
Only the current answer is counted. Do not infer identities for legacy rows.
"""
import hashlib
import hmac
import json
import secrets
import re
import time
import os
from backend.surveys.models import check
from backend.surveys.collection import fingerprint


def init(db):
    db.executescript("""
    CREATE TABLE IF NOT EXISTS response_modes(
        kind TEXT PRIMARY KEY, mode TEXT NOT NULL CHECK(mode IN ('repeat','once','edit')),
        identity TEXT NOT NULL CHECK(identity IN ('browser','account'))
    );
    CREATE TABLE IF NOT EXISTS respondent_ids(
        name TEXT PRIMARY KEY, marker TEXT NOT NULL UNIQUE
    );
    CREATE TRIGGER IF NOT EXISTS respondent_rename AFTER UPDATE OF name ON users BEGIN
        UPDATE respondent_ids SET name=new.name WHERE name=old.name;
    END;
    CREATE TRIGGER IF NOT EXISTS respondent_forget AFTER DELETE ON users BEGIN
        DELETE FROM respondent_ids WHERE name=old.name;
    END;
    CREATE TABLE IF NOT EXISTS response_links(
        answer INTEGER PRIMARY KEY, kind TEXT NOT NULL, participant TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 1
    );
    CREATE INDEX IF NOT EXISTS response_lookup ON response_links(kind,participant,answer);
    CREATE TABLE IF NOT EXISTS response_edits(
        token TEXT PRIMARY KEY, answer INTEGER NOT NULL, revision INTEGER NOT NULL, modified TEXT NOT NULL,
        ip TEXT NOT NULL, started TEXT NOT NULL, duration INTEGER NOT NULL, proof TEXT NOT NULL,
        UNIQUE(answer,revision)
    );
    """)


def mode(db,kind):
    row=db.execute('SELECT mode FROM response_modes WHERE kind=?',(kind,)).fetchone()
    return row[0] if row else 'repeat'


def identity(db,kind):
    row=db.execute('SELECT identity FROM response_modes WHERE kind=?',(kind,)).fetchone()
    return row[0] if row else 'browser'


def effective_identity(db,kind):
    restricted=db.execute("SELECT 1 FROM fill_rules WHERE kind=? AND (maximum>0 OR users!='[]')",(kind,)).fetchone()
    return 'account' if restricted else identity(db,kind)


def respondent(h,db,kind,policy,user,cookies,post):
    if policy=='repeat' or effective_identity(db,kind)!='browser':
        return user,''
    # A random host-only bearer cookie, never derived from device characteristics or an IP.
    secret=db.execute('SELECT secret FROM config').fetchone()[0].encode()
    def mac(value):
        return hmac.new(secret,value.encode(),'sha256').hexdigest()
    name='__Host-wj_visit' if os.getenv('SURVEY_SECURE_COOKIE')=='1' else 'wj_visit'
    raw=cookies[name].value if name in cookies else ''
    now=int(time.time())
    valid=re.fullmatch(r'([a-f0-9]{64})\.([0-9]{10})\.([a-f0-9]{64})',raw)
    if valid and int(valid[2])>now and hmac.compare_digest(valid[3],mac('visit:'+valid[1]+'.'+valid[2])):
        nonce=valid[1]
    else:
        check(not post,'没有找到填写凭证，请允许本站 Cookie 后重新打开问卷。',403)
        nonce=secrets.token_hex(32)
        payload=nonce+'.'+str(now+31536000)
        h.cookie=name+'='+payload+'.'+mac('visit:'+payload)+'; Path=/; Max-Age=31536000; HttpOnly; SameSite=Lax'
    marker=mac('response:'+kind+':'+nonce)
    return ('browser',marker),mac('resume:'+marker)


def configure(db,kind,choice,source):
    check(choice in ('repeat','once','edit'),'请选择有效的填写规则')
    check(source in ('account','browser'),'请选择有效的识别方式')
    db.execute('INSERT OR REPLACE INTO response_modes VALUES(?,?,?)',(kind,choice,source))


def participant(db,kind,user,create=False):
    if isinstance(user,tuple):return user[1]
    if not user or user=='admin':
        return ''
    if create:
        db.execute('INSERT OR IGNORE INTO respondent_ids VALUES(?,?)',(user,secrets.token_hex(32)))
    row=db.execute('SELECT marker FROM respondent_ids WHERE name=?',(user,)).fetchone()
    return hmac.new(row[0].encode(),kind.encode(),'sha256').hexdigest() if row else ''


def latest(db,kind,user):
    key=participant(db,kind,user)
    if not key:return None
    return db.execute("""SELECT r.answer,r.revision,a.created,a.content,a.token,e.modified
          FROM response_links r JOIN answers a ON r.answer=a.id AND r.kind=a.kind
          LEFT JOIN response_edits e ON r.answer=e.answer AND r.revision=e.revision
          WHERE r.kind=? AND participant=? ORDER BY r.answer DESC LIMIT 1""",(kind,key)).fetchone()


def previous(row,schema):
    if not row:return None
    private={q['id'] for s in schema['steps'] for q in s['questions'] if q['kind'] in ('signature','file')}
    data=json.loads(row['content'])
    removed=[key for key in data if key in private]
    for key in removed:del data[key]
    result=dict(answers=data,revision=row['revision'],submitted=row['created'],modified=row['modified'] or row['created'],reenter=removed)
    if schema.get('shuffleQuestions') or any(q.get('shuffleOptions') for s in schema['steps'] for q in s['questions']):
        # Reopen the first submission's layout without exposing the receipt token.
        # Mirrors logic119.random's 32-bit FNV-1a initialization on ASCII tokens.
        seed=2166136261
        for char in row['token']:
            seed=((seed^ord(char))*16777619)&0xffffffff
        result['orderSeed']=seed
    return result


def signing_key(base,policy,user,row):
    if policy=='repeat':return base
    # A form opened by one user or on a different revision cannot replace this response.
    return base+json.dumps([policy,user,row['answer'] if row else 0,row['revision'] if row else 0])


def link(db,kind,user,answer):
    key=participant(db,kind,user,True)
    if key:
        db.execute('INSERT INTO response_links(answer,kind,participant) VALUES(?,?,?)',(answer,kind,key))


def record_edit(db,row,body,ip,when,seconds):
    answer=row['answer']
    revision=row['revision']+1
    # The first submission's retry proof must continue to match its original payload.
    if revision==2:
        db.execute('INSERT OR IGNORE INTO upload_proofs VALUES(?,?)',(row['token'],fingerprint(json.loads(row['content']))))
    db.execute('DELETE FROM binaries WHERE answer=?',(answer,))
    changed=db.execute('UPDATE response_links SET revision=? WHERE answer=? AND revision=?',(revision,answer,revision-1))
    check(changed.rowcount==1,'答卷已更新，请重新打开问卷。',409)
    db.execute('INSERT INTO response_edits VALUES(?,?,?,?,?,?,?,?)',
               (body['token'],answer,revision,when.isoformat(timespec='seconds'),ip,body['started'],seconds,fingerprint(body['answers'])))


def edit_receipt(db,token):
    return db.execute("""SELECT a.kind,e.proof FROM response_edits e JOIN answers a ON e.answer=a.id
                         WHERE e.token=?""",(token,)).fetchone()


def changes(db,kind):
    rows=db.execute("""SELECT e.* FROM response_edits e JOIN response_links r
        ON e.answer=r.answer AND e.revision=r.revision WHERE r.kind=?""",(kind,))
    def stamp(v):return v[:19].replace('T',' ')
    return {r['answer']:dict(revision=r['revision'],modified=stamp(r['modified']),ip=r['ip'],
            started=stamp(r['started']),duration=r['duration']) for r in rows}
