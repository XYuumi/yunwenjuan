import sys, json, base64, io, time, tempfile, os
from pathlib import Path
from contextlib import closing
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
temp=tempfile.TemporaryDirectory()
if '--revision' in sys.argv or '--admin-fixture' in sys.argv:
 os.environ['DQ_DATA']=temp.name
import server
server.DB=Path(temp.name)/'test.db'
server.setup()
with closing(server.connect()) as db,db:
 db.execute("UPDATE users SET hash=?,salt='test-salt' WHERE name='admin'",(server.password('isolated-admin','test-salt'),))
 db.execute("INSERT INTO users VALUES ('survey_owner','','')")
 for k in server.META if '--admin-fixture' not in sys.argv else ():
    db.execute('INSERT INTO published VALUES (?,?,?)',(k,'survey_owner',''))
 for name in ('admin','survey_owner'):
    db.execute('INSERT INTO sessions VALUES(?,?,?)',(server.digest('test-'+name),name,time.time()+10000))
 db.execute("insert into site_settings values(1,?)",(json.dumps(dict(company='示例科技有限公司')),))
 if '--admin-fixture' in sys.argv:
    stamp=server.operations.date()
    kind='qabcdef0123456789'
    schema=server.custom_schema(dict(title='测试问卷',questions=[dict(title='Test',kind='text')]))
    db.execute("INSERT INTO forms VALUES (?,'')",(kind,))
    db.execute("INSERT INTO published VALUES (?,'survey_owner',?)",(kind,json.dumps(schema)))
    db.execute("INSERT INTO controls(kind) VALUES (?)",(kind,))
    db.execute("INSERT INTO answers(kind,token,created,content) VALUES (?,'demo',?,'{}')",(kind,stamp))
    db.execute("INSERT INTO details VALUES ('demo','',?,4)",(stamp,))
    names=['visitor_%02d'%i for i in range(21)]+['a'*32]
    db.executemany("INSERT INTO users VALUES (?,'','')",[(u,) for u in names])
    db.executemany("INSERT INTO journal(actor,event,target,detail,created) VALUES (?,'注册','','',?)",[(u,stamp) for u in names])
    db.executemany("INSERT INTO requests(name,kind,level,reason,created,state) VALUES (?,?,?,'查看统计',?,'pending')",[(names[0],kind,'view',stamp),(names[1],kind,'export',stamp)])
    db.execute("INSERT INTO feedback(name,kind,topic,summary,created) VALUES (?,?,'建议','请核对问卷标题',?)",(names[0],kind,stamp))
    db.execute("INSERT INTO messages(name,kind,title,created) VALUES ('admin',?,'收到新的建议',?)",(kind,stamp))
    db.executemany("INSERT INTO sessions VALUES (?,'admin',?)",[(server.digest('test-extra-'+u),time.time()+10000) for u in names[:2]])
 if '--revision' in sys.argv:
    from backend.collaboration import teams
    db.execute("INSERT INTO users VALUES ('editor','','')")
    db.execute("INSERT INTO sessions VALUES (?,'editor',?)",(server.digest('test-editor'),time.time()+10000))
    db.execute("INSERT INTO team_projects VALUES (1,'survey_owner','Test')")
    flags={**dict.fromkeys(teams.FLAGS,False),'edit':True,'publish':True}
    db.execute("INSERT INTO team_members(project,user,label,role,flags,expires,token) VALUES(1,'editor','editor','editor',?,'','')",(json.dumps(flags),))
    kind='qabcdef0123456789'
    schema=server.custom_schema(dict(title='First',questions=[dict(title='Test',kind='text')]))
    db.execute("INSERT INTO forms VALUES (?,'')",(kind,))
    db.execute("INSERT INTO published VALUES (?,'survey_owner',?)",(kind,json.dumps(schema)))
    db.execute("INSERT INTO controls(kind) VALUES (?)",(kind,))
    db.execute("INSERT INTO team_forms VALUES (1,?)",(kind,))
if '--transferred' in sys.argv:
 from transfer import fixture,hist
 with closing(server.connect()) as db:
    fixture(db)
    hist.move_online(db,server.ORIGINAL,server.HISTORY)
class Wire(server.Handler):
 def __init__(self,url,data,role):
    self.headers={'X-Survey':'1','Content-Type':'application/json','Content-Length':str(len(data or b'')),'Cookie':('dq_admin=' if role=='admin' else 'dq=')+'test-'+role}
    self.path=url
    self.client_address=('127.0.0.1',0)
    self.command='POST' if data is not None else 'GET'
    self.rfile=io.BytesIO(data or b'')
    self.do_GET()
 def reply(self,data,status=200,mime='application/json',filename=None):
    if mime=='application/json':data=json.dumps(data).encode()
    self.result=dict(contentType=mime+('; charset=utf-8' if mime.startswith('text/') else ''),status=status,body=base64.b64encode(data).decode())
for line in sys.stdin:
 o=json.loads(line)
 req=Wire(o['url'],o['data'].encode() if o['data'] else None,o['role'])
 print(json.dumps(req.result),flush=True)
temp.cleanup()
