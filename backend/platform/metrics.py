"""Read-only aggregate indicators for platform operators (Beijing time)."""
from datetime import datetime, timedelta
from backend.platform import operations
from backend.surveys.models import check


def init(db):
    db.execute('CREATE INDEX IF NOT EXISTS metrics_visits ON visits(created)')
    db.execute('CREATE INDEX IF NOT EXISTS metrics_answers ON answers(created,kind)')


def handle(h,db,path,body,user,admin,post):
    if path!='/api/metrics':
        return False
    check(admin,'需要管理员权限',403)
    check(post,'请使用 POST',405)
    h.rate('metrics',60)
    span=body.get('days',30)
    check(type(span) is int and span in (0,7,30,90))
    today=datetime.now(operations.TZ).date()
    start=(today-timedelta(days=span-1)).isoformat() if span else ''
    end=(today+timedelta(days=1)).isoformat()
    bounds=(start,end)
    db.execute('BEGIN')
    grouped=db.execute("""SELECT substr(created,1,?) AS bucket, count(*) AS n
        FROM answers WHERE created>=? AND created<? GROUP BY bucket ORDER BY bucket""",
        (10 if span else 7,*bounds))
    counts=dict(grouped)
    if span:
        days=[(today-timedelta(days=i)).isoformat() for i in reversed(range(span))]
        series=[(day,counts.get(day,0)) for day in days]
    else:
        series=list(counts.items())
    previous=None
    if span:
        previous=db.execute('SELECT count(*) FROM answers WHERE created>=? AND created<?',
                            ((today-timedelta(days=2*span-1)).isoformat(),start)).fetchone()[0]
    ranking=db.execute("""SELECT kind,count(*) AS n FROM answers WHERE created>=? AND created<?
                          GROUP BY kind ORDER BY n DESC,kind LIMIT 10""",bounds)
    visits=db.execute("""SELECT count(*),coalesce(sum(started),0),coalesce(sum(submitted),0)
                         FROM visits WHERE created>=? AND created<?""",bounds).fetchone()
    def count(sql):
        return db.execute(sql).fetchone()[0]
    data=dict(days=span,series=series,total=sum(counts.values()),previous=previous,
              top=[dict(r) for r in ranking],visits=list(visits),
              users=count("SELECT count(*) FROM users WHERE name<>'admin'"),
              projects=count('SELECT count(*) FROM team_projects'),
              forms=count("SELECT count(*) FROM forms LEFT JOIN studio_items USING(kind) WHERE coalesce(archived,'')=''"),
              reports=count("SELECT count(*) FROM brief_settings WHERE cadence<>'off'"),
              pending=count("SELECT count(*) FROM requests WHERE state='pending'"),
              cases=count("SELECT count(*) FROM feedback WHERE reply=''"),
              updated=operations.date())
    db.commit()
    h.reply(data)
    return True
