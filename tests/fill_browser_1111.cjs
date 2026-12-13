// Isolated Chromium cookie jar and temporary SQLite database. No network traffic.
const {spawn}=require('node:child_process')
const {createInterface}=require('node:readline')
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
const fixture=String.raw`
import server, tempfile, json, sys, io, base64
from backend.surveys import responses
from contextlib import closing
from pathlib import Path
with tempfile.TemporaryDirectory() as root:
    server.DB=Path(root)/'test.db'
    server.setup()
    with closing(server.connect()) as db,db:
        for n,mode in enumerate(['edit','once','repeat']):
            k='q'+str(n)*16
            schema=server.custom_schema(dict(title='产品使用体验调查',questions=[dict(title='您有哪些建议？',kind='text')]))
            db.execute('insert into forms values (?,?)',(k,''))
            db.execute('insert into published values (?,?,?)',(k,'survey_owner',json.dumps(schema)))
            db.execute('insert into controls(kind) values (?)',(k,))
            responses.configure(db,k,mode,'browser')
    class Wire(server.Handler):
        def __init__(self, request):
            body=request.get('data')
            raw=(body or '').encode()
            self.path=request['path']
            self.command='POST' if body is not None else 'GET'
            self.headers={'Content-Length':str(len(raw)),'Content-Type':'application/json','X-Survey':'1','Cookie':request.get('cookie','')}
            self.client_address=('127.0.0.1',0)
            self.rfile=io.BytesIO(raw)
            self.do_GET()
        def reply(self,data,status=200,mime='application/json',filename=None):
            if mime=='application/json':data=json.dumps(data).encode()
            headers={'set-cookie':self.cookie} if getattr(self,'cookie',None) else {}
            result=dict(status=status,headers=headers,contentType=mime,body=base64.b64encode(data).decode())
            print(json.dumps(result),flush=True)
    for line in sys.stdin:
        Wire(json.loads(line))
`
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined})
 const py=spawn('python',['-X','utf8','-B','-c',fixture],{cwd:path.resolve(__dirname,'..'),stdio:['pipe','pipe','inherit'],env:{...process.env,SURVEY_SECURE_COOKIE:'0'}})
 try{
  const queue=[]
  createInterface({input:py.stdout}).on('line',line=>queue.shift()(JSON.parse(line)))
  const origin='https://local.invalid'
  const url=n=>origin+'/q'+String(n).repeat(16)
  const ctx=await browser.newContext({locale:'zh-CN',viewport:{width:320,height:780}})
  await ctx.route('**/*',async route=>{
   const request=route.request(),u=new URL(request.url())
   if(u.origin!==origin)return route.abort()
   const packet={path:u.pathname+u.search,data:request.postData(),cookie:(await request.allHeaders()).cookie||''}
   const result=await new Promise(resolve=>{queue.push(resolve);py.stdin.write(JSON.stringify(packet)+'\n')})
   await route.fulfill({...result,body:Buffer.from(result.body,'base64')})
  })
  ctx.setDefaultTimeout(4000)
  const p=await ctx.newPage(),errors=[]
  ctx.on('page',t=>t.on('pageerror',err=>errors.push(err.message)))
  p.on('pageerror',err=>errors.push(err.message))
  const shot=async name=>{if(process.env.SURVEY_SCREENSHOTS)await p.screenshot({path:path.join(process.env.SURVEY_SCREENSHOTS,name+'.png'),animations:'disabled'})}
  await p.goto(url(0))
  await p.fill('#q1 input','browser private note')
  await p.reload();await p.waitForSelector('#continueDraft')
  assert.match(await p.innerText('main'),/Cookie/)
  assert.equal(await p.locator('#survey').count(),0)
  const inspect=async()=>{
   const layout=await p.evaluate(()=>{
    const rows=Array.from(document.querySelectorAll('.f111gateInfo li span'))
    return [new Set(rows.map(e=>e.getBoundingClientRect().left)).size,rows.length,rows.filter(e=>e.offsetHeight>parseFloat(getComputedStyle(e).lineHeight)+2).length,Math.max(0,document.documentElement.scrollWidth-innerWidth)]
   })
   assert.deepEqual(layout,[1,3,0,0])
  }
  await inspect()
  await shot('resume')
  for(const width of [360,390,430,768,1280]){
   await p.setViewportSize({width,height:830})
   await inspect()
   if(width===390)await shot('resume390')
  }
  await p.setViewportSize({width:320,height:780})
  await ctx.clearCookies()
  await p.click('#continueDraft')
  await p.waitForSelector('#go')
  assert.equal(await p.locator('#survey').count(),0)
  await p.reload();await p.waitForSelector('#q1 input')
  assert.equal(await p.inputValue('#q1 input'),'')
  await p.fill('#q1 input','submitted privately')
  await p.click('#next');await p.waitForSelector('#respondAgain')
  await p.reload();await p.waitForSelector('#editPrevious')
  assert.equal(await p.locator('#survey').count(),0)
  assert.ok(!(await p.innerText('main')).includes('submitted privately'))
  await inspect()
  await shot('modify')
  await p.click('#editPrevious')
  assert.equal(await p.inputValue('#q1 input'),'submitted privately')
  await p.fill('#q1 input','edited');await p.click('#next')
  await p.click('#respondAgain')
  assert.equal(await p.inputValue('#q1 input'),'edited')
  await p.goto(url(1))
  await p.fill('#q1 input','once');await p.click('#next');await p.waitForSelector('#go')
  await p.reload();await p.waitForSelector('#go')
  assert.ok((await p.innerText('main')).includes('不能重复提交'))
  await shot('once')
  await p.goto(url(2));await p.fill('#q1 input','first tab')
  const other=await ctx.newPage()
  await other.goto(url(2));await other.click('#continueDraft')
  await other.fill('#q1 input','second tab')
  await p.waitForSelector('#draftRefresh')
  assert.ok(await p.isDisabled('#next'))
  await p.click('#draftRefresh');await p.click('#continueDraft')
  assert.equal(await p.inputValue('#q1 input'),'second tab')
  assert.deepEqual(errors,[])
  console.log('PASS browser edit and once, Cookie isolation, no answer before consent, tab conflict')
 }finally{
  await browser.close()
  py.stdin.end()
 }
})().catch(e=>{console.error(e);process.exitCode=1})
