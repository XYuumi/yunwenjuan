// Exercise two independent browser sessions against an ephemeral application database.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {spawn}=require('child_process')
const path=require('path')
const seed=`
import os, time, json, tempfile
from contextlib import closing
with tempfile.TemporaryDirectory() as folder:
    os.environ['DQ_DATA']=folder
    import server
    server.setup()
    kind='q0123456789abcdef'
    with closing(server.connect()) as db,db:
        for name in ('creator','reader'):
            db.execute('INSERT INTO users VALUES (?,?,?)',(name,'',''))
            db.execute('INSERT INTO sessions VALUES (?,?,?)',(server.digest('test-'+name),name,time.time()+300))
        schema=server.custom_schema(dict(title='Service review',questions=[dict(title='Pick one',kind='one',options=['A','B']),dict(title='Add a note',kind='long')]))
        db.execute('INSERT INTO forms VALUES (?,?)',(kind,''))
        db.execute('INSERT INTO published VALUES (?,?,?)',(kind,'creator',json.dumps(schema)))
        for i in range(2):
            db.execute('INSERT INTO answers(kind,token,created,content) VALUES (?,?,?,?)',(kind,'t'+str(i),'2025-08-0'+str(i+1)+' 01:02:03',json.dumps({'1':'AB'[i],'2':'Sample text'})))
            db.execute('INSERT INTO details VALUES (?,?,?,?)',('t'+str(i),'192.0.2.1','2025-08-01 01:00:00',123))
        db.execute('INSERT INTO report_filters VALUES (?,?,?,?,?)',('creator',kind,'online','First day',json.dumps({'until':'2025-08-01'})))
    import sys,base64,io
    class Wire(server.Handler):
        def __init__(self,row):
            data=row['data']
            self.headers={'X-Survey':'1','Content-Type':'application/json','Content-Length':str(len(data or b'')),'Cookie':'dq=test-'+row['name']}
            self.path=row['path']
            self.command='POST' if data is not None else 'GET'
            self.client_address=('127.0.0.1',0)
            self.rfile=io.BytesIO((data or '').encode())
            self.do_GET()
        def reply(self,data,status=200,mime='application/json',filename=None):
            if mime=='application/json': data=json.dumps(data).encode()
            print(json.dumps(dict(contentType=mime+'; charset=utf-8',status=status,body=base64.b64encode(data).decode())),flush=True)
    for line in sys.stdin:
        Wire(json.loads(line))
`
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined})
 const fixture=spawn('python',['-B','-c',seed],{cwd:path.join(__dirname,'..'),stdio:['pipe','pipe','inherit']})
 try{
  const base='http://local.invalid',errors=[],queue=[]
  require('readline').createInterface({input:fixture.stdout}).on('line',line=>queue.shift()(JSON.parse(line)))
  async function as(name,width){
   const p=await browser.newPage({viewport:{width,height:812},locale:'zh-CN',reducedMotion:'reduce'})
   p.setDefaultTimeout(5500)
   p.on('pageerror',e=>errors.push(e.message))
   await p.route('**/*',async r=>{
    const req=r.request()
    const out=await new Promise(resolve=>{
     queue.push(resolve)
     fixture.stdin.write(JSON.stringify({name,path:req.url().slice(base.length),data:req.postData()})+'\n')
    })
    await r.fulfill({...out,body:Buffer.from(out.body,'base64')})
   })
   return p
  }
  const owner=await as('creator',1280),guest=await as('reader',390)
  const fit=async page=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&(!document.querySelector('dialog[open]')||document.querySelector('dialog[open]').scrollWidth<=document.querySelector('dialog[open]').clientWidth+1)))
  const submit=p=>p.click('#tmEditor [type=submit]')
  await owner.goto(base+'/mine')
  await owner.click('.sideLinks [data-view=teams]')
  await owner.click('#tmCreate')
  await owner.fill('#tmEditor [name=name]','Research <2026> & insights')
  await submit(owner)
  await owner.click('#tmAttach')
  await submit(owner)
  await owner.click('[data-preview-team]')
  await owner.waitForSelector('dialog .studioTest .question')
  await owner.click('#close')
  await owner.click('[data-share-team]')
  await submit(owner)
  await owner.waitForSelector('[data-unshare]')
  await owner.click('#tmInvite')
  await owner.fill('#tmEditor [name=user]','reader')
  await owner.selectOption('#tmEditor [name=role]','analyst')
  assert(await owner.isChecked('#tmEditor [name=stats]'))
  assert(await owner.isDisabled('#tmEditor [name=ip]'))
  await owner.check('#tmEditor [name=individual]')
  await owner.check('#tmEditor [name=export]')
  await submit(owner)
  await owner.waitForSelector('[data-tm-link]')
  const invite=await owner.getAttribute('[data-tm-link]','data-tm-link')
  await guest.goto(base+'/mine?view=inbox')
  await guest.waitForSelector('.tmInbox .opLine')
  await guest.click('.tmInbox .opLine')
  await guest.waitForSelector('.tmFocus')
  assert(guest.url().endsWith('&invite='+invite))
  await fit(guest)
  await guest.click('[data-accept]')
  await guest.waitForSelector('.tmForm')
  assert.equal(await guest.locator('#tmInvite').count(),0)
  await fit(guest)
  await guest.click('.tmFilters a')
  await guest.waitForSelector('#statView')
  assert.equal(await guest.locator('.statMetrics b').first().innerText(),'1')
  await fit(guest)
  await guest.click('#statView')
  await guest.waitForSelector('.statTags')
  assert.doesNotMatch(await guest.innerText('#statAnswers'),/192\.0\.2|Sample text/)
  await guest.click('#close')
  await guest.click('#statExcel')
  const download=guest.waitForEvent('download')
  await guest.click('#statDownload')
  assert.match((await download).suggestedFilename(),/\.xlsx$/)
  await owner.reload()
  await owner.click('[data-tm-edit]')
  await owner.check('#tmEditor [name=ip]')
  await owner.check('#tmEditor [name=text]')
  await submit(owner)
  await owner.waitForSelector('#tmEditor',{state:'detached'})
  await guest.reload()
  await guest.click('#statView')
  await guest.waitForSelector('.statTags')
  assert.match(await guest.innerText('#statAnswers'),/192\.0\.2\.1/)
  assert.match(await guest.innerText('#statAnswers'),/Sample text/)
  await guest.click('#close')
  await owner.click('[data-tm-remove]')
  await submit(owner)
  await owner.waitForSelector('[data-tm-remove]',{state:'detached'})
  await guest.click('#statView')
  await guest.waitForSelector('#tmReport .emptyBox')
  assert.equal(await guest.locator('.statItem').count(),0)
  await owner.click('.tmTabs a:last-child')
  await owner.waitForSelector('.tmEvent')
  await owner.selectOption('#tmActor','reader')
  assert((await owner.locator('.tmEvent').count())>0)
  for(const [lang,width] of [['zh-CN',320],['zh-TW',390],['en-US',768],['ja-JP',1440],['ko-KR',320],['fr-FR',320],['es-ES',390]]){
   await owner.setViewportSize({width,height:812})
   await owner.goto(base+'/mine?view=teams&project=1&lang='+lang)
   await owner.waitForSelector('.tmForm')
   await fit(owner)
   await owner.click('#tmInvite')
   await fit(owner)
   if(!lang.startsWith('zh')&&lang!=='ja-JP')assert.doesNotMatch(await owner.innerText('#tmEditor'),/[一-龥]/)
  }
  assert.deepEqual(errors,[])
  console.log('PASS project lifecycle, invitations, shared filters, gated detail and Excel, revocation, activity, seven locales and mobile')
 }finally{fixture.stdin.end();await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
