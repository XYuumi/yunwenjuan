"""Revocable survey reports. Every reader endpoint rechecks the same grant."""
import hashlib
import hmac
import json
import re
import secrets
import sys
from collections import Counter
from datetime import datetime, timedelta

from backend.surveys import distribute
from backend.reporting import history_import
from backend.platform import operations
from backend.surveys import studio
from backend.surveys.models import check, canonical, original_answers
from backend.surveys.survey import META, SCHEMA
from backend.reporting.workbook import custom_export, online_export
from backend.reporting import insights

KEYS = ('individual', 'text', 'ip', 'export')
TEXT = {'text', 'long'}
CLOSED = {'email', 'date', 'file', 'signature'}
INVALID = '统计链接已失效或已被撤销'
MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'


def init(db):
    db.executescript("""
    CREATE TABLE IF NOT EXISTS stats_shares(
        id INTEGER PRIMARY KEY AUTOINCREMENT, label TEXT NOT NULL,
        kind TEXT NOT NULL, source TEXT NOT NULL, nonce TEXT NOT NULL UNIQUE,
        expires TEXT NOT NULL, permissions TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS stats_by_source ON stats_shares(kind,source,id);
    CREATE TRIGGER IF NOT EXISTS forget_stats AFTER DELETE ON forms BEGIN
        DELETE FROM stats_shares WHERE kind=old.kind;
    END;
    CREATE TRIGGER IF NOT EXISTS forget_unpublished_stats AFTER DELETE ON published BEGIN
        DELETE FROM stats_shares WHERE kind=old.kind;
    END;
    """)


def signed(db, nonce):
    secret = db.execute('SELECT secret FROM config').fetchone()[0]
    return nonce + hmac.new(secret.encode(), ('stats:'+nonce).encode(), hashlib.sha256).hexdigest()[:32]


def context(db, kind):
    owner = operations.owner(db,kind)
    gate = distribute.guards(db,kind)
    enabled = db.execute('SELECT 1 FROM users WHERE name=? AND NOT EXISTS (SELECT 1 FROM disabled WHERE name=?)',
                         (owner,owner)).fetchone()
    paused = not enabled or gate['privateResults'] or studio.trashed(db,kind)
    return paused, gate['noCopy'], not (gate['noCopy'] or gate['exportOff'])


def manage(db, user, admin, body):
    kind, source, action = (body.get(k) for k in ('kind','source','action'))
    check(type(kind) is str and source in ('original','online') and action in ('create','status','revoke'))
    check(source=='online' or kind in META)
    db.execute('BEGIN' if action=='status' else 'BEGIN IMMEDIATE')
    check(db.execute('SELECT 1 FROM forms WHERE kind=?',(kind,)).fetchone(),'问卷不存在',404)
    check(admin or user==operations.owner(db,kind),'仅发布者或管理员可以管理统计链接',403)
    if source=='original':
        check(not history_import.online_count(db,kind),'答卷已转入在线新增，请刷新页面',409)
    paused, _, can_export = context(db,kind)
    new_id = None
    scope = (kind,source)
    where = ' WHERE kind=? AND source=?'
    old_id = body.get('id')
    if action=='revoke' or (action=='create' and 'id' in body):
        check(type(old_id) is int and 0<old_id<2**63,'请指定需要操作的统计链接')
        # Replacement and validation are part of the same transaction; a failed
        # replacement rolls back without invalidating the previously issued URL.
        removed = db.execute('DELETE FROM stats_shares'+where+' AND id=?',(*scope,old_id))
        check(removed.rowcount==1,'统计链接已变更，请刷新重试',409)
        operations.log(db,user,'撤销统计链接',kind,f'{source} · #{old_id}')
    if action=='create':
        check(not paused,'当前问卷已暂停结果分享',403)
        check(db.execute('SELECT count(*) FROM stats_shares'+where,scope).fetchone()[0]<30,
              '每个来源最多创建 30 条统计链接，请先撤销不用的链接',409)
        label = body.get('label','')
        check(type(label) is str and len(label)<=40 and all(c.isprintable() or c=='　' for c in label),
              '链接备注最多 40 个字符，请勿换行')
        days = body.get('days',7)
        check(type(days) is int and days in (0,1,7,30),'请选择有效期')
        requested = body.get('permissions',{})
        check(type(requested) is dict and set(requested)<=set(KEYS) and all(type(v) is bool for v in requested.values()))
        permissions = {k:requested.get(k,False) for k in KEYS}
        check(not permissions['ip'] or permissions['individual'],'请先开启单份答卷访问')
        check(not permissions['export'] or can_export,'已禁止协作者导出',403)
        expires = (datetime.now(operations.TZ)+timedelta(days=days)).strftime('%Y-%m-%d %H:%M:%S') if days else ''
        new_id = db.execute('INSERT INTO stats_shares(label,kind,source,nonce,expires,permissions) VALUES (?,?,?,?,?,?)',
                            (label.strip(),kind,source,secrets.token_hex(16),expires,json.dumps(permissions))).lastrowid
        operations.log(db,user,'创建统计链接',kind,' · '.join([source,f'#{new_id}',expires or '长期有效']+[k for k in KEYS if permissions[k]]))
    now = operations.date()
    links = []
    for row in db.execute('SELECT * FROM stats_shares'+where+' ORDER BY id DESC',scope):
        expired = bool(row['expires'] and row['expires']<=now)
        active = not paused and not expired
        permissions = json.loads(row['permissions'])
        if not can_export: permissions['export']=False
        links.append(dict(id=row['id'],label=row['label'],active=active,paused=paused,expired=expired,
                          expires=row['expires'],token=signed(db,row['nonce']) if active else '',
                          permissions=permissions))
    db.commit()
    return dict(id=new_id,links=links,paused=paused,canExport=can_export)


