"""Project membership, scoped permissions and revocable online report views."""
import json
import re
import secrets
from datetime import datetime, timedelta, date

from backend.reporting import history_import
from backend.platform import identity
from backend.reporting import insights
from backend.platform import operations
from backend.reporting import stats
from backend.surveys import studio
from backend.surveys.models import check, valid_text
from backend.surveys.survey import META, SCHEMA
from backend.reporting.workbook import custom_export

FLAGS = ('edit', 'publish', 'stats', 'individual', 'text', 'ip', 'export')
DENIED = '无权访问此项目'
FORBIDDEN = '无权执行此操作'
EXPIRED = '邀请已失效'
INVALID_FILTER = '筛选方案已失效'
FILTER_SCOPE = '只支持按客观题和提交日期共享筛选'


def init(db):
    db.executescript("""
    CREATE TABLE IF NOT EXISTS team_projects(
        id INTEGER PRIMARY KEY AUTOINCREMENT, owner TEXT NOT NULL, name TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS team_owner ON team_projects(owner);
    CREATE TABLE IF NOT EXISTS team_members(
        id INTEGER PRIMARY KEY AUTOINCREMENT, project INTEGER NOT NULL,
        user TEXT NOT NULL, label TEXT NOT NULL, role TEXT NOT NULL, flags TEXT NOT NULL,
        expires TEXT NOT NULL, token TEXT NOT NULL, reminder INTEGER NOT NULL DEFAULT 0,
        UNIQUE(project,user));
    CREATE INDEX IF NOT EXISTS team_user ON team_members(user,project);
    CREATE TABLE IF NOT EXISTS team_forms(
        project INTEGER, kind TEXT, PRIMARY KEY(project,kind));
    CREATE INDEX IF NOT EXISTS team_by_form ON team_forms(kind);
    CREATE TABLE IF NOT EXISTS team_events(
        id INTEGER PRIMARY KEY AUTOINCREMENT, project INTEGER NOT NULL,
        actor TEXT NOT NULL, event TEXT NOT NULL, kind TEXT NOT NULL,
        target TEXT NOT NULL, created TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS team_activity ON team_events(project,id);
    CREATE TABLE IF NOT EXISTS team_notices(
        id INTEGER PRIMARY KEY AUTOINCREMENT, project INTEGER NOT NULL, recipient TEXT NOT NULL,
        actor TEXT NOT NULL, event TEXT NOT NULL, created TEXT NOT NULL, seen INTEGER DEFAULT 0);
    CREATE INDEX IF NOT EXISTS team_inbox ON team_notices(recipient,seen,id);
    CREATE TABLE IF NOT EXISTS team_threads(
        id INTEGER PRIMARY KEY AUTOINCREMENT, project INTEGER NOT NULL, kind TEXT NOT NULL,
        author TEXT NOT NULL, content TEXT NOT NULL, assignee TEXT NOT NULL,
        done INTEGER NOT NULL DEFAULT 0, version INTEGER NOT NULL DEFAULT 1,
        created TEXT NOT NULL, changed TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS team_threads_by_form ON team_threads(project,kind,id);
    CREATE TABLE IF NOT EXISTS team_notice_refs(
        notice INTEGER PRIMARY KEY, thread INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS team_notice_thread ON team_notice_refs(thread);
    CREATE TRIGGER IF NOT EXISTS team_thread_rename AFTER UPDATE OF name ON users BEGIN
        UPDATE team_threads SET author=new.name WHERE author=old.name;
        UPDATE team_threads SET assignee=new.name WHERE assignee=old.name;
    END;
    CREATE TRIGGER IF NOT EXISTS team_thread_cleanup AFTER DELETE ON published BEGIN
        DELETE FROM team_notice_refs WHERE thread IN (SELECT id FROM team_threads WHERE kind=old.kind);
        DELETE FROM team_threads WHERE kind=old.kind;
    END;
    CREATE TABLE IF NOT EXISTS team_filters(
        id INTEGER PRIMARY KEY AUTOINCREMENT, project INTEGER, kind TEXT, author TEXT,
        name TEXT, payload TEXT, UNIQUE(project,kind,author,name));
    CREATE TRIGGER IF NOT EXISTS team_rename AFTER UPDATE OF name ON users BEGIN
        UPDATE team_projects SET owner=new.name WHERE owner=old.name;
        UPDATE team_members SET user=new.name WHERE user=old.name;
        UPDATE team_notices SET recipient=new.name WHERE recipient=old.name;
        UPDATE team_filters SET author=new.name WHERE author=old.name;
        UPDATE team_events SET actor=new.name WHERE actor=old.name;
        UPDATE team_notices SET actor=new.name WHERE actor=old.name;
    END;
    CREATE TRIGGER IF NOT EXISTS team_detach AFTER DELETE ON published BEGIN
        DELETE FROM team_forms WHERE kind=old.kind;
    END;
    CREATE TRIGGER IF NOT EXISTS team_transfer AFTER UPDATE OF owner ON published
    WHEN old.owner<>new.owner AND EXISTS(SELECT 1 FROM users WHERE name=old.owner) BEGIN
        DELETE FROM team_forms WHERE kind=old.kind;
    END;
    CREATE TRIGGER IF NOT EXISTS team_forget_filters AFTER DELETE ON team_forms BEGIN
        DELETE FROM team_filters WHERE project=old.project AND kind=old.kind;
    END;
    """)


