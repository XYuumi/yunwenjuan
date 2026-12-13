import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PUBLIC = ROOT/'public'
SCHEMA = json.loads((PUBLIC/'questions.json').read_text(encoding='utf8'))
META = {'tourist': (240,231,216), 'operator': (60,58,54)}


def validate(kind, a):
    if not isinstance(a,dict):
        return False
    required=set()
    for step in SCHEMA[kind]['steps']:
        for q in step['questions']:
            k=q['id']
            if q['kind']=='long':
                if k in a:
                    if type(a[k])!=str or len(a[k])>2000 or any(ord(c)<32 and c not in '\n\r\t' for c in a[k]):
                        return False
                    required.add(k)
                continue
            if kind=='operator' and k=='12' and a.get('11')!='是':
                continue
            required.add(k)
            value=a.get(k)
            mode=q['kind']
            if mode=='one':
                options=q['offseason'] if q.get('offseason') and a.get('1') not in ('5月','6月','7月','8月','9月','10月') else q['options']
                if value not in options:
                    return False
            elif mode=='cash':
                if not (type(value)==list and len(value)==2 and value[0] in q['options'] and value[1] in ['是','否']):
                    return False
            elif mode=='multi':
                if not (type(value)==list and 1<=len(value)<=len(q['options']) and all(x in q['options'] for x in value) and len(set(value))==len(value)):
                    return False
            elif mode=='matrix':
                if not (type(value)==list and len(value)==7 and all(type(v)==int and 1<=v<=5 for v in value)):
                    return False
            else:
                vals = value if mode=='pair' else [value]
                if not (type(vals)==list and len(vals)==(2 if mode=='pair' else 1) and all(type(v)==int and q['minimum']<=v<=q['maximum'] for v in vals)):
                    return False
    return required==set(a)


def format_row(kind, no, date, a):
    if kind=='tourist':
        peak=5<=int(a['1'][:-1])<=10
        region=a['9'].split('（')[0]
        return [no,date,'在线补充调查',a['1'],'旺季（5—10月）' if peak else '淡季（11—4月）',
                a['2'],a['3'],a['4'],a['5'],'；'.join(a['6']),a['7'],a['8'],region,a['10'],a['11'],
                a['12'],a['13'],'；'.join(a['14']),a['15'],a['16'],a['17'],a['18'],
                *a['19'],'；'.join(a['20']),f'TS-{no+216:03}']
    rooms,years=a['3'],a['4']
    scale='10间以下' if rooms<10 else '10—20间' if rooms<=20 else '21—40间' if rooms<=40 else '40间以上'
    age='3年未满' if years<3 else '3—5年' if years<=5 else '6年以上'
    return [no,f'OP-{no+54:03}',date,'在线填写','其他乡镇' if '其他乡镇' in a['1'] else a['1'],
            a['2'].split('（')[0],rooms,scale,age,years,*a['5'],*a['6'],*a['7'],*a['8'],
            a['9'],100-a['9'],*a['10'],a['11'],a.get('12','—'),'；'.join(a['13']),a['14'],a['15'],a['16'],a['17']]
