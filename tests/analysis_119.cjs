// Uses the standard in-memory HTTP harness. No live data is written or posted.
const {chromium}=require('playwright'),path=require('path'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined})
 const py=require('child_process').spawn('python',['-X','utf8','-B',path.join(__dirname,'view.py')],{stdio:['pipe','pipe','inherit']})
 const pending=[],errors=[],root='http://local.invalid'
 require('readline').createInterface({input:py.stdout}).on('line',line=>pending.shift()(JSON.parse(line)))
 const page=await browser.newPage({locale:'zh-CN',reducedMotion:'reduce',viewport:{width:1280,height:810}})
 page.setDefaultTimeout(4500)
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
 let restricted=false
 const wire=(url,data)=>new Promise(res=>{
  pending.push(res)
  py.stdin.write(JSON.stringify({url,data,role:'survey_owner'})+'\n')
 })
 await page.route('**/*',async route=>{
  const req=route.request(),url=req.url().slice(root.length)
  const x=await wire(url,req.postData())
  let body=Buffer.from(x.body,'base64')
  if(restricted&&url.includes('/session')){
   const result=JSON.parse(body)
   if(result.forms?.tourist){
    Object.assign(result.forms.tourist,{owner:false,access:'view',noCopy:true})
    body=Buffer.from(JSON.stringify(result))
   }
  }
  await route.fulfill({...x,body})
 })
 try{
  const url=root+'/mine?view=results&q=tourist&tab=cross&source=original'
  await page.goto(url)
  await page.selectOption('#split119',{index:1})
  await page.waitForSelector('#slice119')
  await page.click('#compare119')
  const cell=page.locator('#crossTable .anCell:enabled').first()
  const n=Number(await cell.locator('b').innerText())
  assert(await page.locator('#crossTable .delta119').count()>0)
  await cell.click()
  await page.waitForSelector('#returnPlot')
  assert.equal(Number((await page.textContent('#matches')).match(/\d+/)[0]),n)
  await page.click('#returnPlot')
  await page.fill('#title119','=TEST')
  await page.click('#add119')
  await page.click('#swapAxes')
  await page.click('#add119')
  await page.click('.move119')
  assert.equal(await page.locator('#items119 article').count(),2)
  const [file]=await Promise.all([page.waitForEvent('download'),page.click('#reportCsv119')])
  const csv=require('fs').readFileSync(await file.path(),'utf8')
  assert(csv.startsWith('\uFEFF"\'=TEST"'))
  assert.equal(csv.split('有效配对').length,3)
  assert(csv.includes('基准组'))
  await page.reload()
  await page.waitForSelector('.move119')
  assert.equal(await page.inputValue('#title119'),'=TEST')
  await page.locator('.remove119').first().click()
  assert.equal(await page.locator('#items119 article').count(),1)
  await page.fill('#keyword','unmatched-test-119')
  await page.waitForSelector('#reportCsv119',{state:'detached'})
  assert.equal(await page.locator('#items119 .anCell').count(),0)
  await page.fill('#keyword','')
  await page.waitForSelector('#reportCsv119:enabled')
  for(const lang of ['en-US','ja-JP','ko-KR','fr-FR','es-ES','zh-TW']){
   await page.setViewportSize({width:360,height:800})
   await page.goto(url+'&lang='+lang)
   await page.click('#compare119')
   assert.notEqual(await page.innerText('#compare119'),'分组对比')
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),lang)
  }
  restricted=true
  const downloads=[]
  page.on('download',file=>downloads.push(file))
  await page.click('#csv119')
  await page.waitForSelector('#add119')
  await page.waitForSelector('#csv119',{state:'detached'})
  assert.equal(downloads.length,0)
  assert.equal(await page.locator('#csv119,#reportCsv119').count(),0)
  assert.deepEqual(errors,[])
  console.log('PASS 1.19 layered drill, comparison, report storage, CSV, locales, mobile and export permissions')
 }finally{py.stdin.end();await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
