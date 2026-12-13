"""Per-owner organization and optimistic locking for unpublished surveys."""
from datetime import datetime, timedelta, timezone
import json
import re
import secrets

from backend.surveys.models import check, valid_text, TYPES


def init(db):
    db.executescript("""
        CREATE TABLE IF NOT EXISTS studio_items(
            kind TEXT PRIMARY KEY, owner TEXT NOT NULL, folder TEXT DEFAULT '',
            tags TEXT DEFAULT '[]', pinned INTEGER DEFAULT 0, archived TEXT DEFAULT ''
        );
        CREATE TABLE IF NOT EXISTS studio_drafts(
            owner TEXT NOT NULL, key TEXT NOT NULL, rev TEXT NOT NULL,
            title TEXT, count INTEGER, updated TEXT, content TEXT,
            PRIMARY KEY(owner,key)
        );
        CREATE TABLE IF NOT EXISTS studio_versions(kind TEXT PRIMARY KEY,rev TEXT NOT NULL);
        CREATE TRIGGER IF NOT EXISTS studio_user_rename AFTER UPDATE OF name ON users
        BEGIN
            UPDATE studio_items SET owner=new.name WHERE owner=old.name;
            UPDATE studio_drafts SET owner=new.name WHERE owner=old.name;
        END;
        CREATE TRIGGER IF NOT EXISTS studio_transfer AFTER UPDATE OF owner ON published
        WHEN old.owner<>new.owner AND EXISTS (SELECT 1 FROM users WHERE name=old.owner)
        BEGIN
            DELETE FROM studio_items WHERE kind=old.kind AND owner=old.owner;
            UPDATE studio_drafts SET key='d-'||lower(hex(randomblob(8)))
                WHERE owner=old.owner AND key='edit-'||old.kind;
        END;
    """)


def stamp():
    return datetime.now(timezone(timedelta(hours=8))).isoformat(timespec='seconds')


def trashed(db,kind):
    return bool(db.execute("SELECT 1 FROM studio_items WHERE kind=? AND archived<>''",(kind,)).fetchone())


def summary(db,user,admin):
    if not user or admin:
        return {}
    items={}
    for kind,folder,tags,pinned,archived in db.execute(
            'SELECT kind,folder,tags,pinned,archived FROM studio_items JOIN published USING(kind,owner) WHERE owner=?',(user,)):
        items[kind]=dict(folder=folder,tags=json.loads(tags),pinned=bool(pinned),trashed=archived)
    drafts=[]
    for key,title,count,updated,rev in db.execute(
            'SELECT key,title,count,updated,rev FROM studio_drafts WHERE owner=? ORDER BY updated DESC,rowid DESC',(user,)):
        href='/create?'+('edit='+key[5:] if key.startswith('edit-') else 'draft='+key)
        drafts.append(dict(key=key,title=title or '未命名问卷',count=count,date=updated,href=href,rev=rev))
    versions=dict(db.execute('SELECT kind,rev FROM studio_versions JOIN published USING(kind) WHERE owner=?',(user,)))
    return dict(items=items,drafts=drafts,versions=versions)


def verify_version(db,kind,body):
    if 'editVersion' not in body:
        return
    row=db.execute('SELECT rev FROM studio_versions WHERE kind=?',(kind,)).fetchone()
    check(body['editVersion']==(row[0] if row else ''),'已有新版本发布，请刷新后重新编辑',409)


def draft_key(body):
    key=body.get('key')
    check(isinstance(key,str) and re.fullmatch(r'(?:edit-q|d-)[0-9a-f]{16}',key),'草稿编号无效')
    return key


def remove_draft(db,user,key,rev):
    check(isinstance(rev,str))
    result=db.execute('DELETE FROM studio_drafts WHERE owner=? AND key=? AND rev=?',(user,key,rev))
    check(result.rowcount,'草稿已变更，请重新打开后再操作',409)


def on_publish(db,user,kind,body,schema):
    from backend.collaboration import revisions
    check(body.get('studioUser',user)==user,'账号已变更，请重新登录',403)
    check(not trashed(db,kind),'请先从回收站恢复问卷',409)
    if body.get('edit'):
        verify_version(db,kind,body)
    rev=secrets.token_hex(12)
    db.execute('INSERT OR REPLACE INTO studio_versions VALUES (?,?)',(kind,rev))
    draft=body.get('draft')
    if draft is not None:
        check(type(draft)==dict)
        key=draft_key(draft)
        check(key=='edit-'+kind if body.get('edit') else key.startswith('d-'))
        owner=db.execute('SELECT owner FROM published WHERE kind=?',(kind,)).fetchone()[0]
        remove_draft(db,owner,key,draft.get('rev'))
    revisions.snapshot(db,kind,user,rev,schema)
    settings=body.get('publishSettings')
    if settings is not None:
        check(type(settings)==dict)
        quota,end=settings.get('quota'),settings.get('deadline')
        check(type(quota)==int and 0<=quota<=1000000,'在线答卷上限无效')
        check(type(end)==str)
        if end:
            try:
                check(datetime.strptime(end,'%Y-%m-%dT%H:%M').strftime('%Y-%m-%dT%H:%M')==end)
            except ValueError:
                check(False,'截止时间无效')
            start=body.get('opensAt') or ''
            check(isinstance(start,str) and start<end,'开放时间须早于截止时间')
        db.execute('UPDATE forms SET deadline=? WHERE kind=?',(end,kind))
        db.execute('UPDATE controls SET quota=? WHERE kind=?',(quota,kind))