def resolve(db, token):
    check(type(token) is str and re.fullmatch('[0-9a-f]{64}',token),INVALID,410)
    db.execute('BEGIN')
    check(hmac.compare_digest(token,signed(db,token[:32])),INVALID,410)
    grant = db.execute('SELECT s.* FROM stats_shares s JOIN forms USING(kind) WHERE nonce=?',(token[:32],)).fetchone()
    check(grant,INVALID,410)
    check(not grant['expires'] or grant['expires']>operations.date(),'统计链接已过期',410)
    kind = grant['kind']
    paused, no_copy, can_export = context(db,kind)
    check(not paused,'该问卷已暂停结果分享',403)
    perms = json.loads(grant['permissions'])
    perms['export'] = perms['export'] and can_export
    if kind in META:
        schema = SCHEMA[kind]
    else:
        row = db.execute('SELECT schema FROM published WHERE kind=?',(kind,)).fetchone()
        check(row,INVALID,410)
        schema = json.loads(row[0])
    return grant, perms, no_copy, schema


def normalize(kind, answers):
    if kind=='tourist':
        region = answers.get('9')
        if region in ('长三角地区','珠三角地区'):
            answers['9'] += '（上海、江苏、浙江）' if region=='长三角地区' else '（广东等）'
    if kind=='operator':
        if answers.get('1')=='其他乡镇': answers['1']='巴拉格宗、塔城等其他乡镇'
        if answers.get('2')=='中小型酒店': answers['2']='中小型酒店（40间客房以下）'
    return answers


def records(server, db, grant, individual=False, serial=None):
    """Do not fetch identifying metadata for the aggregate view."""
    kind = grant['kind']
    if grant['source']=='original':
        details = history_import.details(db,kind,server.HISTORY[kind]) if individual else None
        rows = server.ORIGINAL[kind][1]
        for i,r in enumerate(rows,1):
            if serial and serial!=i: continue
            ip,_,end,_ = details[i-1] if individual else ('','','','')
            yield normalize(kind,original_answers(kind,r)),end or r[1 if kind=='tourist' else 2],ip
    else:
        sql = ("SELECT content,created,ip FROM answers LEFT JOIN details USING(token)" if individual
               else "SELECT content,'','' FROM answers") + ' WHERE kind=? ORDER BY id'
        params = (kind,)
        if serial is not None:
            sql += ' LIMIT 1 OFFSET ?'
            params += (serial-1,)
        for content,created,ip in db.execute(sql,params):
            a = json.loads(content)
            if (kind=='tourist' and '22' in a) or (kind=='operator' and type(a.get('18')) is list):
                a = canonical(kind,a)
            yield normalize(kind,a),created[:19].replace('T',' '),ip or ''


