import sys, json, base64, io, time, tempfile, os
from pathlib import Path
from contextlib import closing
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
temp=tempfile.TemporaryDirectory()
if '--revision' in sys.argv:
 os.environ['DQ_DATA']=temp.name
import server
server.DB=Path(temp.name)/'test.db'
server.setup()
with closing(server.connect()) as db,db:
 db.execute("UPDATE users SET hash=?,salt='test-salt' WHERE name='admin'",(server.password('isolated-admin','test-salt'),))
 db.execute("INSERT INTO users VALUES ('survey_owner','','')")
 for k in server.META:
    db.execute('INSERT INTO published VALUES (?,?,?)',(k,'survey_owner',''))
 for name in ('admin','survey_owner'):
    db.execute('INSERT INTO sessions VALUES(?,?,?)',(server.digest('test-'+name),name,time.time()+10000))
 db.execute("insert into site_settings values(1,?)",(json.dumps(dict(company='示例科技有限公司')),))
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
