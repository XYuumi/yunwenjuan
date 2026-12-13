"""Private report presets, response review history and filtered exports."""
import json
import re
import sys
from backend.surveys.models import canonical, check, custom_row, valid_text
from backend.surveys.survey import META
from backend.reporting import history_import
from backend.reporting.workbook import custom_export, append_fields

FILTERS = {'duration','keyword', 'groupBy', 'pick', 'from', 'until', 'channel', 'review', 'compareFrom', 'compareTo'}
RULE_OPS = {'eq', 'ne', 'gte', 'gt', 'lt', 'lte', 'has', 'empty', 'text'}
ROUTE = re.compile(r'/api/insights/(tourist|operator|q[a-f0-9]{16})/(online|original)/(save|delete|review|export|chart)')


def valid_settings(settings):
    """Validate old flat presets as well as bounded question rules and chart selections."""
    if not isinstance(settings, dict) or not settings.keys() <= FILTERS | {'rules', 'selection', 'logic'}:
        return False
    if settings.get('logic', 'all') not in ('any', 'all'):
        return False
    if any(not isinstance(v, str) or len(v) > 300 for k, v in settings.items() if k in FILTERS):
        return False
    for key, limit in [('rules', 10), ('selection', 40)]:
        rules = settings.get(key, [])
        if not isinstance(rules, list) or len(rules) > limit:
            return False
        for item in rules:
            if not isinstance(item, dict) or item.keys() != {'field', 'op', 'value'}:
                return False
            if not all(isinstance(v, str) for v in item.values()) or item['op'] not in RULE_OPS:
                return False
            if not re.fullmatch(r'[1-9][0-9]{0,3}(?:\.[0-9]{1,3})?', item['field']):
                return False
            val = item['value']
            if len(val) > 300 or (not val and item['op'] not in ('has', 'empty')):
                return False
    return True


def init(db):
    db.execute('''CREATE TABLE IF NOT EXISTS report_filters (
        username TEXT, kind TEXT, source TEXT, name TEXT, payload TEXT,
        PRIMARY KEY(username,kind,source,name))''')
    db.execute('''CREATE TABLE IF NOT EXISTS response_reviews (
        id INTEGER PRIMARY KEY, kind TEXT, source TEXT, serial INTEGER,
        author TEXT, created TEXT, state TEXT, comment TEXT)''')
    db.execute('CREATE INDEX IF NOT EXISTS reviews_by_form ON response_reviews(kind,source,id)')


def context(db, user, kind, group, owner, count):
    presets = [{'name': name, 'settings': json.loads(payload)} for name, payload in db.execute(
        'SELECT name,payload FROM report_filters WHERE username=? AND kind=? AND source=? ORDER BY name',
        (user,kind,group))]
    out = {'presets': presets}
    if not owner:
        return out
    reviews = {}
    for serial, author, created, state, comment in db.execute(
            'SELECT serial,author,created,state,comment FROM response_reviews WHERE kind=? AND source=? ORDER BY id',
            (kind,group)):
        reviews.setdefault(serial, []).append(dict(author=author,created=created,state=state,comment=comment))
    out['reviews'] = reviews
    if group == 'online':
        from backend.surveys import distribute
        stats = distribute.report(db, kind)
        tokens = db.execute('SELECT token FROM answers WHERE kind=? ORDER BY id LIMIT ?', (kind,count))
        out.update(channels=stats['rows'], channelIds=[stats['by_token'].get(t,'') for t, in tokens])
    return out


EXPORT_FIELDS={'ip':'提交 IP','started':'开始时间','submitted':'提交时间','duration':'填写时长（秒）'}


def extra_columns(db,server,kind,group,body,data,allowed,serials=None):
    requested=body.get('fields',[])
    check(type(requested) is list and all(type(k) is str and k in EXPORT_FIELDS for k in requested),'无效的导出字段')
    check(all(k in allowed for k in requested),'未授权导出这些信息',403)
    if not requested:return data
    keys=[k for k in EXPORT_FIELDS if k in requested and (kind in META or k!='submitted')]
    if not keys:return data
    if group=='original':
        details=history_import.details(db,kind,server.HISTORY[kind])
    else:
        details=[[ip or '',(start or '')[:19].replace('T',' '),end[:19].replace('T',' '),length]
                 for ip,start,end,length in db.execute("""SELECT ip,started,created,duration FROM answers
                          LEFT JOIN details USING(token) WHERE kind=? ORDER BY id""",(kind,))]
    if serials is not None: details=[details[i-1] for i in serials]
    columns=[list(EXPORT_FIELDS).index(k) for k in keys]
    return append_fields(data,[EXPORT_FIELDS[k] for k in keys],[[row[j] for j in columns] for row in details])