def log(db, project, user, event, kind='', target=''):
    if event!='导出 PDF':
        operations.log(db,user,event,kind or str(project))
    db.execute('INSERT INTO team_events(project,actor,event,kind,target,created) VALUES(?,?,?,?,?,?)',
               (project,user,event,kind,target,operations.date()))


def notify(db, project, recipient, actor, event):
    return db.execute('INSERT INTO team_notices(project,recipient,actor,event,created) VALUES(?,?,?,?,?)',
               (project,recipient,actor,event,operations.date())).lastrowid


def enabled(db,user):
    return user!='admin' and db.execute(
        'SELECT 1 FROM users LEFT JOIN disabled d USING(name) WHERE users.name=? AND d.name IS NULL',
        (user,)).fetchone()


def check_id(value):
    check(type(value) is int and 0<value<2**63)
    return value


def state(row,now):
    if row['expires'] and row['expires']<=now:
        return 'expired'
    return 'pending' if row['token'] else 'active'


def reminders(db,user):
    # Lazy reminders do not depend on a cron worker. Claiming the transition
    # atomically prevents duplicate notices when two tabs refresh together.
    now=datetime.now(operations.TZ)
    cutoff=(now+timedelta(hours=24)).strftime('%Y-%m-%d %H:%M')
    rows=db.execute("""SELECT m.*,p.owner FROM team_members m JOIN team_projects p ON p.id=m.project
        WHERE m.expires<>'' AND m.expires<=? AND m.reminder<2 AND (m.user=? OR p.owner=?)""",
        (cutoff,user,user)).fetchall()
    for r in rows:
        level=2 if state(r,now.strftime('%Y-%m-%d %H:%M'))=='expired' else 1
        if r['reminder']>=level:
            continue
        if db.execute('UPDATE team_members SET reminder=? WHERE id=? AND reminder<? AND expires=?',
                      (level,r['id'],level,r['expires'])).rowcount:
            event='权限到期' if level==2 else '权限即将到期'
            notify(db,r['project'],r['owner'],'',event)
            if not r['user'].startswith('#'):
                notify(db,r['project'],r['user'],'',event)


def unread(db,user):
    if not user or user=='admin':
        return 0
    reminders(db,user)
    return db.execute('SELECT count(*) FROM team_notices WHERE recipient=? AND seen=0',(user,)).fetchone()[0]


