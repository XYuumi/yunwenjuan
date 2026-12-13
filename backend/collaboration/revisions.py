"""Versioned custom surveys. Published snapshots never contain answers or credentials."""
import json
import re
import secrets

from backend.surveys import distribute
from backend.surveys import studio
from backend.surveys.models import check, Problem


def init(db):
    db.executescript("""
        CREATE TABLE IF NOT EXISTS revision_snapshots (
            id INTEGER PRIMARY KEY, kind TEXT NOT NULL, rev TEXT NOT NULL,
            author TEXT NOT NULL, created TEXT NOT NULL, schema TEXT NOT NULL,
            UNIQUE(kind,rev)
        );
        CREATE INDEX IF NOT EXISTS revision_list ON revision_snapshots(kind,id);
        CREATE TABLE IF NOT EXISTS revision_edits (
            kind TEXT PRIMARY KEY, rev TEXT NOT NULL, author TEXT NOT NULL
        );
        CREATE TRIGGER IF NOT EXISTS revision_rename AFTER UPDATE OF name ON users
        BEGIN
            UPDATE revision_edits SET author=new.name WHERE author=old.name;
            UPDATE revision_snapshots SET author=new.name WHERE author=old.name;
        END;
    """)


def version(db,kind):
    row=db.execute('SELECT rev FROM studio_versions WHERE kind=?',(kind,)).fetchone()
    return row[0] if row else ''


def access(db,user,kind,project,permission='edit'):
    check(type(kind)==str and re.fullmatch('q[0-9a-f]{16}',kind),'无权编辑此问卷',403)
    record=db.execute('SELECT owner FROM published WHERE kind=?',(kind,)).fetchone()
    check(record and not studio.trashed(db,kind),'无权编辑此问卷',403)
    if record[0]!=user:
        from backend.collaboration import teams
        check(type(project)==int and project>0,'无权编辑此问卷',403)
        check(teams.authorize(db,user,project,kind,permission)==record[0],'无权编辑此问卷',403)
    return record[0]


def active(db,kind,owner):
    return db.execute("""SELECT d.rev,d.updated,coalesce(e.author,d.owner) FROM studio_drafts d
                         LEFT JOIN revision_edits e ON e.kind=? AND e.rev=d.rev
                         WHERE d.owner=? AND d.key=?""",(kind,owner,'edit-'+kind)).fetchone()


def log(db,actor,owner,project,event,kind):
    if actor!=owner:
        from backend.collaboration import teams
        teams.log(db,project,actor,event,kind)


def verify(db,actor,owner,kind,body,rev):
    # Run before any changes in the caller's write transaction. Only the conflict
    # notification is committed on failure, never a partial save or publication.
    row=active(db,kind,owner)
    if body.get('editVersion')==version(db,kind) and rev==(row[0] if row else ''):
        return
    if actor!=owner:
        from backend.collaboration import teams
        project=body['project']
        teams.log(db,project,actor,'编辑冲突',kind)
        teams.notify(db,project,owner,actor,'编辑冲突')
        db.commit()
    raise Problem(409,'云端草稿已变更')


def snapshot(db,kind,user,rev,schema):
    db.execute("""INSERT OR IGNORE INTO revision_snapshots(kind,rev,author,created,schema)
                  VALUES (?,?,?,?,?)""",(kind,rev,user,studio.stamp(),json.dumps(schema,ensure_ascii=False)))
    # Keep bounded history even for forms containing many embedded photos.
    db.execute("""DELETE FROM revision_snapshots WHERE kind=? AND id NOT IN
                  (SELECT id FROM revision_snapshots WHERE kind=? ORDER BY id DESC LIMIT 20)""",(kind,kind))


def capture_existing(db,kind,owner):
    rev=version(db,kind)
    if not db.execute('SELECT 1 FROM revision_snapshots WHERE kind=? AND rev=?',(kind,rev)).fetchone():
        raw=db.execute('SELECT schema FROM published WHERE kind=?',(kind,)).fetchone()[0]
        snapshot(db,kind,owner,rev,json.loads(raw))
        # A pre-upgrade survey has no recorded revision actor or release timestamp.
        db.execute("UPDATE revision_snapshots SET author='',created='' WHERE kind=? AND rev=?",(kind,rev))


def before_publish(db,user,kind,body):
    project=body.get('project')
    owner=access(db,user,kind,project,'publish')
    if owner!=user:
        # The publish grant covers the document only. Keep collection controls
        # current even when the owner changed them while this editor was open.
        body.pop('publishSettings',None)
    draft=body.get('draft')
    check(draft is None or type(draft)==dict)
    verify(db,user,owner,kind,body,draft.get('rev') if draft is not None else '')
    capture_existing(db,kind,owner)
    log(db,user,owner,project,'发布问卷',kind)
    return owner==user