def options(labels, values):
    counts = Counter(str(option) for item in values for option in (item if isinstance(item,list) else [item]))
    return [dict(label=str(label),count=counts[str(label)]) for label in labels]


def mean(values):
    return round(sum(float(n) for n in values)/len(values),2)


def aggregate(kind, q, answers, text):
    mode, key = q['kind'], q['id']
    values = [v for v in (row.get(key) for row in answers) if v not in (None,'',[])]
    out = dict(title=q['title'],type=mode,answered=len(values),options=[])
    if q.get('unit'): out['unit']=q['unit']
    if mode in TEXT and text:
        # With text-only grants, avoid correlating answers across questions by row order.
        out['texts'] = sorted(v for v in values if v.strip())
    elif mode in ('matrix','pair','cash'):
        labels = q['factors'] if mode=='matrix' else ['旺季','淡季'] if mode=='pair' else ['淡季现金流为负','近三年淡季整月停业']
        out['groups'] = []
        for i,label in enumerate(labels):
            vals = [row[i] for row in values]
            group = dict(label=label,answered=len(vals),options=[])
            if mode=='matrix':
                group['options'] = options(range(1,6),vals)
            elif mode=='cash':
                group['options'] = options(['是','否'] if i else q['options'],vals)
            if mode!='cash' and len(vals)>=2: group['average']=mean(vals)
            out['groups'].append(group)
    elif q.get('offseason'):
        out['groups'] = []
        for label,labels in [('旺季',q['options']),('淡季',q['offseason'])]:
            vals = [v for v in values if v in labels]
            out['groups'].append(dict(label=label,answered=len(vals),options=options(labels,vals)))
    elif mode in ('number','slider'):
        if len(values)>=2: out['average']=mean(values)
        if kind=='operator' and key in ('3','4'):
            labels = ['10间以下','10—20间','21—40间','40间以上'] if key=='3' else ['3年未满','3—5年','6年以上']
            indices = [0 if v<10 else 1 if v<=20 else 2 if v<=40 else 3 for v in values] if key=='3' else [0 if v<3 else 1 if v<=5 else 2 for v in values]
            out['options']=options(labels,[labels[i] for i in indices])
    elif mode in ('rating','nps'):
        out['options']=options(range(1,6) if mode=='rating' else range(11),values)
        if values: out['average']=mean(values)
    elif mode=='rank':
        out['options']=options(q['options'],[v[0] for v in values])
    elif mode in ('one','multi','yesno','dropdown','picture'):
        out['options']=options(q['options'],values)
    return out

def value(q, v):
    if v in (None, '', []):
        return '无' if q['title'].strip()=='其他建议' else '—'
    if q['kind']=='matrix':
        return '；'.join(f'{label}（{score} 分）' for label,score in zip(q['factors'],v))
    if q['kind']=='pair':
        return f"旺季 {v[0]} {q['unit']} · 淡季 {v[1]} {q['unit']}"
    if q['kind']=='cash': return f'现金流为负 {v[0]} · 整月停业 {v[1]}'
    if q['kind']=='rank': return ' > '.join(v)
    if isinstance(v,list): return '；'.join(map(str,v))
    return str(v)+q.get('unit','')


def visible(questions,perms):
    return [q for q in questions if q['kind'] not in CLOSED and (q['kind'] not in TEXT or perms['text'])]


def summary_sheet(summary):
    rows=[]
    for i,q in enumerate(summary,1):
        for g in q.get('groups',[q]):
            base = [i,q['title'],g.get('label',''),g['answered'],g.get('average',''),q.get('unit','')]
            for item in g['options']:
                pct = f"{item['count'] / g['answered']:.2%}" if g['answered'] else '0%'
                rows.append(base+[item['label'],item['count'],pct,''])
            for txt in g.get('texts',[]):
                rows.append(base+['','','',txt])
            if not g['options'] and not g.get('texts'):
                rows.append(base+['','','',''])
    return ['题号','题目','分组','作答人数','均值','单位','选项（排序题为首选）','人数','人数占比','开放题内容'],rows


