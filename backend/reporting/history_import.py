"""Admin-only metadata for existing survey responses. The workbooks are read-only."""
import csv
import hashlib
import hmac
import io
import ipaddress
import json
import re
from datetime import datetime
from backend.surveys.models import check

COLUMNS = ['问卷编号', '提交日期', '提交IP', '提交时间', '开始时间']
NAMES = {'tourist': '游客', 'operator': '住宿经营者'}
REGIONS = {'tourist': '常住地', 'operator': '所在区域'}


def index_records(kind, source):
    headers, rows = source
    key, day = headers.index('问卷编号'), headers.index('提交日期')
    region = headers.index(REGIONS[kind])
    index = {row[key]: (row[day], row[region]) for row in rows}
    if len(index) != len(rows) or not all(index):
        raise ValueError('原表问卷编号缺失或重复')
    for value, _ in index.values():
        datetime.strptime(value, '%Y-%m-%d')
    return index


def template(kind, index):
    output = io.StringIO(newline='')
    writer = csv.writer(output)
    writer.writerow([*COLUMNS[:2], REGIONS[kind], *COLUMNS[2:]])
    writer.writerows([code, day, region, '', '', ''] for code, (day, region) in index.items())
    return NAMES[kind] + '-IP与时间导入模板.csv', output.getvalue().encode('utf-8-sig')


def existing(db, kind):
    rows = db.execute('SELECT code,day,ip,started,submitted FROM historical_details WHERE kind=?', (kind,))
    return {(code, day): (ip, start, end) for code, day, ip, start, end in rows}


def details(db, kind, index):
    saved = existing(db, kind)
    result = []
    for code, (day, _) in index.items():
        ip, start, end = saved.get((code, day), ('', '', ''))
        duration = None
        if start and end:
            duration = int((datetime.fromisoformat(end) - datetime.fromisoformat(start)).total_seconds())
        result.append([ip, start, end, duration])
    return result


def parse_day(value):
    try:
        return datetime.strptime(value.replace('/', '-'), '%Y-%m-%d').date().isoformat()
    except ValueError:
        raise ValueError('提交日期应为 YYYY-MM-DD，请保留模板中的日期')


def parse_time(value, day, label):
    if not value:
        return ''
    parts = value.replace('T', ' ').split()
    if len(parts) == 2 and parse_day(parts[0]) != day:
        raise ValueError(label + '中的日期与原始提交日期不符')
    if len(parts) not in (1, 2) or not re.fullmatch(r'[0-9]{1,2}:[0-9]{2}:[0-9]{2}', parts[-1]):
        raise ValueError(label + '请填写到秒，格式为 HH:mm:ss')
    try:
        return day + ' ' + datetime.strptime(parts[-1], '%H:%M:%S').strftime('%H:%M:%S')
    except ValueError:
        raise ValueError(label + '超出有效时间范围')


def parse_rows(text, region_label):
    check(isinstance(text, str) and 0 < len(text) <= 100000, '请上传 CSV 或粘贴含表头的表格，最多 10 万字符')
    text = text.strip('\ufeff\r\n ')
    delimiter = '\t' if '\t' in text.partition('\n')[0] else ','
    reader = csv.reader(io.StringIO(text, newline=''), delimiter=delimiter, strict=True)
    try:
        headers = [col.strip().replace(' ', '') for col in next(reader, [])]
        columns = set(headers)
        check(len(columns) == len(headers) and set(COLUMNS[:2]) <= columns <= set(COLUMNS) | {region_label}
              and columns.intersection(COLUMNS[2:]), '请使用模板表头，保留问卷编号、提交日期及至少一项待导入字段')
        for row in reader:
            if any(cell.strip() for cell in row):
                check(reader.line_num <= 2000, '行数过多，请检查文件')
                yield reader.line_num, headers, [cell.strip() for cell in row]
    except csv.Error:
        check(False, f'第 {reader.line_num} 行格式错误，请检查引号和分隔符')


