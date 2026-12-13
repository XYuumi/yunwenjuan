const {chromium}=require("playwright"),path=require("path"),assert=require("assert");
(async()=>{
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined})
const py=require('child_process').spawn('python',['-B',path.join(__dirname,'view.py')],{stdio:['pipe','pipe','inherit']})
const pending=[]
require('readline').createInterface({input:py.stdout}).on('line',line=>pending.shift()(JSON.parse(line)))
const root='http://local.invalid', errors=[]
for(const role of ['guest','survey_owner','admin']){
 const touch=role==='survey_owner',ctx=await browser.newContext({locale:'zh-CN',colorScheme:'dark',hasTouch:touch,reducedMotion:touch?'reduce':'no-preference'})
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


 const lang=async k=>{
  await page.locator('#quickLang:enabled').click()
  await page.locator('#languageMenu [data-choice="'+k+'"]').click()
  await page.waitForSelector('html[lang="'+k+'"] #quickLang:enabled')
  await page.waitForTimeout(75)
 }
 await page.waitForSelector('#quickTheme')
 assert.equal(await page.locator('html').getAttribute('data-theme'),'light')
 await page.focus('#quickLang')
 await page.keyboard.press('ArrowDown')
 await page.keyboard.press('End')
 assert.equal(await page.evaluate(()=>document.activeElement.dataset.choice),'es-ES')
 await page.keyboard.press('Escape')
 await page.click('#quickTheme')
 await page.waitForSelector('html[data-theme="dark"] #quickTheme:enabled')
 await page.click('#quickTheme')
 await page.waitForSelector('html[data-theme="light"] #quickTheme:enabled')
 const languages=['ja-JP','en-US','zh-TW','fr-FR','es-ES','ko-KR','zh-CN']
 const sizes=async screen=>{
  for(const width of [320,390,820,1280]){
   await page.setViewportSize({width,height:820})
   await page.waitForTimeout(100)
   const err=await page.evaluate(()=>({over:document.documentElement.scrollWidth-innerWidth,top:document.querySelector('header .top')?.getBoundingClientRect().height,check:document.querySelector('#quickTheme')?.getBoundingClientRect().x,lang:document.querySelector('#quickLang')?.getBoundingClientRect().x}))
   if(err.over>0||!(err.check>=0&&err.lang<width))errors.push({screen,width,err})
   if(width===320||width===1280)await shot(screen+width)
  }
 }
 if(role==='guest'){
  await lang('ja-JP')
  await page.goto(root+'/')
  await page.waitForSelector('#quickLang')
  await sizes('home-ja')
  await lang('zh-CN')
  await sizes('home-zh')
  await page.click('#quickLang')
  await page.waitForTimeout(220)
  await shot('new-menu')
  await page.mouse.click(8,400)
  await page.waitForSelector('#languageMenu',{state:'detached'})
  await page.locator('.wf-live input:not([type=radio])').last().focus()
  await page.locator('#features').evaluate(el=>window.scrollTo(0,scrollY+el.getBoundingClientRect().top-72))
  await page.waitForTimeout(250)
  await shot('new-demo')
  await page.goto(root+'/tourist')
  await page.waitForSelector('#survey')
  await page.locator('#q1 input').nth(4).check()
  const val=await page.locator('#q1 input:checked').inputValue()
  const original=await page.locator('#q1 h3 span').innerText()
  for(const k of languages){
   await lang(k)
   const t=await page.locator('#q1 h3 span').innerText()
   assert.equal(await page.locator('#q1 input:checked').inputValue(),val)
   if(k==='zh-CN')assert.equal(t,original)
   else assert.notEqual(t,original)
   if(k==='ja-JP'||k==='fr-FR')await sizes('fill-'+k)
   console.log('PASS',k,t.slice(0,14))
  }
  await lang('ja-JP')
  await page.selectOption('#answerLanguage','en-US')
  assert.match(await page.locator('#q1 h3 span').innerText(),/[a-z]/)
  await page.selectOption('#answerLanguage','original')
  assert.equal(await page.locator('#q1 h3 span').innerText(),original)
  await page.goto(root+'/operator')
  await page.waitForSelector('#survey')
  await sizes('operator-ja')
  await page.locator('[data-number="3"]').first().click()
  await page.locator('#numberList button').first().click()
  await lang('en-US')
  assert(await page.locator('#q3 input').inputValue())
  for(const [k,l] of [['tourist','ja-JP'],['operator','fr-FR']]){
   await page.goto(root+'/'+k+'?lang='+l)
   await page.waitForSelector('#survey,#restartDraft')
   if(await page.locator('#restartDraft').count())await page.click('#restartDraft')
   await page.waitForSelector('#survey')
   assert.equal(await page.locator('html').getAttribute('lang'),l)
   for(let i=0;i<(k==='tourist'?4:3);i++){
    await page.evaluate(()=>{
     for(const set of document.querySelectorAll('.question:not([hidden]) .options'))set.querySelector('input')?.click()
     document.querySelector('#q12:not([hidden]) input:not(:checked)')?.click()
     const text=document.querySelector('.question textarea')
     if(text){text.value='任意の回答';text.dispatchEvent(new Event('input',{bubbles:true}))}
    })
    for(const btn of await page.locator('[data-number]').all()){
     await btn.click()
     await page.locator('#numberList button').first().click()
    }
    if(i===1)await lang('es-ES')
    if(i===2)await lang('ja-JP')
    await page.click('#next')
    await page.waitForTimeout(100)
   }
   await page.waitForSelector('#go')
   assert.match(await page.locator('main h2').innerText(),/送信|回答|完了/)
   console.log('PASS original flow',k)
  }
 }else{
  await lang('ja-JP')
  await page.reload()
  await page.waitForSelector('#trendStage')
  assert.equal(await page.locator('html').getAttribute('lang'),'ja-JP')
  await sizes('dashboard-ja-'+role)
  await page.click('.sideLinks [data-view="forms"]')
  await page.waitForSelector('[data-locale="tourist"]')
  await sizes('forms-ja-'+role)
  await page.click('[data-locale="tourist"]')
  await page.waitForSelector('#txRows textarea')
  await page.selectOption('#txLanguage','ja-JP')
  await page.click('#txPreview')
  await page.waitForSelector('#txSample .question')
  assert.equal(await page.locator('#txSample .question').count(),21)
  await page.click('#txPreview')
  await sizes('locales-ja-'+role)
  await page.click('#close')
  await lang('zh-CN')
  await page.click('[data-permissions="tourist"]')
  await page.check('#guardSettings [name="noCopy"]')
  assert(await page.locator('#guardSettings [name="exportOff"]').isDisabled())
  await shot('guards')
  await page.click('#guardSettings .primary')
  await page.waitForSelector('.guardDialog[open]',{state:'detached'})
  await page.click('[data-permissions="tourist"]')
  assert(await page.locator('#guardSettings [name="noCopy"]').isChecked())
  await page.uncheck('#guardSettings [name="noCopy"]')
  await page.click('#guardSettings .primary')
  await page.waitForSelector('.guardDialog[open]',{state:'detached'})
  await page.click('[data-locale="operator"]')
  await page.waitForSelector('#txRows textarea')
  await shot('locale-cn')
 }
 await ctx.close()
}
py.stdin.end()
await browser.close()
assert.deepEqual(errors,[])
console.log('PASS 7 languages, author review, mobile, switches and response state')
})().catch(e=>{console.error(e);process.exit(1)})