def membership(db,user,project):
    p=db.execute('SELECT * FROM team_projects WHERE id=?',(project,)).fetchone()
    if not p or not enabled(db,p['owner']) or not enabled(db,user):
        return None
    if user==p['owner']:
        return dict(p,role='owner',permissions=dict.fromkeys(FLAGS,True),expires='')
    m=db.execute('SELECT * FROM team_members WHERE project=? AND user=?',(project,user)).fetchone()
    if not m or state(m,operations.date()[:16])!='active':
        return None
    return dict(p,role=m['role'],permissions=json.loads(m['flags']),expires=m['expires'])


def effective(db,p,kind):
    paused,no_copy,can_export=stats.context(db,kind)
    rights=p['permissions'].copy()
    if not can_export:
        rights['export']=False
    editable=kind not in META and not db.execute('SELECT 1 FROM answers WHERE kind=? LIMIT 1',(kind,)).fetchone()
    if kind in META:
        rights['edit']=False
    if not editable:
        # Editors may still view the revision history and restore to a new
        # survey when copying is allowed. Existing responses stay immutable.
        rights['publish']=False
    if paused:
        rights=dict.fromkeys(FLAGS,False)
    return dict(permissions=rights,noCopy=no_copy,paused=bool(paused),editable=bool(editable and not paused))


def attached(db,p,kind):
    return db.execute("""SELECT f.kind FROM team_forms f JOIN published USING(kind) JOIN forms USING(kind)
                          WHERE f.project=? AND f.kind=? AND owner=?""",(p['id'],kind,p['owner'])).fetchone()


def authorize(db,user,project,kind,permission):
    """Check inside the current transaction, including on every revision save."""
    p=membership(db,user,check_id(project))
    check(p and type(kind) is str and attached(db,p,kind),DENIED,403)
    info=effective(db,p,kind)
    check(not info['paused'],'问卷已暂停共享',403)
    check(permission=='preview' or info['permissions'].get(permission),FORBIDDEN,403)
    return p['owner']


def can(db,user,kind,permission):
    for project, in db.execute('SELECT project FROM team_forms WHERE kind=?',(kind,)):
        p=membership(db,user,project)
        if p and attached(db,p,kind) and effective(db,p,kind)['permissions'].get(permission):
            return project
    return None


def definition(db,kind):
    if kind in META:
        return SCHEMA[kind]
    return json.loads(db.execute('SELECT schema FROM published WHERE kind=?',(kind,)).fetchone()[0])


def describe_member(m,now):
    return dict(id=m['id'],user=m['label'] if m['token'] else m['user'],role=m['role'],
                permissions=json.loads(m['flags']),expires=m['expires'],state=state(m,now))


def activity_page(db,p,user,before=None):
    """Scope every page to the current member. Cursor uses the last returned event."""
    owner=p['owner']==user
    sql="""SELECT id,actor,event,kind,CASE WHEN ? THEN target ELSE '' END target,created
           FROM team_events WHERE project=?"""
    args=[owner,p['id']]
    if not owner:
        sql+=' AND actor=?'
        args.append(user)
    if before is not None:
        sql+=' AND id<?'
        args.append(check_id(before))
    rows=db.execute(sql+' ORDER BY id DESC LIMIT 201',args).fetchall()
    cursor=rows[199]['id'] if len(rows)>200 else None
    return dict(activity=[{k:r[k] for k in r.keys() if k!='id'} for r in rows[:200]],activityBefore=cursor)


