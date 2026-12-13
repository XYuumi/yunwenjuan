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

 const problems=new Map()
 const inspect=async(scope,width,loc)=>{
  const errors=await page.evaluate(scope=>{
   const e=[]
   const check=(sel,parent)=>{
    for(const n of document.querySelectorAll(scope+' '+sel)){
     const p=n.closest(parent);if(!p)continue
     const b=n.getBoundingClientRect(),r=p.getBoundingClientRect()
     if(!b.width||!b.height)continue
     if(b.left<r.left-1||b.right>r.right+1||b.bottom>r.bottom+1||b.top<r.top-1)
       e.push([sel,n.closest('.gc-card')?.querySelector('h3')?.innerText||parent,Math.ceil(b.right-r.right),Math.ceil(b.bottom-r.bottom)])
    }
   }
   check('.gc-matrix i','.gc-sample')
   check('.gc-matrix i','.gc-matrix')
   check('.gc-sample :is(.gc-input,.gc-stars,.gc-number,.gc-question,.gc-range i,.gc-picks)','.gc-sample')
   check('.gc-picks>span','.gc-picks')
   check('.gc-action>*','.gc-card')
   check('article :is(.gc-scene,.gc-body,.gc-sample)','.gc-card')
   check('.question :is(input,textarea,select,label,svg)','.question')
   if(document.documentElement.scrollWidth>innerWidth)e.push(['page'])
   return e
  },scope)
  for(const e of errors){const id=e[0]+':'+e[1];if(!problems.has(id))problems.set(id,[width,loc,e])}
 }
 for(const loc of (process.env.QUICK?['zh-CN']:['zh-CN','ja-JP','en-US','zh-TW','ko-KR','fr-FR','es-ES'])){
  await page.click('#quickLang:enabled')
  await page.click('#languageMenu [data-choice="'+loc+'"]')
  await page.waitForSelector('html[lang="'+loc+'"] #quickLang:enabled')
  for(const width of [320,360,390,570,571,768,840,980,981,1100,1280,1440]){
   await page.setViewportSize({width,height:900})
   await inspect('#shelf',width,loc)
   if(width===1280&&loc==='zh-CN'){
    await page.locator('.gc-card').nth(4).scrollIntoViewIfNeeded()
    await shot('sample','.gc-card:nth-child(5)')
    await page.locator('#shelf').evaluate(el=>window.scrollTo(0,scrollY+el.getBoundingClientRect().top-85))
    await page.waitForTimeout(400)
    await shot('gallery')
   }
  }
  if(!process.env.QUICK){
   await page.setViewportSize({width:320,height:750})
   for(let i=0;i<40;i++){
    await page.locator('.gc-cover[data-preview="'+i+'"]').click()
    await inspect('dialog',320,loc)
    await page.keyboard.press('Escape')
   }
  }
 }
 console.log('overflow count',problems.size,[...problems.values()].slice(0,20))
 assert.equal(problems.size,0)
 await ctx.close()
}
py.stdin.end()
await browser.close()
assert.deepEqual(errors,[])
})().catch(e=>{console.error(e);process.exit(1)})