def as_draft(schema):
    questions=[]
    for q in schema['steps'][0]['questions']:
        item={**q,'uid':int(q['id'])}
        if 'when' in q:
            rules=q['when'].get('rules',[q['when']])
            item.update(source=int(rules[0]['id']),value=rules[0]['value'])
            if len(rules)>1:
                item.update(match=q['when']['match'],extraRules=[
                    dict(source=int(r['id']),value=r['value']) for r in rules[1:]])
        if 'jump' in q:
            item.update(jumpTo=int(q['jump']['to']),jumpValue=q['jump']['value'])
        questions.append(item)
    return dict(title=schema['title'],intro=schema['intro'],theme=schema['theme'],questions=questions,**{k:schema[k] for k in ('design','shuffleQuestions') if k in schema})


def shared_content(doc):
    check(type(doc)==dict and type(doc.get('questions'))==list,'草稿题目格式错误')
    ids=[q.get('uid') if type(q)==dict else None for q in doc['questions']]
    check(all(type(i)==int and 0<i<=10**9 for i in ids) and len(set(ids))==len(ids),'草稿题目格式错误')
    return {k:doc[k] for k in ('title','intro','theme','design','questions','shuffleQuestions') if k in doc}


def handle(h,db,path,body,user,admin,post):
    if path!='/api/revisions':
        return False
    check(user,'请先登录',401)
    check(post and not admin and body.get('user',user)==user,'需要问卷管理权限',403)
    action=body.get('action')
    check(action in ('open','history','restore'))
    kind,project=body.get('kind'),body.get('project')
    db.execute('BEGIN' if action=='open' else 'BEGIN IMMEDIATE')
    owner=access(db,user,kind,project)
    shared=user!=owner
    can_publish=True
    if shared:
        try:
            access(db,user,kind,project,'publish')
        except Problem:
            can_publish=False
    locked=bool(db.execute('SELECT 1 FROM answers WHERE kind=? LIMIT 1',(kind,)).fetchone())
    row=active(db,kind,owner)
    latest=db.execute('SELECT author,created FROM revision_snapshots WHERE kind=? ORDER BY id DESC LIMIT 1',(kind,)).fetchone()
    result=dict(editVersion=version(db,kind),rev=row[0] if row else '',locked=locked,
                author=row[2] if row else latest[0] if latest else '',
                date=row[1] if row else latest[1] if latest else '',
                shared=shared,canPublish=can_publish,canCopy=not shared or not distribute.guards(db,kind)['noCopy'])
    if action=='open':
        raw=db.execute('SELECT schema FROM published WHERE kind=?',(kind,)).fetchone()[0]
        quota,end=db.execute('SELECT coalesce(quota,0),deadline FROM forms LEFT JOIN controls USING(kind) WHERE kind=?',(kind,)).fetchone()
        result.update(schema=json.loads(raw),settings={} if shared else dict(quota=quota,deadline=end,**distribute.schedule(db,kind)))
        if row:
            result['content']=json.loads(db.execute('SELECT content FROM studio_drafts WHERE owner=? AND key=?',
                                                     (owner,'edit-'+kind)).fetchone()[0])
            if shared:
                result['content']=shared_content(result['content'])
    elif action=='history':
        capture_existing(db,kind,owner)
        result['items']=[]
        for uid,rev,author,date,raw in db.execute("""SELECT id,rev,author,created,schema FROM revision_snapshots
                                                   WHERE kind=? ORDER BY id DESC LIMIT 20""",(kind,)):
            schema=json.loads(raw)
            result['items'].append(dict(id=uid,author=author,date=date,current=rev==result['editVersion'],
                                        title=schema['title'],count=schema['total']))
    else:
        uid=body.get('id')
        check(type(uid)==int)
        verify(db,user,owner,kind,body,body.get('rev'))
        item=db.execute('SELECT schema FROM revision_snapshots WHERE kind=? AND id=?',(kind,uid)).fetchone()
        check(item,'版本不存在',404)
        copy=body.get('copy') is True
        check(not locked or copy,'已产生答卷，请复制为新问卷后编辑',409)
        check(not copy or result['canCopy'],'禁止复制',403)
        doc=as_draft(json.loads(item[0]))
        key='d-'+secrets.token_hex(8) if copy else 'edit-'+kind
        saved=studio.save_draft(db,user if copy else owner,key,
                               dict(content=doc,editVersion=result['editVersion'],rev='' if copy else result['rev']))
        if not copy:
            db.execute('INSERT OR REPLACE INTO revision_edits VALUES(?,?,?)',(kind,saved['rev'],user))
        log(db,user,owner,project,'恢复草稿',kind)
        result=dict(key=key,rev=saved['rev'])
    db.commit()
    h.reply(result)
    return True
