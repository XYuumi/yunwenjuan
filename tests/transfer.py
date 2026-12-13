"""Isolated regression for the two historical batches. No production credentials or IPs."""
import json, time, io, sys, tempfile
from contextlib import closing
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import server
from backend.reporting import history_import as hist, stats, insights, workbook

def fixture(db):
    for kind,index in server.HISTORY.items():
        for n,(code,(day,_)) in enumerate(index.items(),1):
            db.execute("INSERT INTO historical_details VALUES(?,?,?,?,?,?)",
                        (kind,code,day,'192.0.2.'+str(n),day+' 12:01:00',day+' 12:03:42'))
            db.execute("INSERT INTO response_reviews(kind,source,serial,author,created,state,comment) VALUES(?,'original',?,'admin',?,'ok','')",(kind,n,day))
    db.commit()

def request(path,expected=200,post=None):
    h=object.__new__(server.Handler)
    h.headers={'Cookie':'dq_admin=isolated'}
    h.path='/api/platform/'+path
    h.command='GET' if post is None else 'POST'
    if post is not None:
        raw=json.dumps(post).encode()
        h.headers.update({'Content-Type':'application/json','Content-Length':str(len(raw)),'X-Survey':'1'})
        h.rfile=io.BytesIO(raw)
    h.client_address=('127.0.0.1',0)
    def reply(data,status=200,**kwargs):
        assert status==expected,(path,status)
        h.result=data
    h.reply=reply
    h.do_GET()
    return h.result

def run(db):
    assert server.HISTORY and not db.execute('select count(*) from answers').fetchone()[0]
    fixture(db)
    with db:
        db.execute("INSERT INTO sessions VALUES(?,?,?)",(server.digest('isolated'),'admin',time.time()+600))
        db.execute("INSERT INTO users VALUES('owner','','')")
        for k in server.META:
            db.execute("INSERT INTO published VALUES(?, 'owner','')",(k,))
        db.execute("UPDATE historical_details SET ip='' WHERE code='OP-054'")
    try:
        hist.move_online(db,server.ORIGINAL,server.HISTORY)
        raise AssertionError('incomplete batch accepted')
    except server.Problem:
        assert not db.execute('SELECT 1 FROM answers').fetchone()
    with db:db.execute("UPDATE historical_details SET ip='192.0.2.54' WHERE code='OP-054'")
    before={k:request('result/'+k+'/original') for k in server.META}
    hist.move_online(db,server.ORIGINAL,server.HISTORY)
    hist.move_online(db,server.ORIGINAL,server.HISTORY)
    assert request('users')[0]['responses']==270
    for k,(_,_,n) in server.META.items():
        f=request('session')['forms'][k]
        assert (f['original'],f['online'],f['migrated'])==(0,n,n)
        result=request('result/'+k+'/online')
        assert result['batchMeta']==server.META[k]
        assert request('result/'+k+'/original')['rows']==[]
        assert result['insights']['reviews']==before[k]['insights']['reviews']
        for field in ('rows','answers','details'):
            assert result[field]==before[k][field],field
        trends=request('trends')[k]
        assert not trends['original'] and sum(trends['online'].values())==n
        assert request('export/'+k+'/online')==server.FILES[k].read_bytes()
        fields=list(insights.EXPORT_FIELDS)
        x=request('export/'+k+'/online',post={'fields':fields})
        labels,table=workbook.source(io.BytesIO(x))
        assert labels[-4:]==list(insights.EXPORT_FIELDS.values())
        assert [r[-4:] for r in table]==result['details']
        assert [r[:-4] for r in table]==result['rows']
        x=request('insights/'+k+'/online/export',post={'fields':['ip','duration'],'serials':[1,n]})
        assert [r[-2:] for r in workbook.source(io.BytesIO(x))[1]]==[['192.0.2.1',162],['192.0.2.'+str(n),162]]
        request('export/'+k+'/online',400,{'fields':['privileged']})
        rows=workbook.source(io.BytesIO(insights._file(db,server,k,'online',[1,n])))[1]
        assert [r[30 if k=='tourist' else 1] for r in rows]==[list(server.HISTORY[k])[i] for i in (0,-1)]
        link=stats.manage(db,'owner',False,dict(action='create',source='online',kind=k,permissions={'individual':True,'ip':True,'export':True}))['links'][0]
        assert request('stats-export',post={'token':link['token']})==server.FILES[k].read_bytes()
        request('stats-export',403,{'token':link['token'],'fields':['suggestions']})
        note_file=request('export/'+k+'/online',post={'fields':['suggestions','ip']})
        labels,values=workbook.source(io.BytesIO(note_file))
        assert labels[-2:]==['其他建议','提交 IP'] and values[0][-2:]==['无','192.0.2.1']
        shared=request('stats-export',post={'token':link['token'],'fields':fields})
        assert workbook.source(io.BytesIO(shared))[1]==table
        grant,*_=stats.resolve(db,link['token'])
        assert len(list(stats.records(server,db,grant)))==n
        db.rollback()
        code=next(iter(server.HISTORY[k]))
        day=server.HISTORY[k][code][0]
        change={'text':'问卷编号,提交日期,提交IP,提交时间,开始时间\n'+code+','+day+',192.0.2.254,11:22:33,11:21:33','overwrite':True}
        change['token']=hist.plan(db,k,server.HISTORY[k],change)['token']
        hist.plan(db,k,server.HISTORY[k],change)
        assert request('result/'+k+'/online')['details'][0]==['192.0.2.254',day+' 11:21:33',day+' 11:22:33',60]
        with db:
            db.execute("INSERT INTO answers(kind,token,created,content) VALUES (?,?,?,?)",(k,'new-'+k,'2026-12-13T22:10:10+08:00',json.dumps(result['answers'][0])))
        rows=workbook.source(io.BytesIO(request('export/'+k+'/online')))[1]
        assert rows[:n]==before[k]['rows']
        assert rows[n][0]==n+1 and rows[n][30 if k=='tourist' else 1]==('TS-217' if k=='tourist' else 'OP-055')
    print('PASS rollback, repeated transfer, row equality, timing, reviews, totals, shares, Excel, corrections, sequential IDs')

if __name__=='__main__':
    with tempfile.TemporaryDirectory() as tmp:
        server.DB=Path(tmp)/'test.db'
        server.setup()
        with closing(server.connect()) as db:run(db)
