const {chromium}=require("playwright"),path=require("path"),assert=require("assert");
(async()=>{
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined})
const py=require('child_process').spawn('python',['-B',path.join(__dirname,'view.py')],{stdio:['pipe','pipe','inherit']})
const pending=[]
require('readline').createInterface({input:py.stdout}).on('line',line=>pending.shift()(JSON.parse(line)))
const root='http://local.invalid', errors=[]
for(const role of ['admin','survey_owner','guest']){
 const touch=role==='survey_owner',ctx=await browser.newContext({locale:'zh-CN',hasTouch:touch,reducedMotion:touch?'reduce':'no-preference'})
 const page=await ctx.newPage()
 page.setDefaultTimeout(3200)
 page.on('pageerror',e=>{errors.push(e.message);console.log('ERROR',e.message)})
 page.on('console',msg=>{if(msg.type()==='error')console.log(msg.text().slice(0,140))})
 await page.route('**/*',async r=>{
 const req=r.request()
 const x=await new Promise(res=>{pending.push(res);py.stdin.write(JSON.stringify({url:req.url().slice(root.length),data:req.postData(),role})+'\n')})
 await r.fulfill({...x,body:Buffer.from(x.body,'base64')})
 })
 const url=role==='admin'?'/admin':touch?'/mine':'/about?guide=4'
 await page.goto(root+url)
 const shot=async(name,el)=>{if(!process.env.SURVEY_SCREENSHOTS)return;const opts={path:path.join(process.env.SURVEY_SCREENSHOTS,name+'.png'),animations:'disabled'};if(el)await page.locator(el).screenshot(opts);else await page.screenshot(opts)}

 await page.locator('.prefEntry').first().click()
 const pick=async(k,v)=>page.locator('[data-key="'+k+'"][data-value="'+v+'"]').click()
 await pick('mode','dark');await pick('lang','en-US')
 await pick('accent',touch?'purple':'blue')
 await pick('motion','reduce')
 if(touch)await page.setViewportSize({width:320,height:720})
 await shot(role+'Panel')
 await page.locator('#prefApply').click()
 await page.waitForSelector('#appearancePanel',{state:'detached'})
 await page.setViewportSize({width:1280,height:820})
 await page.reload()
 await page.locator('.prefEntry').first().waitFor()
 assert.equal(await page.locator('html').getAttribute('data-theme'),'dark')
 assert.equal(await page.locator('html').getAttribute('lang'),'en-US')
 await page.locator('.prefEntry').first().click()
 await pick('mode','light');await pick('lang','zh-CN')
 await page.locator('#prefCancel').click()
 await page.waitForSelector('#appearancePanel',{state:'detached'})
 assert.equal(await page.locator('html').getAttribute('lang'),'en-US')
 assert.equal(await page.locator('html').getAttribute('data-theme'),'dark')
 if(role==='admin'){
  await page.locator('#trendStage').waitFor()
  await page.locator('#trendStage').hover()
  await shot('trend')
  await page.locator('[data-view=releases]').click()
  await page.locator('#addNote').click()
  const form=page.locator('#opDialog')
  for(const [name,value] of Object.entries({version:'1.10.2',title:'保存',content:'<script>test</script>'}))await form.locator('[name='+name+']').fill(value)
  await form.locator('[type=submit]').click()
  await page.locator('[data-note=publish]').click()
  assert.equal(await form.locator('p').first().innerText(),'<script>test</script>')
  await form.locator('[type=submit]').click()
  const entry=page.locator('.noteRow').filter({hasText:'v1.10.2'})
  await entry.locator('[data-note=withdraw]').waitFor()
  await entry.locator('[data-note=edit]').click()
  await form.locator('[name=released]').fill('2025-09-05')
  await form.locator('[name=displayTime]').fill('09:45')
  await form.locator('[name=content]').fill('Public update')
  await shot('editPublished','dialog')
  await form.locator('[type=submit]').click()
  await entry.locator('time[datetime="2025-09-05T09:45"]').waitFor()
  assert.equal(await entry.locator('.releaseText p').innerText(),'Public update')
  await entry.locator('[data-note=withdraw]').click()
  await form.locator('[type=submit]').click()
  await entry.locator('[data-note=publish]').waitFor()
  await shot('editorial')
 }else{
  const status=await page.evaluate(async()=>fetch('/api/releases',{method:'POST',headers:{'X-Survey':'1','Content-Type':'application/json'},body:'{"action":"publish","id":7,"revision":3}'}).then(r=>r.status))
  assert.equal(status,403)
 }
 for(const view of (role==='guest'?['/about?guide=4','/','/tourist']:role==='admin'?['overview','forms','account','policy','users','releases','health']:['overview','forms','results','records','account'])){
  if(touch&&view==='results'){
   await page.setViewportSize({width:320,height:820})
   let resume
   const pendingSession=new Promise(resolve=>{resume=resolve})
   await page.route('**/api/session*',async r=>{await pendingSession;await r.fallback()},{times:1})
   await page.goto(root+url+'?view=results',{waitUntil:'domcontentloaded'})
   try{
    await page.waitForSelector('main .loading119')
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'loading placeholder overflow')
   }finally{resume()}
   await page.waitForSelector('#work')
  }else await page.goto(root+(role==='guest'?view:url+'?view='+view))
  await page.waitForTimeout(230)
  for(const width of [1280,320]){
   await page.setViewportSize({width,height:820})
   await page.waitForTimeout(100)
   const issues=await page.evaluate(()=>{
    const gov=[...document.querySelectorAll('main *')].filter(e=>e.offsetWidth&&e.getBoundingClientRect().right>innerWidth+2).map(e=>e.tagName+'.'+e.className).slice(0,5)
    const outside=[...document.querySelectorAll('body *')].filter(e=>e.getBoundingClientRect().right>innerWidth+1).slice(0,8).map(e=>[e.tagName,e.id,String(e.className),e.getBoundingClientRect().right])
    return {overflow:document.documentElement.scrollWidth-innerWidth,gov,outside}
   })
   assert(issues.overflow<=0,JSON.stringify({view,width,issues}))
   if(view==='/'||view==='overview'||view==='records'||view==='/tourist'||view==='/about?guide=4')await shot(role+'-'+view.replace(/\W/g,'')+width)
  }
 }
 await page.setViewportSize({width:1280,height:820})
 await page.locator('.prefEntry').first().click()
 await pick('mode','system');await pick('size','larger');await pick('density','roomy')
 await page.locator('#prefApply').click()
 await page.waitForSelector('#appearancePanel',{state:'detached'})
 await page.emulateMedia({colorScheme:'light'})
 await page.waitForSelector('html[data-theme="light"]')
 await page.emulateMedia({colorScheme:'dark'})
 await page.waitForSelector('html[data-theme="dark"]')
 await ctx.close()
 console.log('PASS',role)
}
py.stdin.end()
await browser.close()
assert.deepEqual(errors,[])
})().catch(e=>{console.error(e);process.exit(1)})