def overview(db,user):
    projects,invites=[],[]
    now=operations.date()[:16]
    for pid, in db.execute("""SELECT id FROM team_projects WHERE owner=?
                 UNION SELECT project FROM team_members WHERE user=? ORDER BY 1 DESC""",(user,user)):
        p=membership(db,user,pid)
        if not p:
            inv=db.execute("""SELECT m.*,p.name,p.owner FROM team_members m JOIN team_projects p ON m.project=p.id
                              WHERE m.project=? AND m.user=?""",(pid,user)).fetchone()
            if inv and enabled(db,inv['owner']) and state(inv,now)=='pending':
                invites.append(dict(id=inv['id'],token=inv['token'],project=pid,name=inv['name'],owner=inv['owner'],
                                    role=inv['role'],permissions=json.loads(inv['flags']),expires=inv['expires']))
            continue
        owner=p['owner']==user
        p['members']=[describe_member(r,now) for r in db.execute(
            'SELECT * FROM team_members WHERE project=? ORDER BY id DESC',(pid,))] if owner else []
        p['forms']=[]
        for kind, in db.execute("""SELECT kind FROM team_forms JOIN published USING(kind)
                                   JOIN forms USING(kind) WHERE project=? AND owner=?""",(pid,p['owner'])):
            if studio.trashed(db,kind):
                continue
            info=effective(db,p,kind)
            if info['paused'] and not owner:
                continue
            info.update(kind=kind,title=definition(db,kind)['title'],filters=[],presets=[])
            if info['permissions']['stats']:
                info['filters']=[dict(r) for r in db.execute("""SELECT id,name,author FROM team_filters
                                      WHERE project=? AND kind=? ORDER BY id DESC""",(pid,kind))]
                info['presets']=[dict(r) for r in db.execute("""SELECT name FROM report_filters
                                  WHERE username=? AND kind=? AND source='online' ORDER BY name""",(user,kind))]
            if owner or not (info['paused'] or info['noCopy']):
                template=db.execute('''SELECT category, EXISTS(SELECT 1 FROM team_stars
                    WHERE project=? AND kind=? AND username=?) AS favorite
                    FROM team_templates WHERE project=? AND kind=?''',(pid,kind,user,pid,kind)).fetchone()
                if template:
                    info['template']=dict(template)
            p['forms'].append(info)
        p.update(activity_page(db,p,user))
        projects.append(p)
    notices=[dict(r,read=bool(r['read'])) for r in db.execute("""SELECT n.id,n.event,n.project,p.name,n.actor,n.created,n.seen AS read,t.kind
               FROM team_notices n JOIN team_projects p ON p.id=n.project
               LEFT JOIN team_notice_refs r ON r.notice=n.id
               LEFT JOIN team_threads t ON t.id=r.thread AND t.project=n.project
               WHERE n.recipient=? ORDER BY n.id DESC LIMIT 100""",(user,))]
    visible={(p['id'],f['kind']) for p in projects for f in p['forms'] if not f['paused']}
    for n in notices:
        if (n['project'],n['kind']) not in visible:
            n.pop('kind')
    return dict(projects=projects,invites=invites,notifications=notices)


def member_options(body):
    role=body.get('role')
    check(role in ('viewer','editor','analyst'))
    requested=body.get('permissions',{'edit':role=='editor','stats':role=='analyst'})
    check(type(requested) is dict and requested.keys()<=set(FLAGS) and all(type(v) is bool for v in requested.values()))
    flags={key:requested.get(key,False) for key in FLAGS}
    check(not flags['publish'] or flags['edit'])
    check(flags['stats'] or not any(flags[k] for k in stats.KEYS))
    check(not flags['ip'] or flags['individual'])
    expires=body.get('expires','')
    check(type(expires) is str)
    if expires:
        expires=datetime.strptime(expires.replace('T',' '),'%Y-%m-%d %H:%M').strftime('%Y-%m-%d %H:%M')
        check(expires>operations.date()[:16],'有效期必须晚于当前时间')
    return role,json.dumps(flags),expires


