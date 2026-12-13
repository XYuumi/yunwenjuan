"""Opt-in, once-per-target and once-per-deadline inbox notifications."""
from datetime import datetime, timedelta
from backend.platform import operations
from backend.surveys import studio
from backend.surveys.models import check
from backend.collaboration import teams


def init(db):
    db.executescript("""
    CREATE INDEX IF NOT EXISTS answer_kind_created ON answers(kind,created);
    CREATE TABLE IF NOT EXISTS collection_alerts(
      kind TEXT PRIMARY KEY, goal INTEGER NOT NULL, hours INTEGER NOT NULL,
      reached INTEGER DEFAULT 0, warned TEXT DEFAULT '', version INTEGER NOT NULL);
    CREATE TRIGGER IF NOT EXISTS remove_alerts AFTER DELETE ON published BEGIN
      DELETE FROM collection_alerts WHERE kind=old.kind;
    END;
    CREATE TRIGGER IF NOT EXISTS transfer_alerts AFTER UPDATE OF owner ON published
    WHEN old.owner<>new.owner AND EXISTS(SELECT 1 FROM users WHERE name=old.owner) BEGIN
      DELETE FROM collection_alerts WHERE kind=old.kind;
    END;
    """)


def evaluate(db,kind,now=None):
    row=db.execute('''SELECT goal,hours,reached,warned,deadline FROM collection_alerts
                      JOIN forms USING(kind) WHERE kind=?''',(kind,)).fetchone()
    if not row:
        return
    goal,hours,reached,warned,end=row
    owner=operations.owner(db,kind)
    if not teams.enabled(db,owner) or studio.trashed(db,kind):
        return
    if goal and not reached and db.execute('SELECT count(*) FROM answers WHERE kind=?',(kind,)).fetchone()[0]>=goal:
        operations.notify(db,owner,'收集目标已达成 · '+str(goal),kind)
        db.execute('UPDATE collection_alerts SET reached=1 WHERE kind=?',(kind,))
    if hours and end and warned!=end:
        now=now or datetime.now(operations.TZ)
        try:
            expiry=datetime.fromisoformat(end).replace(tzinfo=operations.TZ)
        except (TypeError,ValueError):
            return
        if now<expiry<=now+timedelta(hours=hours):
            operations.notify(db,owner,'问卷即将截止 · '+end.replace('T',' '),kind)
            db.execute('UPDATE collection_alerts SET warned=? WHERE kind=?',(end,kind))


def tick(db):
    cutoff=datetime.now(operations.TZ).strftime('%Y-%m-%dT%H:%M')
    for kind, in db.execute('''SELECT kind FROM collection_alerts JOIN forms USING(kind)
                               WHERE (goal>0 AND reached=0) OR (hours>0 AND deadline>? AND deadline<>warned)''',(cutoff,)).fetchall():
        with db:
            db.execute('BEGIN IMMEDIATE')
            evaluate(db,kind)


def handle(h,db,path,body,user,admin,post):
    if path!='/api/reminders':
        return False
    kind=body.get('kind')
    check(post and user and not admin and type(kind)==str and teams.enabled(db,user),teams.DENIED,403)
    check(body.get('action') in ('read','save'))
    h.rate('reminders',40)
    db.execute('BEGIN IMMEDIATE' if body['action']=='save' else 'BEGIN')
    check(operations.owner(db,kind)==user and not studio.trashed(db,kind),teams.FORBIDDEN,403)
    if body['action']=='save':
        goal,hours=body.get('goal'),body.get('hours')
        check(type(goal)==int and 0<=goal<=1000000 and type(hours)==int and hours in (0,1,24,72,168))
        previous=db.execute('SELECT version FROM collection_alerts WHERE kind=?',(kind,)).fetchone()
        check(body.get('version')==(previous[0] if previous else 0),'内容已更新，请刷新重试',409)
        db.execute("""INSERT INTO collection_alerts(kind,goal,hours,version) VALUES(?,?,?,1)
                      ON CONFLICT(kind) DO UPDATE SET goal=excluded.goal,hours=excluded.hours,
                      reached=CASE WHEN goal=excluded.goal THEN reached ELSE 0 END,
                      version=version+1""",(kind,goal,hours))
        evaluate(db,kind)
        operations.log(db,user,'更新收集提醒',kind)
    row=db.execute('''SELECT goal,hours,version FROM collection_alerts WHERE kind=?''',(kind,)).fetchone()
    end=db.execute('SELECT deadline FROM forms WHERE kind=?',(kind,)).fetchone()[0]
    total=db.execute('SELECT count(*) FROM answers WHERE kind=?',(kind,)).fetchone()[0]
    db.commit()
    h.reply(dict(dict(row) if row else dict(goal=0,hours=0,version=0),deadline=end,total=total))
    return True
