const {chromium}=require("playwright"),path=require("path"),assert=require("assert");
(async()=>{
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined})
const py=require('child_process').spawn('python',['-B',path.join(__dirname,'view.py')],{stdio:['pipe','pipe','inherit']})
const pending=[]
require('readline').createInterface({input:py.stdout}).on('line',line=>pending.shift()(JSON.parse(line)))
const root='http://local.invalid', errors=[]
for(let role of ['survey_owner']){
 const touch=role==='survey_owner',ctx=await browser.newContext({locale:'zh-CN',colorScheme:'dark',hasTouch:touch,reducedMotion:touch?'reduce':'no-preference'})
 const page=await ctx.newPage()
 page.setDefaultTimeout(5000)
 page.on('pageerror',e=>{errors.push(e.message);console.log('ERROR',e.message)})
 page.on('console',msg=>{if(msg.type()==='error')console.log(msg.text().slice(0,140))})
 await page.route('**/*',async r=>{
 const req=r.request()
 const x=await new Promise(res=>{pending.push(res);py.stdin.write(JSON.stringify({url:req.url().slice(root.length),data:req.postData(),role})+'\n')})
 await r.fulfill({...x,body:Buffer.from(x.body,'base64')})
 })
 const url=role==='admin'?'/admin':touch?'/mine':'/templates'

 const shot=async(name,el)=>{if(!process.env.SURVEY_SCREENSHOTS)return;const opts={path:path.join(process.env.SURVEY_SCREENSHOTS,name+'.png'),animations:'disabled'};if(el)await page.locator(el).screenshot(opts);else await page.screenshot(opts)}




 const check=async (label,el)=>{
   await page.waitForTimeout(250)
   const overflow=await page.evaluate(()=>[document.documentElement.scrollWidth-innerWidth,...[...document.querySelectorAll('dialog[open],.rules111,.guardBody,.form,.unlock111')].map(n=>n.scrollWidth-n.clientWidth)])
   await shot(label,el)
   assert(overflow.every(n=>n<=1),label+JSON.stringify(overflow))
 }
 await page.setViewportSize({width:1280,height:895})
 await page.goto(root+'/create')
 await page.fill('#docTitle','产品使用体验调查')
 for(const [type,title] of [['slider','您对产品的整体体验打几分？'],['rank','请按重要程度排列以下功能']]){
  await page.click('.palette [data-type='+type+']')
  await page.locator('.editTitle').last().fill(title)
 }
 await page.locator('.editOpts').last().fill('使用流畅度\n功能完整度\n界面设计')
 await page.evaluate(()=>window.scrollTo(0,0))
 await page.selectOption('#draftMode','edit')
 await page.waitForSelector('#savedAt:not([hidden])')
 await check('editor')
 await page.click('#publish')
 await page.waitForSelector('#publishForm')
 await page.setViewportSize({width:1280,height:1120})
 await check('launch','dialog')
 await page.setViewportSize({width:1280,height:895})
 await page.keyboard.press('Escape')
 await page.goto(root+'/mine?view=results&q=tourist&tab=stats&source=original')
 await page.click('[data-tab=cross]')
 await page.waitForSelector('#crossTable .anCell:enabled')
 await page.locator('#crossTable').evaluate(n=>window.scrollTo(0,n.getBoundingClientRect().top+scrollY-360))
 await check('analysis')
 await page.goto(root+'/mine?view=forms')
 await page.click('[data-permissions="tourist"]')
 await page.click('dialog .rules111 summary')
 await page.fill('[name=fillPin]','secret-test')
 await check('rules','dialog')
 await page.setViewportSize({width:320,height:720})
 await check('rules320')
 await page.click('#guardSettings .primary')
 await page.waitForSelector('dialog[open]',{state:'detached'})
 await page.evaluate(()=>shareSurvey('tourist'))
 await page.locator('.ds-tabs button').last().click()
 await page.click('dialog .rules111 summary')
 await page.check('#brandBanner')
 await page.check('#brandTint')
 await check('branding320')
 await page.click('#dsEditor .primary')
 await page.waitForSelector('#dsChannels')
 await page.keyboard.press('Escape')
 role='guest'
 await page.goto(root+'/tourist')
 await page.waitForSelector('.unlock111')
 await check('pin320')
 await page.fill('.unlock111 input','incorrect')
 await page.click('.unlock111 button')
 await page.waitForSelector('.unlock111 .error:not(:empty)')
 role='admin'
 await page.goto(root+'/admin?view=health')
 await page.waitForSelector('.opsSplit progress')
 await check('health320')
 await page.setViewportSize({width:1280,height:900})
 await check('health')
 role='guest'
 await page.goto(root+'/about?guide=4')
 await page.waitForSelector('.releaseItem')
 await page.locator('.notesTabs').evaluate(el=>window.scrollTo(0,scrollY+el.getBoundingClientRect().top-85))
 await check('updates')
 await ctx.close()
}
py.stdin.end()
await browser.close()
assert.deepEqual(errors,[])
console.log('PASS editor, cross-tab, collection, branding, unlock, health and history')
})().catch(e=>{console.error(e);process.exit(1)})