def _file(db, server, kind, group, serials):
    # These are 1-based positions in the same append-only order as the result endpoint.
    if group == 'original':
        headers, source = server.ORIGINAL[kind]
        check(max(serials) <= len(source), '数据已变化，请刷新页面')
        rows = [source[n-1] for n in serials]
    else:
        items = None
        if kind in META:
            headers = [*server.ORIGINAL[kind][0], '其他建议']
        else:
            schema = json.loads(db.execute('SELECT schema FROM published WHERE kind=?',(kind,)).fetchone()[0])
            items = schema['steps'][0]['questions']
            headers = ['序号', '提交时间'] + [q['title'] for q in items]
        rows = []
        selected = set(serials)
        migrated=history_import.online_count(db,kind) if kind in META else 0
        for n,(created,content) in enumerate(db.execute(
                'SELECT created,content FROM answers WHERE kind=? ORDER BY id', (kind,)),1):
            if n not in selected:
                continue
            a = json.loads(content)
            if items is not None:
                row = [f'R-{n:03}',created[:19].replace('T',' ')] + custom_row(items,a)
            else:
                if (kind == 'tourist' and '22' in a) or (kind == 'operator' and isinstance(a.get('18'),list)):
                    a = canonical(kind,a)
                row = server.online_row(kind,n,created[:10],a,migrated) + [a.get('21' if kind=='tourist' else '18','')]
            rows.append(row)
        check(len(rows) == len(serials), '数据已变化，请刷新页面')
    clean = [['' if v is None else v for v in row] for row in rows]
    return custom_export(server.FILES['tourist'],headers,clean)


def handle(h, db, path, body, user, admin, post):
    match = ROUTE.fullmatch(path)
    if not match:
        return False
    check(post, '请使用 POST', 405)
    check(user, '请先登录', 401)
    # Reuse the running server (also when started as __main__).
    server = sys.modules[getattr(getattr(h, 'dispatch', None), '__module__', type(h).__module__)]
    from backend.platform import operations
    kind, group, action = match.groups()
    check(kind in META or group=='online')
    if group=='original':
        check(not history_import.online_count(db,kind),'答卷已转入在线新增，请刷新页面',409)
    check(db.execute('SELECT 1 FROM forms WHERE kind=?',(kind,)).fetchone(), '问卷不存在',404)
    level = server.rights(db,user,kind)
    check(level, '尚未获得对应权限',403)
    result = {'ok': True}
    scope = (user,kind,group)
    if action in ('save','delete'):
        name = body.get('name')
        check(valid_text(name,32) and name == name.strip(), '请填写方案名称，最多 32 个字符')
        if action=='delete':
            db.execute('DELETE FROM report_filters WHERE username=? AND kind=? AND source=? AND name=?', (*scope,name))
        else:
            settings = body.get('settings')
            check(valid_settings(settings),'筛选条件无效或过长')
            check(db.execute('SELECT count(*) FROM report_filters WHERE username=? AND kind=? AND source=? AND name<>?',
                             (*scope,name)).fetchone()[0]<25,'最多保存 25 个方案，请先删除旧方案')
            db.execute('INSERT OR REPLACE INTO report_filters VALUES (?,?,?,?,?)',
                       (*scope,name,json.dumps(settings,ensure_ascii=False)))
    elif action=='review':
        check(server.owns(db,user,kind),'仅发布者或管理员可以复核',403)
        n, state, comment = body.get('serial'),body.get('state'),body.get('comment','')
        total = len(server.ORIGINAL[kind][1]) if group=='original' else db.execute(
            'SELECT count(*) FROM answers WHERE kind=?',(kind,)).fetchone()[0]
        check(type(n) is int and 1<=n<=total,'找不到该份答卷')
        check(state in ('ok','follow','flagged') and (comment=='' or valid_text(comment,240)),'请检查复核状态和备注')
        created = server.now().strftime('%Y-%m-%d %H:%M:%S')
        db.execute('INSERT INTO response_reviews(kind,source,serial,author,created,state,comment) VALUES (?,?,?,?,?,?,?)',
                   (kind,group,n,user,created,state,comment))
        result.update(author=user,created=created,state=state,comment=comment)
        operations.log(db,user,'答卷复核',kind,f'{group} #{n} · {state}')
    else:
        check(level=='export','尚未获得导出权限',403)
        if action=='export':
            ids = body.get('serials')
            check(isinstance(ids,list) and ids and all(type(v) is int and v>0 for v in ids)
                  and ids==sorted(set(ids)), '请选择有效的答卷')
            db.execute('BEGIN IMMEDIATE')
            data = _file(db,server,kind,group,ids)
            data = extra_columns(db,server,kind,group,body,data,EXPORT_FIELDS if server.owns(db,user,kind) else (),ids)
            operations.log(db,user,'筛选导出',kind,f'{group} · {len(ids)} 份')
            db.commit()
            h.reply(data,mime='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                    filename=f'{kind}-筛选结果-{len(ids)}份.xlsx')
            return True
        operations.log(db,user,'图表下载',kind,group)
    db.commit()
    h.reply(result)
    return True