def manage_member(db,user,pid,action,body):
    if action=='invite':
        account=body.get('user')
        check(type(account) is str and re.fullmatch(r'[\w.-]{2,32}',account),'需要完整的用户名或登录账号')
        target=identity.resolve_login(db,account) or account
        check(target!=user,'该账号已有邀请或已加入项目',409)
        label=account[:3]+'****'+account[-4:] if re.fullmatch(r'[0-9]{11}',account) else account
        # Return the same pending state for an unknown account. No future
        # registration can claim an invitation meant for a missing account.
        if not enabled(db,target):
            target='#'+identity.login_hash(db,account)
        check(not db.execute('SELECT 1 FROM team_members WHERE project=? AND user=?',(pid,target)).fetchone(),
              '该账号已有邀请或已加入项目',409)
        check(db.execute('SELECT count(*) FROM team_members WHERE project=?',(pid,)).fetchone()[0]<100,'项目成员已满')
        mid=db.execute("""INSERT INTO team_members(project,user,label,role,flags,expires,token)
                       VALUES(?,?,?,?,?,?,?)""",(pid,target,label,*member_options(body),secrets.token_urlsafe(32))).lastrowid
        event='邀请成员'
    else:
        mid=check_id(body.get('member'))
        row=db.execute('SELECT * FROM team_members WHERE project=? AND id=?',(pid,mid)).fetchone()
        check(row,EXPIRED,404)
        target=row['user']
        label=row['label'] if row['token'] else target
        if action=='remove':
            db.execute('DELETE FROM team_members WHERE id=?',(mid,))
            event='撤回邀请' if row['token'] else '移除成员'
        else:
            # Changes invalidate any already-open invitation confirmation.
            token=secrets.token_urlsafe(32) if row['token'] else ''
            db.execute("""UPDATE team_members SET role=?,flags=?,expires=?,token=?,reminder=0 WHERE id=?""",
                       (*member_options(body),token,mid))
            event='调整权限'
    log(db,pid,user,event,target=label)
    if not target.startswith('#'):
        notify(db,pid,target,user,event)
    return mid


def respond(db,user,pid,action,token):
    row=db.execute("""SELECT m.*,p.owner FROM team_members m JOIN team_projects p ON m.project=p.id
                      WHERE project=? AND user=?""",(pid,user)).fetchone()
    check(row and enabled(db,row['owner']) and state(row,operations.date()[:16])=='pending'
          and type(token) is str and token.isascii() and secrets.compare_digest(token,row['token']),EXPIRED,410)
    if action=='accept':
        db.execute("UPDATE team_members SET token='' WHERE id=?",(row['id'],))
        event='接受邀请'
    else:
        db.execute("DELETE FROM team_members WHERE id=?",(row['id'],))
        event='拒绝邀请'
    log(db,pid,user,event)
    notify(db,pid,row['owner'],user,event)


def filter_predicate(schema,payload):
    """Compile only shareable date and objective question rules. Never query hidden fields."""
    check(insights.valid_settings(payload),INVALID_FILTER)
    check(not any(payload.get(key) for key in ('keyword','duration','review','channel','compareFrom','compareTo')),FILTER_SCOPE)
    start,end=payload.get('from',''),payload.get('until','')
    for day in (start,end):
        if day:
            check(date.fromisoformat(day).isoformat()==day,INVALID_FILTER)
    check(not start or not end or start<=end,INVALID_FILTER)
    fields={}
    for step in schema['steps']:
        for q in step['questions']:
            mode,k=q['kind'],q['id']
            if mode in stats.TEXT or mode in stats.CLOSED:
                continue
            if mode in ('pair','cash','matrix','rank'):
                size=len(q['factors']) if mode=='matrix' else len(q['options']) if mode=='rank' else 2
                for i in range(size):
                    key=k if mode=='rank' and i==0 else f'{k}.{i}'
                    fields[key]=(k,i,mode=='pair')
            else:
                fields[k]=(k,None,mode in ('number','slider'))

    def compile_rule(rule):
        key,op,value=rule['field'],rule['op'],rule['value']
        check(key in fields and op!='text',FILTER_SCOPE)
        field,index,numeric=fields[key]
        check(numeric or op not in ('gt','lt','gte','lte'),FILTER_SCOPE)
        want=float(value) if numeric and op not in ('has','empty') else value

        def test(answer):
            val=answer.get(field)
            if index is not None:
                val=val[index] if isinstance(val,list) and index<len(val) else None
            if val in (None,'',[]):
                return op=='empty'
            if op in ('empty','has'):
                return op=='has'
            if numeric:
                val=float(val)
                return {'eq':val==want,'ne':val!=want,'gte':val>=want,'gt':val>want,
                        'lte':val<=want,'lt':val<want}[op]
            found=any(str(x)==want for x in (val if isinstance(val,list) else [val]))
            return found if op=='eq' else not found
        return test

    rules=[compile_rule(rule) for rule in payload.get('rules',[])]
    fixed=[compile_rule(rule) for rule in payload.get('selection',[])]
    if payload.get('groupBy') and payload.get('pick'):
        fixed.append(compile_rule(dict(field=payload['groupBy'],op='eq',value=payload['pick'])))
    check(rules or fixed or start or end,FILTER_SCOPE)
    join=any if payload.get('logic')=='any' else all
    return lambda a,day: ((not start or day>=start) and (not end or day<=end)
                          and all(test(a) for test in fixed) and (not rules or join(test(a) for test in rules)))


