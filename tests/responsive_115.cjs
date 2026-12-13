// Exercise public and authenticated screens against an isolated disposable database.
const {chromium}=require('playwright'),path=require('path'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined})
 const py=require('child_process').spawn('python',['-B',path.join(__dirname,'view.py'),'--transferred'],{stdio:['pipe','pipe','inherit']})
 const pending=[],errors=[],root='http://local.invalid'
 require('readline').createInterface({input:py.stdout}).on('line',line=>pending.shift()(JSON.parse(line)))
 const page=await browser.newPage({locale:'zh-CN',reducedMotion:'reduce'})
 page.setDefaultTimeout(4500)
 page.on('pageerror',e=>errors.push(e.message))
 let role='guest'
 await page.route('**/*',async r=>{
  const req=r.request(),url=req.url().slice(root.length).split('#')[0],data=req.postData()
  const x=await new Promise(res=>{pending.push(res);py.stdin.write(JSON.stringify({url,data,role})+'\n')})
  await r.fulfill({...x,body:Buffer.from(x.body,'base64')})
 })
 try{
 const urls=['/','/templates','/features','/privacy','/about','/results','/create','/mine','/mine?view=inbox','/mine?view=forms','/mine?view=approval','/mine?view=teams','/admin?view=users','/admin?view=site','/admin?view=journal','/admin?view=health','/admin?view=policy','/admin?view=releases','/tourist','/operator',...['board','records','audience','cross','compare','stats'].map(t=>'/mine?view=results&q=tourist&tab='+t)]
 let checks=0
 const failures=[]
 for(const lang of ['zh-CN','zh-TW','ja-JP','ko-KR','en-US','fr-FR','es-ES']){
 for(const route of urls){
  role=route.startsWith('/admin')?'admin':/^\/(mine|create)/.test(route)?'survey_owner':'guest'
  await page.goto(root+route+(route.includes('?')?'&':'?')+'lang='+lang)
  await page.waitForSelector('main:not([aria-busy])',{state:'attached'})
  if(route.endsWith('audience'))await page.waitForSelector('#regionBars b')
  if(route.endsWith('board'))await page.waitForSelector('#brEdition')
  for(const width of [320,390,768,1440]){
   await page.setViewportSize({width,height:812})
   const overflow=await page.evaluate(async (w)=>{
    document.documentElement.dataset.theme=w===320||w===768?'dark':'light'
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
    return document.documentElement.scrollWidth-innerWidth
   },width)
   if(overflow>1)failures.push({route,lang,width,overflow})
   checks++
  }
 }
 }
 assert.deepEqual(errors,[])
 assert.deepEqual(failures,[])
 console.log('PASS',checks,'viewport checks')
 }finally{py.stdin.end();await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})