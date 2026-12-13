const {chromium}=require('playwright'),path=require('path'),assert=require('node:assert/strict')
;(async()=>{
 const py=require('child_process').spawn('python',['-X','utf8','-B',path.join(__dirname,'view.py'),'--transferred'],{stdio:['pipe','pipe','inherit']})
 const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined})
 const requests=[],errors=[],origin='http://local.invalid'
 require('readline').createInterface({input:py.stdout}).on('line',l=>requests.shift()(JSON.parse(l)))
 try{
  for(const role of ['survey_owner','admin','guest']){
   const page=await browser.newPage({viewport:{width:1280,height:810},reducedMotion:'reduce',locale:'zh-CN'})
   page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
   page.setDefaultTimeout(3500)
   await page.route('**/*',async r=>{
    const req=r.request()
    const x=await new Promise(resolve=>{requests.push(resolve);py.stdin.write(JSON.stringify({url:req.url().slice(origin.length),data:req.postData(),role})+'\n')})
    await r.fulfill({...x,body:Buffer.from(x.body,'base64')})
   })
   async function layout(id){
    for(const width of [1280,1024,768,430,390,375,320]){
     await page.setViewportSize({width,height:810})
     await page.waitForTimeout(55)
     if(process.env.SURVEY_SCREENSHOTS&&[1280,320].includes(width))await page.screenshot({path:path.join(process.env.SURVEY_SCREENSHOTS,id+role+width+'.png')})
     const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
     if(overflow>0)errors.push([id,role,width,overflow])
    }
   }
   if(role==='guest'){
    await page.goto(origin+'/templates')
    await page.locator('.libtools input').fill('反馈')
    await page.locator('[data-preview]').first().click()
    await page.locator('#backPreview').click()
    await page.evaluate(()=>navigate('/about'))
    await page.goBack()
    await page.waitForSelector('.libtools input')
    assert.equal(await page.inputValue('.libtools input'),'反馈')
    await layout('gallery')
   }else{
    await page.goto(origin+(role==='admin'?'/admin':'/mine'))
    await page.waitForSelector('#trendSummary b')
    assert.equal(await page.locator('#range').count(),0)
    assert.equal(await page.locator('#trendSummary b').first().innerText(),'270')
    await layout('dashboard')
    await page.click('.touchNav [data-item=forms]')
    await page.waitForSelector('.formRow')
    await layout('forms')
    await page.locator('[data-manage],[data-organize]').first().click()
    assert(await page.isVisible('dialog [data-permissions]'))
    await page.click('dialog [data-permissions]')
    await page.waitForSelector('#guardSettings')
    await page.click('#close')
    await page.fill('.filters input[type=search]','not-matching')
    await page.click('.resetList')
    assert.equal(await page.locator('.formRow').count(),2)
   }
   await page.close()
  }
  assert.deepEqual(errors,[])
  console.log('PASS transferred dashboard, compact actions, list reset and template return')
 }finally{py.stdin.end();await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
