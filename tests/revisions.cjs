// Full browser journeys over an isolated request wire. Never contact a live server.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path')
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined})
 const worker=require('node:child_process').spawn('python',['-X','utf8','-B',path.join(__dirname,'view.py'),'--revision'],{stdio:['pipe','pipe','inherit']})
 const pending=[],errors=[],root='http://local.invalid'
 require('node:readline').createInterface({input:worker.stdout}).on('line',line=>pending.shift()(JSON.parse(line)))
 async function editor(role,width){
  const p=await browser.newPage({locale:'zh-CN',viewport:{width,height:844},reducedMotion:'reduce'})
  p.setDefaultTimeout(6000)
  p.on('pageerror',e=>errors.push(e.message))
  await p.route('**/*',async r=>{
   const req=r.request(),url=req.url().slice(root.length)
   const x=await new Promise(resolve=>{pending.push(resolve);worker.stdin.write(JSON.stringify({url,data:req.postData(),role})+'\n')})
   await r.fulfill({...x,body:Buffer.from(x.body,'base64')})
  })
  const suffix=role==='editor'?'&project=1&lang=fr-FR':''
  await p.goto(root+'/create?edit=qabcdef0123456789'+suffix)
  await p.waitForSelector('#revisionPanel')
  return p
 }
 try{
  const owner=await editor('survey_owner',1440),mate=await editor('editor',360)
  assert(await mate.isHidden('#discard'))
  assert(await mate.isHidden('.draftRules'))
  await mate.fill('#docTitle','Shared')
  assert(await mate.evaluate(()=>window.flushSurveyDraft()))
  await owner.fill('#docTitle','Conflict copy')
  assert(await owner.evaluate(()=>window.flushSurveyDraft()))
  assert.match(owner.url(),/create\?draft=d-/)
  assert.equal(await owner.inputValue('#docTitle'),'Conflict copy')
  await mate.click('#publish')
  assert.equal(await mate.locator('#publishForm [name=quota]').count(),0)
  await mate.click('#commitPublish')
  await mate.waitForURL('**/mine?view=teams&project=1')
  const review=await editor('survey_owner',360)
  assert.equal(await review.inputValue('#docTitle'),'Shared')
  assert.match(await review.innerText('#revisionStamp'),/editor/)
  await review.click('#viewSnapshot')
  await review.waitForSelector('.revItem')
  assert.equal(await review.locator('.revItem').count(),2)
  assert(await review.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&modal.scrollWidth<=modal.clientWidth+1))
  await review.click('[data-restore-index="1"]:not([data-copy])')
  await review.click('#restoreVersion')
  await review.waitForFunction(()=>document.querySelector('#docTitle')?.value==='First')
  await review.click('#viewSnapshot')
  await review.waitForSelector('.revLive')
  assert.equal(await review.innerText('.revItem:first-child h3'),'Shared')
  assert.deepEqual(errors,[])
  console.log('PASS browser autosave conflicts, mobile team publishing and restoration to draft')
 }finally{worker.stdin.end();await browser.close()}
})()
