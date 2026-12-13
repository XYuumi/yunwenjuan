"""Personal report notification choices, separate from the report schedule."""
from backend.collaboration import teams
from backend.platform import operations
from backend.surveys import studio
from backend.surveys.models import check


def init(db):
    db.executescript("""
        CREATE TABLE IF NOT EXISTS report_subscriptions(
            recipient TEXT NOT NULL, project INTEGER NOT NULL, kind TEXT NOT NULL,
            cadence TEXT NOT NULL, PRIMARY KEY(recipient,project,kind));
        CREATE TRIGGER IF NOT EXISTS subscriptions_rename AFTER UPDATE OF name ON users BEGIN
            UPDATE report_subscriptions SET recipient=new.name WHERE recipient=old.name;
        END;
        CREATE TRIGGER IF NOT EXISTS subscriptions_remove AFTER DELETE ON published BEGIN
            DELETE FROM report_subscriptions WHERE kind=old.kind;
        END;
        CREATE TRIGGER IF NOT EXISTS subscriptions_transfer AFTER UPDATE OF owner ON published
        WHEN old.owner<>new.owner AND EXISTS(SELECT 1 FROM users WHERE name=old.owner) BEGIN
            DELETE FROM report_subscriptions WHERE kind=old.kind;
        END;
        CREATE TRIGGER IF NOT EXISTS subscriptions_detach AFTER DELETE ON team_forms BEGIN
            DELETE FROM report_subscriptions WHERE project=old.project AND kind=old.kind;
        END;
        CREATE TRIGGER IF NOT EXISTS subscriptions_leave AFTER DELETE ON team_members BEGIN
            DELETE FROM report_subscriptions WHERE recipient=old.user AND project=old.project;
        END;
    """)


def cadence(db, user, kind, project=0):
    row = db.execute('SELECT cadence FROM report_subscriptions WHERE recipient=? AND project=? AND kind=?',
                     (user,project,kind)).fetchone()
    # Existing installations notify all eligible recipients unless they opt out.
    return row[0] if row else 'both'


def choices(db, user):
    rows = db.execute("""SELECT p.kind, p.owner,
                            COALESCE(b.cadence,'off') AS schedule, b.shared
                        FROM published p LEFT JOIN brief_settings b USING(kind)
                        WHERE owner=? OR p.kind IN (SELECT f.kind FROM team_forms f
                          JOIN team_members m ON m.project=f.project WHERE m.user=?)
                        ORDER BY p.rowid DESC""",(user,user))
    for r in rows:
        kind=r['kind']
        if studio.trashed(db,kind):
            continue
        item=dict(kind=kind,title=teams.definition(db,kind)['title'],schedule=r['schedule'])
        if r['owner']==user:
            yield dict(item,project=0,name='',cadence=cadence(db,user,kind))
        elif r['shared'] and r['schedule']!='off':
            for pid, in db.execute('SELECT project FROM team_forms WHERE kind=?',(kind,)):
                p=teams.membership(db,user,pid)
                if p and teams.attached(db,p,kind) and teams.effective(db,p,kind)['permissions']['stats']:
                    yield dict(item,project=pid,name=p['name'],cadence=cadence(db,user,kind,pid))


def handle(h,db,path,body,user,admin,post):
    if path!='/api/subscriptions':
        return False
    check(user,'请先登录',401)
    check(not admin and teams.enabled(db,user),'无权访问此项目',403)
    h.rate('subscriptions',60)
    db.execute('BEGIN IMMEDIATE' if post else 'BEGIN')
    items=list(choices(db,user))
    if post and body.get('action')!='list':
        project,kind,value=body.get('project'),body.get('kind'),body.get('cadence')
        check(type(project) is int and type(kind) is str and value in ('week','month','both','off'))
        row=next((r for r in items if r['project']==project and r['kind']==kind),None)
        check(row,'无权访问此项目',403)
        db.execute('INSERT OR REPLACE INTO report_subscriptions VALUES(?,?,?,?)',(user,project,kind,value))
        operations.log(db,user,'更新报告订阅',kind,value)
        result=dict(cadence=value)
    else:
        result=dict(items=items)
    db.commit()
    h.reply(result)
    return True