def save_draft(db,user,key,body):
    if key.startswith('edit-'):
        verify_version(db,key[5:],body)
    doc=body.get('content')
    check(type(doc)==dict and type(doc.get('title'))==str and type(doc.get('questions'))==list)
    check(len(doc['title'])<=96 and len(doc['questions'])<=30 and all(
        type(q)==dict and type(q.get('kind'))==str and q['kind'] in TYPES for q in doc['questions']))
    data=json.dumps(doc,ensure_ascii=False,separators=(',',':'))
    check(len(data.encode('utf-8'))<5*1024*1024,'草稿过大，请精简内容')
    prev=db.execute('SELECT rev FROM studio_drafts WHERE owner=? AND key=?',(user,key)).fetchone()
    check((prev[0] if prev else '')==body.get('rev'),'云端草稿已变更',409)
    if not prev:
        check(db.execute('SELECT count(*) FROM studio_drafts WHERE owner=?',(user,)).fetchone()[0]<100,
              '已达到 100 份草稿上限，请先整理草稿')
    rev=secrets.token_hex(12)
    db.execute('INSERT OR REPLACE INTO studio_drafts VALUES (?,?,?,?,?,?,?)',
               (user,key,rev,doc['title'].strip(),len(doc['questions']),stamp(),data))
    return dict(rev=rev)


def handle(h,db,path,body,user,admin,post):
    if path not in {'/api/studio/'+action for action in ('load','save','discard','organize','trash','restore')}:
        return False
    check(user,'请先登录',401)
    check(not admin and post,'仅限普通用户操作',403)
    check(body.get('user',user)==user,'账号已变更，请重新登录',403)
    action=path[len('/api/studio/'):]
    result={}
    if action!='load':
        db.execute('BEGIN IMMEDIATE')
        check(db.execute('SELECT 1 FROM users WHERE name=?',(user,)).fetchone(),'账号有变更，请重新登录',401)
    if action in ('load','save','discard'):
        key=draft_key(body)
        editing=key.startswith('edit-')
        owner=user
        if editing and action!='discard':
            from backend.collaboration import revisions
            kind=key[5:]
            owner=revisions.access(db,user,kind,body.get('project'))
            if action=='save':
                check(not db.execute('SELECT 1 FROM answers WHERE kind=? LIMIT 1',(kind,)).fetchone(),
                      '已产生答卷，请复制为新问卷后编辑',409)
                revisions.verify(db,user,owner,kind,body,body.get('rev'))
        if action=='load':
            row=db.execute('SELECT rev,content FROM studio_drafts WHERE owner=? AND key=?',(owner,key)).fetchone()
            result=dict(rev=row[0],content=json.loads(row[1])) if row else {}
            if row and owner!=user:
                result['content']=revisions.shared_content(result['content'])
        elif action=='discard':
            remove_draft(db,user,key,body.get('rev'))
        else:
            if editing and user!=owner:
                body['content']=revisions.shared_content(body.get('content'))
            result=save_draft(db,owner,key,body)
            if editing:
                db.execute('INSERT OR REPLACE INTO revision_edits VALUES(?,?,?)',(kind,result['rev'],user))
                revisions.log(db,user,owner,body.get('project'),'编辑草稿',kind)
    elif action in ('organize','trash','restore'):
        kind=body.get('kind')
        check(type(kind)==str and db.execute('SELECT 1 FROM published WHERE owner=? AND kind=?',(user,kind)).fetchone(),
              '需要问卷管理权限',403)
        db.execute('INSERT OR IGNORE INTO studio_items (kind,owner) VALUES (?,?)',(kind,user))
        if action=='organize':
            folder,tags,pinned=body.get('folder'),body.get('tags'),body.get('pinned')
            check(type(folder)==str and type(tags)==list and type(pinned)==bool)
            folder=folder.strip()
            check(not folder or valid_text(folder,24),'文件夹名称最多 24 个字符')
            check(len(tags)<=8 and all(valid_text(t,12) for t in tags),'最多 8 个标签，每个 1 至 12 个字符')
            tags=list(dict.fromkeys(t.strip() for t in tags))
            db.execute('UPDATE studio_items SET owner=?, folder=?, tags=?, pinned=? WHERE kind=?',
                       (user,folder,json.dumps(tags,ensure_ascii=False),int(pinned),kind))
        else:
            check(kind not in ('tourist','operator'),'原始问卷受保护，不能移入回收站',403)
            check(trashed(db,kind)==(action=='restore'),'问卷状态已变更，请刷新',409)
            db.execute('UPDATE studio_items SET owner=?, archived=? WHERE kind=?',(user,stamp() if action=='trash' else '',kind))
    db.commit()
    h.reply(result)
    return True