def handle(h,db,path,body,user,admin,post):
    if path not in ('/api/stats-share','/api/stats-public','/api/stats-detail','/api/stats-export'):
        return False
    check(post,'请使用 POST',405)
    if path=='/api/stats-share':
        check(user,'请先登录',401)
        h.rate('stats-share',60)
        h.reply(manage(db,user,admin,body))
        return True
    export = path=='/api/stats-export'
    h.rate('stats-export' if export else 'stats-read',10 if export else 180)
    grant,perms,no_copy,schema = resolve(db,body.get('token'))
    if export:
        check(perms['export'],'该链接未授权导出',403)
        check(perms['individual'] or not body.get('fields'),'仅授权导出汇总',403)
    server=sys.modules[h.dispatch.__module__]
    kind = grant['kind']
    migrated=history_import.online_count(db,kind) if kind in META else 0
    questions = [q for step in schema['steps'] for q in step['questions']]
    if path=='/api/stats-detail' or (export and perms['individual']):
        check(perms['individual'],'该链接未授权查看单份答卷',403)
        qs=visible(questions,perms)
        if not export:
            serial=body.get('serial')
            check(type(serial) is int and 1<=serial<=2147483647,'答卷编号无效')
            record = next(records(server,db,grant,True,serial),None)
            check(record,'找不到该份答卷',404)
            a,submitted,ip = record
            prefix='TS' if kind=='tourist' else 'OP' if kind=='operator' else 'R'
            offset=META[kind][2] if kind in META and not migrated and grant['source']=='online' else 0
            detail=dict(serial=serial,code=f'{prefix}-{serial+offset:03}',submitted=submitted,answers=[
                dict(id=q['id'],title=q['title'],value=value(q,a.get(q['id']))) for q in qs])
            if perms['ip']: detail['ip']=ip
            h.reply(detail)
            return True
        allowed=[key for key in insights.EXPORT_FIELDS if key!='ip' or perms['ip']]
        if kind in META:
            if grant['source']=='original':
                output=server.FILES[kind].read_bytes()
            else:
                rows,notes=[],[]
                fields=body.get('fields',[])
                suggestions=isinstance(fields,list) and 'suggestions' in fields
                if suggestions:
                    check(perms['text'],'未授权导出开放题原文',403)
                    body={**body,'fields':[k for k in fields if k!='suggestions']}
                for i,(a,submitted,_) in enumerate(records(server,db,grant,True),1):
                    rows.append(server.online_row(kind,i,submitted[:10],a,migrated))
                    if suggestions:notes.append([a.get('21' if kind=='tourist' else '18') or '无'])
                check(rows,'暂无答卷')
                output=server.FILES[kind].read_bytes() if len(rows)==migrated else online_export(server.FILES[kind],rows,kind=='tourist',migrated)
                if suggestions:output=insights.append_fields(output,['其他建议'],notes)
        else:
            headers = ['答卷编号','提交时间']+[q['title'] for q in qs]
            rows = [[f'R-{i:03}',submitted]+[value(q,a.get(q['id'])) for q in qs]
                    for i,(a,submitted,_) in enumerate(records(server,db,grant,True),1)]
            output=custom_export(server.FILES['tourist'],headers,rows)
        output=insights.extra_columns(db,server,kind,grant['source'],body,output,allowed)
        h.reply(output,mime=MIME,filename='问卷明细.xlsx')
        return True
    else:
        answers = [a for a,_,_ in records(server,db,grant)]
        summary = [aggregate(kind,q,answers,perms['text']) for q in questions]
        if not export:
            h.reply(dict(title=schema['title'],source=grant['source'],total=len(answers),expires=grant['expires'],
                         noCopy=no_copy,permissions=perms,template=kind in META,questions=summary))
            return True
        headers,rows = summary_sheet(summary)
    output=custom_export(server.FILES['tourist'],headers,rows)
    h.reply(output,mime=MIME,filename='问卷明细.xlsx' if perms['individual'] else '问卷统计.xlsx')
    return True