def plan(db, kind, index, body):
    commit = 'token' in body
    if commit:
        db.execute('BEGIN IMMEDIATE')
    saved = existing(db, kind)
    seen, changes, errors = set(), [], []
    skipped = 0
    region_label = REGIONS[kind]
    for line, headers, row in parse_rows(body.get('text'), region_label):
        record = dict(zip(headers, row))
        code = record.get(COLUMNS[0], '')
        try:
            if len(row) != len(headers):
                raise ValueError('列数与表头不符，请保留空列或整列删除')
            if code not in index:
                raise ValueError('编号不属于当前问卷，请核对原表')
            if code in seen:
                raise ValueError('同一编号出现多次')
            seen.add(code)
            day, region = index[code]
            if parse_day(record[COLUMNS[1]]) != day:
                raise ValueError('提交日期与原表不符，原日期为 ' + day)
            if record.get(region_label) and record[region_label] != region:
                raise ValueError(f'{region_label}与原表不符，原表为「{region}」，请检查是否错行')
            ip, end, start = (record.get(c, '') for c in COLUMNS[2:])
            if ip:
                try:
                    if '%' in ip:
                        raise ValueError()
                    ip = str(ipaddress.ip_address(ip))
                except ValueError:
                    raise ValueError('请填写有效的 IPv4 或 IPv6 地址')
            end = parse_time(end, day, '提交时间')
            start = parse_time(start, day, '开始时间')
            old = saved.get((code, day), ('', '', ''))
            new = tuple(a or b for a, b in zip((ip, start, end), old))
            if new == old:
                skipped += 1
                continue
            if new[1] and (not new[2] or new[1] > new[2]):
                raise ValueError('请填写提交时间，开始时间不能晚于提交时间')
            replaced = [name for name, a, b in zip(['提交IP', '开始时间', '提交时间'], old, new) if a and a != b]
            if replaced and body.get('overwrite') is not True:
                raise ValueError('、'.join(replaced) + '已有不同记录，如需替换请勾选允许覆盖')
            changes.append(dict(code=code, day=day, region=region, old=old, new=new, replaced=replaced))
        except ValueError as exc:
            errors.append(f'第 {line} 行 {code[:24]}　{exc}')
    check(seen or errors, '未找到数据行，请连同表头复制')
    result = dict(changes=changes, errors=errors, skipped=skipped)
    if errors or not changes:
        check(not commit, '数据已变化或无可导入内容，请重新预览', 409)
        return result
    secret = db.execute('SELECT secret FROM config').fetchone()[0]
    payload = json.dumps([kind, body['text'], body.get('overwrite') is True, changes]).encode()
    token = hmac.new(secret.encode(), payload, hashlib.sha256).hexdigest()
    if not commit:
        return dict(result, token=token)
    check(isinstance(body['token'], str) and hmac.compare_digest(token, body['token']),
          '记录或导入内容已变化，请重新预览', 409)
    db.executemany("""INSERT INTO historical_details(kind,code,day,ip,started,submitted) VALUES (?,?,?,?,?,?)
                   ON CONFLICT(kind,code,day) DO UPDATE SET
                   ip=excluded.ip, started=excluded.started, submitted=excluded.submitted""",
                   [(kind, r['code'], r['day'], *r['new']) for r in changes])
    if online_count(db,kind):
        for r in changes:
            token=db.execute('SELECT token FROM online_origins WHERE kind=? AND code=? AND day=?',
                             (kind,r['code'],r['day'])).fetchone()
            check(token,'未找到原答卷，已取消补录',409)
            ip,start,end=r['new']
            seconds=int((datetime.fromisoformat(end)-datetime.fromisoformat(start)).total_seconds())
            check(db.execute('UPDATE answers SET created=? WHERE kind=? AND token=?',
                             (beijing(end),kind,token[0])).rowcount==1,'未找到在线答卷',409)
            check(db.execute('UPDATE details SET ip=?,started=?,duration=? WHERE token=?',
                             (ip,beijing(start),seconds,token[0])).rowcount==1,'缺少在线答卷详情',409)
    db.commit()
    return dict(count=len(changes))


def init(db):
    db.execute("""CREATE TABLE IF NOT EXISTS online_origins(
        kind TEXT NOT NULL, serial INTEGER NOT NULL, token TEXT NOT NULL UNIQUE,
        code TEXT NOT NULL, day TEXT NOT NULL, PRIMARY KEY(kind,serial), UNIQUE(kind,code))""")


def online_count(db,kind):
    return db.execute('SELECT count(*) FROM online_origins WHERE kind=?',(kind,)).fetchone()[0]


def beijing(value):
    return datetime.strptime(value,'%Y-%m-%d %H:%M:%S').isoformat()+'+08:00'


def move_online(db, originals, indices):
    """Explicit, atomic one-time transfer. Never infer an IP, timestamp or respondent identity."""
    import secrets
    from backend.surveys.models import original_answers
    from backend.platform import operations
    from backend.surveys.survey import META
    with db:
        db.execute('BEGIN IMMEDIATE')
        for kind,(_,_,expected) in META.items():
            source=originals[kind][1]
            index=indices[kind]
            check(len(index)==len(source)==expected,'原始答卷数量不符')
            count=online_count(db,kind)
            if count:
                check(count==expected,'迁移记录不完整')
                continue
            for table in ('answers','stats_shares','report_filters'):
                check(not db.execute('SELECT 1 FROM '+table+' WHERE kind=? LIMIT 1',(kind,)).fetchone(),
                      '已有在线数据、分享或筛选条件，请先检查')
            check(not db.execute("SELECT 1 FROM response_reviews WHERE kind=? AND source='online'",(kind,)).fetchone(),
                  '已有在线复核记录')
            for n,((code,(day,_)),row,info) in enumerate(zip(index.items(),source,details(db,kind,index)),1):
                ip,start,end,seconds=info
                check(ip and start and end and end[:10]==day and seconds>=0,'缺失原始信息或日期不符')
                check(row[0]==n and row[30 if kind=='tourist' else 1]==code,'原问卷编号不匹配')
                token=secrets.token_hex(32)
                payload=json.dumps(original_answers(kind,row),ensure_ascii=False)
                db.execute('INSERT INTO answers(kind,token,created,content) VALUES (?,?,?,?)',
                           (kind,token,beijing(end),payload))
                db.execute('INSERT INTO details VALUES (?,?,?,?)',(token,ip,beijing(start),seconds))
                db.execute('INSERT INTO online_origins VALUES (?,?,?,?,?)',(kind,n,token,code,day))
            db.execute("UPDATE response_reviews SET source='online' WHERE kind=? AND source='original'",(kind,))
            operations.log(db,'admin','迁入在线新增',kind,f'{expected} 份，保留原表编号、复核和提交信息')
