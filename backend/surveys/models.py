"""Shared validation, response decoding and typed exports for survey reports."""
from datetime import date
import re, base64, struct, binascii


class Problem(Exception):
    pass


def check(ok, msg='请求参数有误', status=400):
    if not ok:
        raise Problem(status, msg)


def valid_text(t,limit):
    return isinstance(t,str) and 1<=len(t)<=limit and bool(t.strip()) and all(c.isprintable() or c in '\u3000\n\r' for c in t)


CHOICES={'one','multi','dropdown','yesno'}
TYPES=CHOICES|{'text','long','number','email','date','rating','nps','matrix','picture','rank','file','slider','signature'}



def decode_blob(value,limit,accept):
    check(type(value) is str and len(value)<=(limit+2)*4//3+50,'文件超出大小限制')
    header,_,encoded=value.partition(',')
    mime=header[5:-7]
    check(header=='data:'+mime+';base64' and mime in accept,'文件格式不支持')
    try:
        binary=base64.b64decode(encoded,validate=True)
    except (binascii.Error,ValueError):
        check(False,'文件无法读取')
    check(16<len(binary)<=limit,'文件大小不符合要求')
    if mime=='application/pdf':
        check(binary.startswith(b'%PDF-') and binary.rstrip().endswith(b'%%EOF'),'PDF 格式有误')
    elif mime=='image/png':
        check(binary.startswith(b'\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR') and binary.endswith(b'IEND\xaeB\x60\x82') and b'IDAT' in binary and len(binary)>50,'PNG 格式有误')
        w,h=struct.unpack('>II',binary[16:24])
        check(w and h and w*h<=24000000,'图片尺寸过大')
    else:
        check(binary.startswith(b'\xff\xd8\xff') and binary.endswith(b'\xff\xd9'),'JPEG 格式有误')
    return mime,binary


def upload(value,signature):
    if signature:
        return ('签名.png',*decode_blob(value,1048576,('image/png',)))
    check(type(value) is dict and valid_text(value.get('name'),120) and not re.search(r'[\\/:*?"<>|\r\n]',value['name']),'请检查附件名称')
    mime,data=decode_blob(value.get('data'),1048576,('image/jpeg','image/png','application/pdf'))
    check(value['name'].lower().endswith({'image/png':'.png','image/jpeg':('.jpg','.jpeg'),'application/pdf':'.pdf'}[mime]),'文件类型与扩展名不一致')
    return value['name'],mime,data


DESIGN_VALUES = {
    'shape': ('soft', 'round', 'crisp'),
    'spacing': ('normal', 'airy', 'compact'),
    'align': ('left', 'center'),
    'position': ('center', 'top', 'bottom'),
}


CONDITION_SOURCES=CHOICES|{'picture'}


def display_condition(raw,items,i):
    """Preserve single-rule payloads from older publications and drafts."""
    error=f'请重新设置第 {i} 题的显示条件'
    check(type(raw)==dict,error)
    group='rules' in raw
    rules=raw['rules'] if group else [raw]
    check(type(rules)==list and 1<=len(rules)<=30,error)
    check(not group or raw.get('match') in ('all','any'),error)
    normalized=[]
    for rule in rules:
        check(type(rule)==dict and re.fullmatch(r'[1-9][0-9]?',str(rule.get('id',''))) and
              0<int(rule['id'])<i,'关联题必须在当前题前面')
        src=items[int(rule['id'])-1]
        check(src['kind'] in CONDITION_SOURCES and rule.get('value') in src['options'],error)
        pair=dict(id=src['id'],value=rule['value'])
        check(pair not in normalized,error)
        if raw.get('match')=='all' and src['kind']!='multi':
            check(all(r['id']!=src['id'] for r in normalized),error)
        normalized.append(pair)
    return dict(match=raw['match'],rules=normalized) if group else normalized[0]


def shown(when,allowed,answers):
    def matches(rule):
        value=answers.get(rule['id'])
        return rule['id'] in allowed and rule['value'] in (value if type(value)==list else [value])
    combine=any if when.get('match')=='any' else all
    return combine(matches(r) for r in when.get('rules',[when]))


def custom_schema(body):
    qs=body.get('questions')
    check(valid_text(body.get('title'),64) and type(qs)==list and 1<=len(qs)<=30,'请填写标题，并设置 1 至 30 道题')
    theme=body.get('theme','blue')
    intro=body.get('intro','')
    check(theme in ('blue','green','purple','orange') and (intro=='' or valid_text(intro,800)),'请检查问卷说明和外观')
    design=body.get('design',{})
    check(type(design)==dict)
    accent,font,cover,back=(design.get(k,'') for k in ('accent','font','cover','back'))
    check(font in ('','sans','serif','mono') and back in ('','mist','paper','dots','plain'))
    check(type(accent)==str and (not accent or re.fullmatch(r'#[0-9a-fA-F]{6}',accent)) and type(cover)==str)
    check(all(design[k] in values for k,values in DESIGN_VALUES.items() if k in design))
    items=[]
    total_bytes=len(decode_blob(cover,163840,('image/jpeg','image/png'))[1]) if cover else 0
    for i,q in enumerate(qs,1):
        check(type(q)==dict and valid_text(q.get('title'),120) and type(q.get('kind'))==str and q['kind'] in TYPES,f'请检查第 {i} 题标题')
        mode=q['kind']
        item=dict(id=str(i),title=q['title'],kind=mode,required=q.get('required',True) is not False)
        if q.get('pageBreak') is True: item['pageBreak']=True
        if mode in CHOICES or mode in ('matrix','picture','rank'):
            key='factors' if mode=='matrix' else 'options'
            values=['是','否'] if mode=='yesno' else q.get(key,[])
            check(type(values)==list and (1 if mode=='matrix' else 2)<=len(values)<=20 and
                  all(valid_text(v,80) and '\n' not in v for v in values) and len(set(values))==len(values),
                  f'请检查第 {i} 题的选项或矩阵行，内容不可留空或重复')
            item[key]=values
        if mode=='rank':
            check(len(values)<=12,'排序题最多 12 个选项')
        if mode=='picture':
            pictures=q.get('images')
            check(type(pictures) is list and len(pictures)==len(values)<=8,'请为每项添加一张图片，最多 8 张')
            for picture in pictures:
                total_bytes+=len(decode_blob(picture,163840,('image/jpeg','image/png'))[1])
            check(total_bytes<=3145728,'问卷图片合计不能超过 3 MB')
            item['images']=pictures
        if mode=='number':
            lo,hi=q.get('minimum'),q.get('maximum')
            check(type(lo) in (int,float) and type(hi) in (int,float) and -1e12<=lo<hi<=1e12,f'第 {i} 题数字范围无效')
            item.update(minimum=lo,maximum=hi)
        if 'when' in q and q['when'] is not None:
            item['when']=display_condition(q['when'],items,i)
        check(type(q.get('shuffleOptions',False))==bool)
        if q.get('shuffleOptions'):
            check(mode in CONDITION_SOURCES|{'rank'},'该题型不支持选项随机')
            item['shuffleOptions']=True
        quotas=q.get('quotas',[])
        check(type(quotas)==list and len(quotas)<=20,'选项配额无效')
        if quotas:
            seen=set()
            item['quotas']=[]
            for quota in quotas:
                check(mode in CONDITION_SOURCES and type(quota)==dict and quota.get('value') in item['options']
                      and quota['value'] not in seen and type(quota.get('limit'))==int and 1<=quota['limit']<=1000000,
                      '选项配额无效')
                seen.add(quota['value'])
                item['quotas'].append(dict(value=quota['value'],limit=quota['limit']))
        if q.get('jump'):
            jump=q['jump']
            check(type(jump)==dict and mode in CHOICES|{'picture'} and jump.get('value') in item['options']
                  and type(jump.get('to')) is str and jump['to'] in [str(k) for k in range(i+2,len(qs)+1)],
                  '跳题目标或选项无效')
            item['jump']=dict(value=jump['value'],to=jump['to'])
        items.append(item)
    schema=dict(title=body['title'],intro=intro,theme=theme,steps=[dict(name='问卷内容',questions=items)],total=len(items))
    check(type(body.get('shuffleQuestions',False))==bool)
    if body.get('shuffleQuestions'):
        schema['shuffleQuestions']=True
    if design:
        schema['design']=dict(accent=accent,font=font,cover=cover,back=back)
        # Keep older designs intact when reopening snapshots or saving a copy.
        schema['design'].update({k:design[k] for k in DESIGN_VALUES if k in design})
    return schema


def validate_custom(schema,a):
    if type(a)!=dict:
        return False
    allowed=set()
    skip=0
    for q in schema['steps'][0]['questions']:
        key=q['id']
        if int(key)<skip:
            continue
        if 'when' in q and not shown(q['when'],allowed,a):
            continue
        allowed.add(key)
        if key not in a and not q.get('required',True):
            continue
        v=a.get(key)
        mode=q['kind']
        jump=q.get('jump')
        if jump and jump['value'] in (v if type(v)==list else [v]):
            skip=int(jump['to'])
        if mode in ('one','yesno','dropdown','picture'):
            if v not in q['options']: return False
        elif mode=='rank':
            if type(v)!=list or len(v)!=len(q['options']) or not all(type(x)==str for x in v) or set(v)!=set(q['options']): return False
        elif mode=='slider':
            if type(v)!=str or not re.fullmatch(r'100|[1-9]?[0-9]',v): return False
        elif mode in ('file','signature'):
            upload(v,mode=='signature')
        elif mode=='multi':
            if not (type(v)==list and 1<=len(v)<=len(q['options']) and all(x in q['options'] for x in v) and len(set(v))==len(v)): return False
        elif mode=='matrix':
            if not (type(v)==list and len(v)==len(q['factors']) and all(type(x)==int and 1<=x<=5 for x in v)): return False
        elif mode in ('nps','rating'):
            if type(v)!=int or not ((0<=v<=10) if mode=='nps' else (1<=v<=5)): return False
        elif mode=='number':
            if type(v) not in (int,float) or not q['minimum']<=v<=q['maximum']: return False
        elif mode=='date':
            if not valid_text(v,10) or not re.fullmatch(r'\d{4}-\d\d-\d\d',v): return False
            try:
                date.fromisoformat(v)
            except ValueError:
                return False
        elif mode=='email':
            if not valid_text(v,254) or not re.fullmatch(r'[^@\s]+@[^@\s]+\.[^@\s]+',v): return False
        elif not valid_text(v,2000 if mode=='long' else 500):
            return False
    return set(a)<=allowed


def original_answers(kind,row):
    # Historical files store a single price evaluation, and omit the screening or policy item.
    if kind=='tourist':
        a={str(i):row[i+2] for i in range(3,17)}
        peak=row[4].startswith('旺')
        a.update({'2':row[3],'17' if peak else '18':row[19],'19':row[20],'20':row[21],'21':row[22:29],'22':row[29]})
        many=['7','15','22']
    else:
        a={'1':row[4],'2':row[5],'3':row[6],'4':row[9],'9':row[18],'10':row[20:22],'11':row[22]}
        if row[23] not in ('—',None,''): a['12']=row[23]
        a.update({str(n):row[n*2:n*2+2] for n in range(5,9)})
        a.update({str(n):row[n+11] for n in range(13,18)})
        many=['13']
    for key in many:
        a[key]=(a[key] or '').split('；') if a[key] else []
    return canonical(kind,a)


def canonical(kind,a):
    # Keep legacy answer payloads intact in SQLite and map old questionnaire IDs at read time.
    if kind=='tourist':
        data={str(i-1):a[str(i)] for i in range(2,17)}
        data['16']=a.get('17',a.get('18'))
        data.update({str(i-2):a[str(i)] for i in range(19,23)})
        if a.get('1'): data['legacy']=a['1']
        return data
    if kind=='operator' and type(a.get('18'))==list:
        a['legacy']='；'.join(a.pop('18'))
    return a


def custom_row(items,answers):
    out=[]
    for q in items:
        v=answers.get(q['id'],'')
        if q['kind']=='matrix' and v:
            v='；'.join(f'{name}（{score}）' for name,score in zip(q['factors'],v))
        if isinstance(v,list):
            v='；'.join(v)
        out.append(v)
    return out
