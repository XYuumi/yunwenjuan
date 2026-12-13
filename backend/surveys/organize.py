"""Owner-only survey classification. The original studio_items remain authoritative."""
import json

from backend.collaboration import teams
from backend.platform import operations
from backend.surveys import studio
from backend.surveys.models import check, valid_text


def init(db):
    db.executescript("""
        CREATE TABLE IF NOT EXISTS studio_labels(
            owner TEXT NOT NULL, field TEXT NOT NULL, value TEXT NOT NULL,
            PRIMARY KEY(owner,field,value));
        CREATE TRIGGER IF NOT EXISTS studio_labels_rename AFTER UPDATE OF name ON users BEGIN
            UPDATE studio_labels SET owner=new.name WHERE owner=old.name;
        END;
        CREATE TRIGGER IF NOT EXISTS studio_labels_cleanup AFTER DELETE ON users BEGIN
            DELETE FROM studio_labels WHERE owner=old.name;
        END;
    """)


def summary(db,user,admin):
    result=studio.summary(db,user,admin)
    if not user or admin:
        return result
    labels={'folder':set(),'tags':set()}
    for field,value in db.execute('SELECT field,value FROM studio_labels WHERE owner=?',(user,)):
        labels[field].add(value)
    for item in result['items'].values():
        if item['folder']:
            labels['folder'].add(item['folder'])
        labels['tags'].update(item['tags'])
    result['labels']={field:sorted(names) for field,names in labels.items()}
    return result


def label(field,value):
    check(field in ('folder','tags') and type(value) is str)
    value=value.strip()
    check(valid_text(value,24 if field=='folder' else 12) and '\n' not in value and '\r' not in value)
    if field=='tags':
        check(not set(value).intersection(',，、'))
    return value


def remember(db,user,field,value):
    db.execute('INSERT OR IGNORE INTO studio_labels VALUES(?,?,?)',(user,field,value))


def update(db,user,kind,m):
    # Upsert the classification only. Never modify a survey's archive state.
    db.execute("""INSERT INTO studio_items(kind,owner,folder,tags,pinned) VALUES(?,?,?,?,?)
                  ON CONFLICT(kind) DO UPDATE SET folder=excluded.folder,tags=excluded.tags,
                  pinned=excluded.pinned WHERE studio_items.owner=excluded.owner""",
               (kind,user,m['folder'],json.dumps(m['tags'],ensure_ascii=False),int(m['pinned'])))


def manage(db,user,action,body,state):
    field=body.get('field')
    check(field in ('folder','tags'))
    old=label(field,body.get('old')) if action!='create' else ''
    new=label(field,body.get('value')) if action!='delete' else ''
    names=state['labels'][field]
    check(not old or old in names,'内容已更新，请刷新重试',409)
    check(not new or new not in names,'名称已存在',409)
    check(action!='create' or len(names)<500,'分类数量已达上限')
    if old:
        db.execute('DELETE FROM studio_labels WHERE owner=? AND field=? AND value=?',(user,field,old))
    if new:
        remember(db,user,field,new)
    count=0
    if old:
        for kind,m in state['items'].items():
            if field=='folder' and m['folder']==old:
                m['folder']=new
            elif field=='tags' and old in m['tags']:
                m['tags']=[new if t==old else t for t in m['tags'] if t!=old or new]
            else:
                continue
            update(db,user,kind,m)
            count+=1
    return count


def batch(db,user,action,body,state):
    kinds=body.get('kinds')
    check(type(kinds) is list and 1<=len(kinds)<=500 and all(type(k) is str for k in kinds)
          and len(set(kinds))==len(kinds))
    owned={k for k, in db.execute('SELECT kind FROM published WHERE owner=?',(user,))}
    check(owned.issuperset(kinds),'需要问卷管理权限',403)
    check(not any(state['items'].get(k,{}).get('trashed') for k in kinds),'问卷状态已变更，请刷新',409)
    if action=='move':
        folder='' if body.get('value')=='' else label('folder',body.get('value'))
        if folder:
            remember(db,user,'folder',folder)
    elif action in ('add','remove'):
        values=body.get('values')
        check(type(values) is list and 1<=len(values)<=8)
        tags=list(dict.fromkeys(label('tags',t) for t in values))
        if action=='add':
            for tag in tags:
                remember(db,user,'tags',tag)
    for kind in kinds:
        m=state['items'].get(kind,dict(folder='',tags=[],pinned=False))
        if action=='move':
            m['folder']=folder
        elif action=='add':
            m['tags']=list(dict.fromkeys(m['tags']+tags))
            check(len(m['tags'])<=8,'最多 8 个标签，每个 1 至 12 个字符')
        elif action=='remove':
            m['tags']=[t for t in m['tags'] if t not in tags]
        else:
            m['pinned']=action=='pin'
        update(db,user,kind,m)
    return len(kinds)


def handle(h,db,path,body,user,admin,post):
    if path!='/api/organize':
        return False
    check(user,'请先登录',401)
    check(post and not admin and body.get('user')==user,'仅限普通用户操作',403)
    action=body.get('action')
    check(action in ('create','rename','delete','move','add','remove','pin','unpin'))
    h.rate('organize',60)
    with db:
        db.execute('BEGIN IMMEDIATE')
        check(teams.enabled(db,user),'仅限普通用户操作',403)
        state=summary(db,user,admin)
        method=manage if action in ('create','rename','delete') else batch
        count=method(db,user,action,body,state)
        operations.log(db,user,'整理问卷',action,str(count))
        result=summary(db,user,admin)
    h.reply(dict(items=result['items'],labels=result['labels']))
    return True
