"""Aggregate-only dashboards and immutable calendar reports (Asia/Shanghai)."""
from collections import Counter
from contextlib import closing
from datetime import date, datetime, timedelta
import json
import logging
import threading
import time

from backend.collaboration import teams
from backend.platform import operations
from backend.reporting import stats,reminders,subscriptions
from backend.surveys import studio
from backend.surveys.models import check, Problem, canonical

DAY = timedelta(days=1)
MODES = ('week', 'month')


def init(db):
    db.executescript("""
        CREATE TABLE IF NOT EXISTS brief_settings(
          kind TEXT PRIMARY KEY, pins TEXT NOT NULL, cadence TEXT NOT NULL,
          shared INTEGER NOT NULL, version INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS brief_editions(
          id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, mode TEXT NOT NULL,
          start TEXT NOT NULL, end TEXT NOT NULL, created TEXT NOT NULL, summary TEXT NOT NULL,
          UNIQUE(kind,mode,start));
        CREATE TRIGGER IF NOT EXISTS brief_remove AFTER DELETE ON published BEGIN
          DELETE FROM brief_settings WHERE kind=old.kind;
          DELETE FROM brief_editions WHERE kind=old.kind;
        END;
        CREATE TRIGGER IF NOT EXISTS brief_transfer AFTER UPDATE OF owner ON published
        WHEN old.owner<>new.owner AND EXISTS(SELECT 1 FROM users WHERE name=old.owner) BEGIN
          DELETE FROM brief_settings WHERE kind=old.kind;
          DELETE FROM brief_editions WHERE kind=old.kind;
        END;
    """)


def period(today, mode):
    """Previous complete period, previous start and exclusive upper boundary."""
    if mode == 'week':
        end = today - today.weekday()*DAY
        return end-14*DAY, end-7*DAY, end
    end = today.replace(day=1)
    start = (end-DAY).replace(day=1)
    return (start-DAY).replace(day=1), start, end


def questions(schema):
    return {str(q['id']): q for step in schema['steps'] for q in step['questions']}


def settings(db, kind, fields):
    row = db.execute('SELECT * FROM brief_settings WHERE kind=?', (kind,)).fetchone()
    if row:
        pins = [i for i in json.loads(row['pins']) if i in fields]
        if pins:
            return dict(pins=pins, cadence=row['cadence'], shared=bool(row['shared']), version=row['version'])
    keys = [i for i,q in fields.items() if q['kind'] not in stats.TEXT | stats.CLOSED] or list(fields)
    return dict(pins=keys[:4], cadence=row['cadence'] if row else 'off',
                shared=bool(row and row['shared']), version=row['version'] if row else 0)


def summarize(db, kind, schema, pins, serials=None, window=None):
    fields = questions(schema)
    days, answers = Counter(), []
    values = [kind]
    query = 'SELECT created,content FROM answers WHERE kind=?'
    if window:
        previous, start, end = window
        query += ' AND created>=? AND created<?'
        values.extend([start.isoformat(), end.isoformat()])
    for i, (created, raw) in enumerate(db.execute(query+' ORDER BY id',values),1):
        if serials is not None and i not in serials:
            continue
        row = json.loads(raw)
        if (kind=='tourist' and '22' in row) or (kind=='operator' and type(row.get('18'))==list):
            row = canonical(kind,row)
        answers.append(stats.normalize(kind,row))
        days[created[:10]] += 1
    if serials is not None:
        check(len(answers)==len(serials),'数据已变化，请刷新',409)
    charts = [dict(id=i, **stats.aggregate(kind, fields[i], answers, False)) for i in pins]
    data = dict(title=schema['title'], total=len(answers), days=sorted(days.items()), charts=charts)
    if window and previous is not None:
        data['previous'] = db.execute('SELECT count(*) FROM answers WHERE kind=? AND created>=? AND created<?',
                                      (kind,previous.isoformat(),start.isoformat())).fetchone()[0]
        data.update(start=start.isoformat(),end=(end-DAY).isoformat())
    return data


def generate(db, kind, today):
    """Caller holds an IMMEDIATE transaction. A repeated tick never changes an edition."""
    owner = operations.owner(db,kind)
    if not teams.enabled(db,owner) or studio.trashed(db,kind):
        return
    schema = teams.definition(db,kind)
    opt = settings(db,kind,questions(schema))
    for mode in MODES:
        if opt['cadence'] not in (mode,'both'):
            continue
        window = period(today,mode)
        _,start,end = window
        if db.execute('SELECT 1 FROM brief_editions WHERE kind=? AND mode=? AND start=?',
                      (kind,mode,start.isoformat())).fetchone():
            continue
        summary = summarize(db,kind,schema,opt['pins'],window=window)
        db.execute('INSERT INTO brief_editions(kind,mode,start,end,created,summary) VALUES(?,?,?,?,?,?)',
                   (kind,mode,start.isoformat(),(end-DAY).isoformat(),operations.date(),json.dumps(summary,ensure_ascii=False)))
        db.execute("""DELETE FROM brief_editions WHERE kind=? AND mode=? AND id NOT IN
                      (SELECT id FROM brief_editions WHERE kind=? AND mode=? ORDER BY start DESC LIMIT 12)""",
                   (kind,mode,kind,mode))
        event = '问卷周报已生成' if mode=='week' else '问卷月报已生成'
        if subscriptions.cadence(db,owner,kind) in (mode,'both'):
            operations.notify(db,owner,event,kind)
        if opt['shared'] and not stats.context(db,kind)[0]:
            for pid, in db.execute('SELECT project FROM team_forms WHERE kind=?',(kind,)):
                teams.log(db,pid,owner,event,kind)
                for member, in db.execute('SELECT user FROM team_members WHERE project=?',(pid,)):
                    p = teams.membership(db,member,pid)
                    if p and teams.attached(db,p,kind) and teams.effective(db,p,kind)['permissions']['stats']:
                        if subscriptions.cadence(db,member,kind,pid) in (mode,'both'):
                            teams.notify(db,pid,member,owner,event)


