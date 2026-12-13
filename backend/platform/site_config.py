"""Validated public site information. Only platform administrators may update it."""
import json
import re
from html import escape
from backend.surveys.models import check

BRAND_FIELDS = dict(loginTitle=40, loginIntro=90, surveyBrand=48, doneTitle=36, doneNote=120, accent=7)
DEFAULTS = {
    **dict.fromkeys(BRAND_FIELDS, ''),
    'name': '云问卷', 'tagline': '在线问卷与数据分析平台',
    'description': '创建、发布与管理在线问卷，收集反馈并导出 Excel 数据。',
    'domain': '', 'company': '', 'icp': '', 'police': '', 'email': '', 'phone': '',
}
LIMITS = dict(name=20, tagline=40, description=160, domain=150, company=80,
              icp=48, police=60, email=100, phone=32)


def read(db):
    row = db.execute('SELECT content FROM site_settings WHERE id=1').fetchone()
    return {**DEFAULTS, **json.loads(row[0])} if row else DEFAULTS.copy()


def validate(body):
    data = {}
    for field, limit in LIMITS.items():
        text = body.get(field)
        check(isinstance(text, str) and len(text) <= limit and text.isprintable(), '网站信息包含无效字符或长度超限')
        data[field] = text.strip()
    check(data['name'] and data['tagline'] and data['description'], '请填写网站名称、简介和描述')
    if data['domain']:
        host = re.sub(r'^https?://', '', data['domain'].lower()).rstrip('/')
        try:
            host = host.encode('idna').decode('ascii')
        except UnicodeError:
            check(False, '网站域名格式不正确')
        labels = host.split('.')
        check(2 <= len(labels) and len(host) <= LIMITS['domain'] and not labels[-1].isdigit()
              and all(re.fullmatch(r'[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?', label) for label in labels),
              '请填写有效的域名，不含端口、路径或参数')
        data['domain'] = host
    if data['email']:
        check(re.fullmatch(r'[\w.+-]+@[\w.-]+\.[\w-]+', data['email']), '请输入有效的联系邮箱')
    if data['phone']:
        check(re.fullmatch(r'[+0-9() （）-]{5,32}', data['phone']), '请核对联系电话')
    if data['police']:
        check(re.search(r'[0-9]', data['police']), '请填写包含数字的公安备案号')
    for name,limit in BRAND_FIELDS.items():
        value=body.get(name,'')
        check(type(value) is str and value.isprintable() and len(value)<=limit,'品牌信息无效')
        data[name]=value.strip()
    check(not data['accent'] or re.fullmatch(r'#[0-9a-fA-F]{6}',data['accent']),'品牌色无效')
    return data


def save(db, body):
    data = validate({**{k:v for k,v in read(db).items() if k in BRAND_FIELDS},**body})
    db.execute('INSERT OR REPLACE INTO site_settings(id,content) VALUES(1,?)',
               (json.dumps(data, ensure_ascii=False),))
    db.commit()
    return data


def html(template, site):
    values = {'name': site['name'], 'title': site['name'] + ' · ' + site['tagline'],
              'description': site['description']}
    return re.sub(r'\{\{(name|title|description)\}\}', lambda m: escape(values[m[1]]), template).encode()
