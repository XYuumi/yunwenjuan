const {chromium}=require("playwright"),path=require("path"),assert=require("assert");
(async()=>{
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined})
const py=require('child_process').spawn('python',['-B',path.join(__dirname,'view.py')],{stdio:['pipe','pipe','inherit']})
const pending=[]
require('readline').createInterface({input:py.stdout}).on('line',line=>pending.shift()(JSON.parse(line)))
const root='http://local.invalid', errors=[]
for(const role of ['guest']){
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
 const url=role==='admin'?'/admin':touch?'/mine':'/templates'
 await page.goto(root+url)
 const shot=async(name,el)=>{if(!process.env.SURVEY_SCREENSHOTS)return;const opts={path:path.join(process.env.SURVEY_SCREENSHOTS,name+'.png'),animations:'disabled'};if(el)await page.locator(el).screenshot(opts);else await page.screenshot(opts)}



 await page.waitForSelector('[data-template="0"]')
 assert.equal(await page.locator('[data-template]').count(),40)
 const kinds=await page.evaluate(()=>new Set(Array.from({length:40},(_,i)=>templateQuestions(i).map(q=>q.kind)).flat()).size)
 assert.equal(kinds,12)
 for(const loc of ['zh-CN','ja-JP','en-US','zh-TW','ko-KR','fr-FR','es-ES']){
  await page.click('#quickLang:enabled')
  await page.click('#languageMenu [data-choice="'+loc+'"]')
  await page.waitForSelector('html[lang="'+loc+'"] #quickLang:enabled')
  for(const width of [320,1280]){
   await page.setViewportSize({width,height:900})
   await page.waitForTimeout(100)
   const over=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
   assert(over<=0,[loc,width,over])
   await page.locator('#shelf').evaluate(el=>window.scrollTo(0,scrollY+el.getBoundingClientRect().top-(innerWidth<520?320:232)))
   await page.waitForTimeout(120)
   if(loc==='zh-CN'||loc==='ja-JP')await shot('templates-'+loc+width)
  }
  assert.equal(await page.locator('.gc-card').count(),40)
 }
 await page.click('#quickTheme')
 await page.click('#quickLang:enabled')
 await page.click('#languageMenu [data-choice="zh-CN"]')
 await page.waitForTimeout(200);await shot('templates-night')
 for(let i=0;i<40;i++){
  await page.locator('.gc-cover[data-preview="'+i+'"]').click()
  assert.equal(await page.locator('dialog .question').count(),await page.evaluate(i=>templateQuestions(i).length,i))
  await page.keyboard.press('Escape')
 }
 console.log('PASS template cards, 12 types, 40 previews')
 await ctx.close()
}
py.stdin.end()
await browser.close()
assert.deepEqual(errors,[])
})().catch(e=>{console.error(e);process.exit(1)})