def filters(db,user,pid,kind,action,body,owner):
    if action=='share':
        name=body.get('name')
        check(valid_text(name,32),INVALID_FILTER)
        item=db.execute("""SELECT payload FROM report_filters WHERE username=? AND kind=?
                           AND source='online' AND name=?""",(user,kind,name)).fetchone()
        check(item,INVALID_FILTER,404)
        filter_predicate(definition(db,kind),json.loads(item[0]))
        db.execute("""INSERT INTO team_filters(project,kind,author,name,payload) VALUES(?,?,?,?,?)
                      ON CONFLICT(project,kind,author,name) DO UPDATE SET payload=excluded.payload""",
                   (pid,kind,user,name,item[0]))
        log(db,pid,user,'共享筛选',kind)
    else:
        deleted=db.execute("""DELETE FROM team_filters WHERE project=? AND kind=? AND id=?
                              AND (author=? OR ?)""",(pid,kind,check_id(body.get('filter')),user,user==owner))
        check(deleted.rowcount,FORBIDDEN,403)
        log(db,pid,user,'删除筛选',kind)


def change(db,user,action,b):
    if action=='read':
        notice=check_id(b['id']) if 'id' in b else 0
        db.execute('UPDATE team_notices SET seen=1 WHERE recipient=? AND (?=0 OR id=?)',(user,notice,notice))
        return
    if action=='create':
        check(valid_text(b.get('name'),40) and not re.search(r'[\r\n]',b['name']),'项目名称无效')
        check(db.execute('SELECT count(*) FROM team_projects WHERE owner=?',(user,)).fetchone()[0]<50,'项目数量已达上限')
        pid=db.execute('INSERT INTO team_projects(owner,name) VALUES(?,?)',(user,b['name'].strip())).lastrowid
        log(db,pid,user,'创建项目')
        return pid
    pid=check_id(b.get('project'))
    if action in ('accept','decline'):
        return respond(db,user,pid,action,b.get('token'))
    kind=b.get('kind')
    if action in ('share','unshare'):
        owner=authorize(db,user,pid,kind,'stats')
        return filters(db,user,pid,kind,action,b,owner)
    check(db.execute('SELECT 1 FROM team_projects WHERE id=? AND owner=?',(pid,user)).fetchone(),FORBIDDEN,403)
    if action in ('invite','update','remove'):
        return manage_member(db,user,pid,action,b)
    check(action in ('attach','detach') and type(kind) is str)
    if action=='attach':
        check(operations.owner(db,kind)==user and not studio.trashed(db,kind),'仅可添加自己发布的问卷',403)
        check(db.execute('INSERT OR IGNORE INTO team_forms VALUES(?,?)',(pid,kind)).rowcount,'问卷已加入项目',409)
        log(db,pid,user,'加入问卷',kind)
    else:
        check(db.execute('DELETE FROM team_forms WHERE project=? AND kind=?',(pid,kind)).rowcount,DENIED,403)
        log(db,pid,user,'移除问卷',kind)