def tick(connect):
    today = datetime.now(operations.TZ).date()
    with closing(connect()) as db:
        reminders.tick(db)
        due = list(db.execute("SELECT kind,cadence FROM brief_settings WHERE cadence<>'off'"))
        for kind,cadence in due:
            if all(db.execute("SELECT 1 FROM brief_editions WHERE kind=? AND mode=? AND start=?",
                              (kind,m,period(today,m)[1].isoformat())).fetchone()
                   for m in MODES if cadence in (m,'both')):
                continue
            try:
                with db:
                    db.execute('BEGIN IMMEDIATE')
                    if db.execute("SELECT 1 FROM brief_settings WHERE kind=? AND cadence<>'off'",(kind,)).fetchone():
                        generate(db,kind,today)
            except Exception:
                logging.exception('Scheduled survey report failed')


def start(connect):
    def run():
        while True:
            try:
                tick(connect)
            except Exception:
                logging.exception('Report queue unavailable')
            time.sleep(300)
    threading.Thread(target=run,name='calendar-reports',daemon=True).start()


def handle(h,db,path,body,user,admin,post):
    if path!='/api/briefs':
        return False
    check(post,'请使用 POST',405)
    check(user,'请先登录',401)
    action,kind,pid = body.get('action'),body.get('kind'),body.get('project')
    check(action in ('read','configure','pdf','screen','period') and type(kind) is str)
    h.rate('briefs',100)
    db.execute('BEGIN' if action in ('read','screen','period') else 'BEGIN IMMEDIATE')
    check(db.execute('SELECT 1 FROM forms WHERE kind=?',(kind,)).fetchone() and not studio.trashed(db,kind),'问卷不存在',404)
    owner = operations.owner(db,kind)
    check(admin or teams.enabled(db,user),'无权访问此项目',403)
    personal = pid is None and (user==owner or admin)
    if action in ('screen','period'):
        check(personal,'仅发布者可查看',403)
        schema = teams.definition(db,kind)
        pins = settings(db,kind,questions(schema))['pins']
        window = None
        if action=='period':
            # Compare live aggregates without creating or editing stored editions.
            start, mode = body.get('start'),body.get('mode')
            check(type(start) is str and len(start)==10 and mode in ('month','week','day'))
            try:
                start = date.fromisoformat(start)
            except ValueError:
                check(False,'日期无效')
            check(2<=start.year<=9998)
            if mode=='month':
                check(start.day==1)
                end=(start+31*DAY).replace(day=1)
            elif mode=='week':
                check(start.weekday()==0)
                end=start+7*DAY
            else:
                end=start+DAY
            window = (None,start,end)
        summary = summarize(db,kind,schema,pins,window=window)
        db.commit()
        h.reply(dict(summary=summary))
        return True
    can_export = personal
    if not personal:
        check(pid is not None and not admin,'无权访问此项目',403)
        teams.authorize(db,user,pid,kind,'stats')
        can_export = teams.effective(db,teams.membership(db,user,pid),kind)['permissions']['export']
    check(action!='pdf' or can_export,'尚未获得导出权限',403)
    schema = teams.definition(db,kind)
    fields = questions(schema)
    opt = settings(db,kind,fields)
    manage = personal and user==owner and not admin
    if action=='configure':
        check(manage,'仅发布者可修改',403)
        check(body.get('version')==opt['version'],'内容已更新，请刷新重试',409)
        pins, cadence, shared = body.get('pins'),body.get('cadence'),body.get('shared')
        check(type(pins) is list and 1<=len(pins)<=8 and all(type(i) is str and i in fields for i in pins)
              and len(set(pins))==len(pins) and cadence in ('off','week','month','both') and type(shared) is bool)
        db.execute('INSERT OR REPLACE INTO brief_settings VALUES (?,?,?,?,?)',
                   (kind,json.dumps(pins),cadence,int(shared),opt['version']+1))
        generate(db,kind,datetime.now(operations.TZ).date())
        operations.log(db,user,'更新报告设置',kind,cadence)
        opt = settings(db,kind,fields)
    edition = body.get('edition')
    visible = personal or opt['shared']
    if edition is not None:
        check(visible,'无权访问此项目',403)
        record = db.execute('SELECT summary FROM brief_editions WHERE kind=? AND id=?',
                            (kind,teams.check_id(edition))).fetchone()
        check(record,'报告不存在',404)
        summary = json.loads(record[0])
    else:
        serials = body.get('serials')
        if serials is not None:
            check(personal and type(serials) is list and all(type(i) is int and i>0 for i in serials)
                  and serials==sorted(set(serials)),'无权执行此操作',403)
        summary = summarize(db,kind,schema,opt['pins'],None if serials is None else set(serials))
    editions = [dict(r) for r in db.execute(
        'SELECT id,mode,start,end,created FROM brief_editions WHERE kind=? ORDER BY end DESC,id DESC',(kind,))] if visible else []
    result = dict(summary=summary,editions=editions,noCopy=not personal and bool(stats.context(db,kind)[1]),canExport=can_export,manage=manage)
    if manage:
        result.update(settings=opt,questions=[dict(id=i,title=q['title']) for i,q in fields.items()])
    if action=='pdf':
        operations.log(db,user,'导出 PDF',kind)
        if pid is not None:
            teams.log(db,pid,user,'导出 PDF',kind)
    db.commit()
    h.reply(result)
    return True
