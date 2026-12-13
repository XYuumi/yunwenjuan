"""Author-managed display strings. The canonical schema and stored answers never change."""
import hashlib
import json
from backend.surveys.models import check, valid_text
from backend.surveys.original_locales import ORIGINAL_LOCALES
from backend.platform.operations import log
from backend.surveys.distribute import schedule
from backend.surveys.survey import SCHEMA

LANGS=('zh-CN','zh-TW','en-US','ja-JP','ko-KR','fr-FR','es-ES')
HINTS={'operator':'每家住宿设施填写一份。旺季为 5—10 月，淡季为 11 月至次年 4 月。',
       'tourist':'请年满 18 周岁、2023 年 11 月以来到访过迪庆州的游客填写。'}

def init(db):
    db.execute("""CREATE TABLE IF NOT EXISTS translations (
       kind TEXT, lang TEXT, fingerprint TEXT, draft TEXT, live TEXT,
       revision INTEGER NOT NULL, PRIMARY KEY(kind,lang))""")

def strings(kind,schema,translation=None):
    result={}
    original=translation is None
    def put(key,value):
        if value: result[key]=value
    qt=[q for step in schema['steps'] for q in step['questions']]
    if original:
        put('title',{'tourist':'迪庆州游客调查问卷','operator':'迪庆州住宿经营者调查问卷'}.get(kind,schema['title']))
        put('intro',schema['intro'])
        put('hint',HINTS.get(kind))
        names=[s['name'] for s in schema['steps']]
        items=qt
    else:
        for k in ('title','intro','hint'):put(k,translation.get(k))
        names=translation['stepNames']
        items=translation['questions']
    for i,name in enumerate(names):put('step.'+str(i),name)
    for q,item in zip(qt,items):
        prefix=q['id']+'.'
        for k in ('title','placeholder','secondTitle'):
            put(prefix+k,item.get(k))
        for field in ('options','factors','offseason','secondOptions'):
            for n,v in enumerate(item.get(field,[])):put(prefix+field+'.'+str(n),v)
        if original and q['kind']=='cash':
            put(prefix+'secondTitle','近三年是否在淡季整月停业过？')
            put(prefix+'secondOptions.0','是')
            put(prefix+'secondOptions.1','否')
    return result

def fingerprint(schema):
    return hashlib.sha256(json.dumps(schema,sort_keys=True).encode()).hexdigest()

def material(db,kind,schema):
    fp=fingerprint(schema)
    source=strings(kind,schema)
    closing=schedule(db,kind)['closing']
    if closing:source['closing']=closing
    result={}
    for lang,tr in ORIGINAL_LOCALES.get(kind,{}).items():
        values=strings(kind,schema,tr)
        result[lang]=dict(revision=0,live=values,draft=values)
    if kind in SCHEMA:
        from backend.surveys.traditional_originals import TRADITIONAL
        result['zh-TW']=dict(revision=0,live=TRADITIONAL[kind],draft=TRADITIONAL[kind])
    for row in db.execute('SELECT * FROM translations WHERE kind=?',(kind,)):
        if row['fingerprint']!=fp: continue
        def decode(k):
            values=json.loads(row[k])
            if values.get('_closing')!=closing:
                values.pop('closing',None)
            values.pop('_closing',None)
            return values
        result[row['lang']]=dict(revision=row['revision'],live=decode('live'),draft=decode('draft'))
    return source,result,fp

def visible(db,kind,schema):
    source,data,_=material(db,kind,schema)
    return dict(source=source,versions={k:v['live'] for k,v in data.items() if v['live']})

def handle(h,db,body,user,owns):
    kind=body.get('kind')
    db.execute('BEGIN IMMEDIATE')
    check(type(kind)==str and user and owns(db,user,kind),'需要问卷管理权限',403)
    row=db.execute('SELECT schema FROM published WHERE kind=?',(kind,)).fetchone()
    check(row or kind in SCHEMA,'问卷不存在',404)
    schema=SCHEMA[kind] if kind in SCHEMA else json.loads(row[0])
    source,data,fp=material(db,kind,schema)
    action=body.get('action','read')
    tag=hashlib.sha256((fp+source.get('closing','')).encode()).hexdigest()
    if action=='read':
        db.commit()
        return h.reply(dict(source=source,versions=data,tag=tag,schema=schema))
    lang=body.get('lang')
    check(action in ('save','publish','withdraw') and lang in LANGS)
    old=data.get(lang,dict(revision=0,live={},draft={}))
    check(body.get('tag')==tag and type(body.get('revision'))==int and body['revision']==old['revision'],'内容已更新，请刷新重试',409)
    draft=body.get('values',{})
    live=old['live']
    if action=='withdraw':
        check(live,'内容已更新，请刷新重试',409)
        live={}
        draft=old['draft']
    else:
        check(type(draft)==dict and set(draft)<=set(source),'译文与原问卷不匹配')
        for k,v in draft.items():
            check(valid_text(v,2400 if k=='intro' else 900 if k in ('closing','hint') else 360),'请检查译文长度')
        if action=='publish':
            check(set(draft)==set(source),'请补齐译文后再发布')
            groups={}
            for key,value in draft.items():
                if key.count('.')==2:
                    seen=groups.setdefault(key.rsplit('.',1)[0],set())
                    check(value.strip() not in seen,'同一题的译文选项不能重复')
                    seen.add(value.strip())
            live=draft
    def encode(values):
        return json.dumps(dict(values,_closing=source.get('closing','')),ensure_ascii=False)
    rev=old['revision']+1
    db.execute('INSERT OR REPLACE INTO translations VALUES (?,?,?,?,?,?)',(kind,lang,fp,encode(draft),encode(live),rev))
    log(db,user,{'save':'保存译文','publish':'发布译文','withdraw':'撤回译文'}[action],kind,lang)
    db.commit()
    h.reply(dict(revision=rev,live=live,draft=draft))