def report(db,user,action,b):
    pid,kind=b.get('project'),b.get('kind')
    need={'preview':'preview','report':'stats','detail':'individual','export':'export'}[action]
    authorize(db,user,pid,kind,need)
    p=membership(db,user,pid)
    info=effective(db,p,kind)
    schema=definition(db,kind)
    if action=='preview':
        return dict(schema,noCopy=info['noCopy'])
    perms=info['permissions']
    individual=action=='detail' or (action=='export' and perms['individual'])
    fields=b.get('fields',[])
    if action=='export':
        allowed=set()
        if individual:
            allowed.update(('submitted','started','duration'))
            if perms['ip']:
                allowed.add('ip')
            if perms['text'] and kind in META:
                allowed.add('suggestions')
        check(type(fields) is list and all(type(f) is str and f in allowed for f in fields),'未授权导出这些信息',403)
    condition=None
    if b.get('filter') not in (None,'',0):
        f=db.execute('SELECT payload FROM team_filters WHERE project=? AND kind=? AND id=?',
                     (pid,kind,check_id(b['filter']))).fetchone()
        check(f,INVALID_FILTER,404)
        condition=filter_predicate(schema,json.loads(f[0]))
    qs=[q for step in schema['steps'] for q in step['questions']]
    grant=dict(kind=kind,source='online')
    # Always use the online source, never raw workbooks. Keep original serials
    # on the server even when the report pages through a filtered subset.
    days=iter(())
    if condition and not individual:
        days=iter(db.execute('SELECT substr(created,1,10) FROM answers WHERE kind=? ORDER BY id',(kind,)))
    rows=[]
    serial=check_id(b.get('serial')) if action=='detail' else None
    offset=META[kind][2] if kind in META and not history_import.online_count(db,kind) else 0
    prefix={'tourist':'TS','operator':'OP'}.get(kind,'R')
    for i,(a,submitted,ip) in enumerate(stats.records(None,db,grant,individual),1):
        if condition and not condition(a,submitted[:10] if individual else next(days)[0]):
            continue
        rows.append((i,a,submitted,ip))
        if serial and len(rows)==serial:
            break

    if individual:
        visible=stats.visible(qs,perms)
        if action=='detail':
            check(serial<=len(rows),'找不到该份答卷',404)
            i,a,submitted,ip=rows[-1]
            result=dict(serial=serial,code=f'{prefix}-{i+offset:03}',submitted=submitted,
                        answers=[dict(id=q['id'],title=q['title'],value=stats.value(q,a.get(q['id']))) for q in visible])
            if perms['ip']:
                result['ip']=ip
            return result
        if kind in META and 'suggestions' not in fields:
            visible=[q for q in visible if q['kind'] not in stats.TEXT]
        # Only permitted columns are ever written, including for built-in surveys.
        headers=['答卷编号']+([] if kind in META else ['提交时间'])+[q['title'] for q in visible]
        output=[[f'{prefix}-{i+offset:03}']+([] if kind in META else [submitted])
                +[stats.value(q,a.get(q['id'])) for q in visible] for i,a,submitted,_ in rows]
        data=custom_export(None,headers,output)
        extra=[k for k in fields if k!='suggestions']
        data=insights.extra_columns(db,None,kind,'online',dict(fields=extra),data,allowed,[r[0] for r in rows])
        log(db,pid,user,'导出答卷',kind)
        return data,'问卷明细.xlsx'

    answers=[r[1] for r in rows]
    summary=[stats.aggregate(kind,q,answers,perms['text']) for q in qs]
    if action=='report':
        return dict(title=schema['title'],total=len(answers),source='online',expires=p['expires'],
                    permissions=perms,noCopy=info['noCopy'],template=kind in META,questions=summary)
    headers,output=stats.summary_sheet(summary)
    log(db,pid,user,'导出统计',kind)
    return custom_export(None,headers,output),'问卷统计.xlsx'


def thread(db,user,action,body):
    """All current project members may discuss surveys they may preview.
    Only owners can assign work. No survey answers are included in threads."""
    pid,kind=body.get('project'),body.get('kind')
    owner=authorize(db,user,pid,kind,'preview')
    check(not studio.trashed(db,kind),DENIED,403)
    if action=='thread':
        scope=body.get('scope','all')
        check(scope in ('all','comments','mine','open','done'))
        sql=' FROM team_threads WHERE project=? AND kind=?'
        args=[pid,kind]
        if scope=='mine':
            sql+=' AND assignee=? AND done=0'
            args.append(user)
        if scope=='comments':
            sql+=" AND assignee=''"
        if scope in ('open','done'):
            sql+=" AND assignee<>'' AND done=?"
            args.append(int(scope=='done'))
        if 'before' in body:
            sql+=' AND id<?'
            args.append(check_id(body['before']))
        rows=db.execute('SELECT id,author,content,assignee,done,version,created,changed'+sql+
                        ' ORDER BY id DESC LIMIT 41',args).fetchall()
        people=[]
        if user==owner:
            people=[owner]+[r[0] for r in db.execute("""
                SELECT m.user FROM team_members m JOIN users u ON u.name=m.user
                LEFT JOIN disabled d ON d.name=m.user
                WHERE m.project=? AND m.token='' AND (m.expires='' OR m.expires>?)
                AND d.name IS NULL ORDER BY m.user""",(pid,operations.date()[:16]))]
        return dict(items=[dict(r) for r in rows[:40]],before=rows[39]['id'] if len(rows)>40 else None,
                    people=people)
    now=operations.date()
    if action in ('comment','assign'):
        content=body.get('content')
        check(valid_text(content,600),'请输入 1 至 600 字的内容')
        assignee=''
        if action=='assign':
            check(user==owner,FORBIDDEN,403)
            assignee=body.get('assignee')
            check(type(assignee) is str and membership(db,assignee,pid),'请选择有效项目成员',400)
        tid=db.execute("""INSERT INTO team_threads(project,kind,author,content,assignee,created,changed)
                        VALUES(?,?,?,?,?,?,?)""",(pid,kind,user,content.strip(),assignee,now,now)).lastrowid
        recipient=assignee or owner
        event='分派任务' if assignee else '发表评论'
    else:
        tid=check_id(body.get('id'))
        row=db.execute("""SELECT * FROM team_threads WHERE project=? AND kind=? AND id=? AND assignee<>''""",
                       (pid,kind,tid)).fetchone()
        check(row and user in (owner,row['assignee']),FORBIDDEN,403)
        version=check_id(body.get('version'))
        done=body.get('done')
        check(type(done) is bool)
        check(row['version']==version and row['done']!=done,'内容已更新，请刷新重试',409)
        db.execute('UPDATE team_threads SET done=?,version=version+1,changed=? WHERE id=?',(done,now,tid))
        recipient=row['assignee'] if user==owner else owner
        event='完成任务' if done else '重开任务'
    log(db,pid,user,event,kind)
    if recipient!=user and membership(db,recipient,pid):
        notice=notify(db,pid,recipient,user,event)
        db.execute('INSERT INTO team_notice_refs VALUES(?,?)',(notice,tid))
    return dict(id=tid)


def handle(h,db,path,body,user,admin,post):
    if path!='/api/teams':
        return False
    check(post,'请使用 POST',405)
    check(user,'请先登录',401)
    check(not admin,FORBIDDEN,403)
    action=body.get('action','list')
    check(type(action) is str)
    if action in ('comment','assign','resolve'):
        h.rate('team-post',30)
    if action in ('invite','export'):
        h.rate('teams-'+action,12)
    h.rate('teams',180)
    db.execute('BEGIN' if action in ('preview','report','detail','activity','thread') else 'BEGIN IMMEDIATE')
    check(enabled(db,user),DENIED,403)
    if action in ('thread','comment','assign','resolve'):
        result=thread(db,user,action,body)
    elif action=='activity':
        p=membership(db,user,check_id(body.get('project')))
        check(p,FORBIDDEN,403)
        result=activity_page(db,p,user,body.get('before'))
    elif action in ('preview','report','detail','export'):
        result=report(db,user,action,body)
    else:
        reminders(db,user)
        result_id=change(db,user,action,body) if action!='list' else None
        result=overview(db,user)
        if result_id is not None:
            result['id']=result_id
    db.commit()
    if action=='export':
        h.reply(result[0],mime=stats.MIME,filename=result[1])
    else:
        h.reply(result)
    return True
