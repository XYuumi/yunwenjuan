// Local, isolated tests. No URLs or tokens belong to production.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path')
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined})
 const worker=require('node:child_process').spawn('python',['-B',path.join(__dirname,'view.py'),'--transferred'],{stdio:['pipe','pipe','inherit']})
 const pending=[],errors=[],origin='http://local.invalid'
 let role='survey_owner'
 require('node:readline').createInterface({input:worker.stdout}).on('line',line=>pending.shift()(JSON.parse(line)))
 try{
  const page=await browser.newPage({locale:'zh-CN',userAgent:'Mozilla/5.0 MicroMessenger',hasTouch:true,reducedMotion:'reduce'})
  page.setDefaultTimeout(5000)
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',async route=>{
   const r=route.request()
   const url=r.url().slice(origin.length).split('#')[0]
   const x=await new Promise(res=>{pending.push(res);worker.stdin.write(JSON.stringify({url,data:r.postData(),role})+'\n')})
   let body=Buffer.from(x.body,'base64')
   if(url==='/api/stats-public'){
    const result=JSON.parse(body)
    // The guest UI should still redact raw text in the event of a malformed response.
    result.questions.at(-1).texts=['TEST_PRIVATE_TEXT']
    body=Buffer.from(JSON.stringify(result))
   }
   await route.fulfill({...x,body})
  })
  const size=async width=>{
   await page.setViewportSize({width,height:740})
   await page.waitForTimeout(90)
   assert(await page.evaluate(()=>[document.documentElement,...document.querySelectorAll('dialog[open]')].every(x=>x.scrollWidth<=x.clientWidth+1)),'overflow at '+width)
  }
  const shot=async name=>{
   if(process.env.SURVEY_SCREENSHOTS)await page.screenshot({path:path.join(process.env.SURVEY_SCREENSHOTS,name+'.png')})
  }
  await page.goto(origin+'/mine?view=results&q=operator')
  await page.click('#shareReport')
  await page.click('#statProspect summary')
  assert.match(await page.innerText('#statCapabilities'),/不可导出/)
  for(const k of ['individual','ip','text','export'])await page.check('#statGrant [name='+k+']')
  await page.selectOption('#statGrant [name=days]','0')
  assert.match(await page.innerText('#statCapabilities'),/长期有效/)
  assert.match(await page.innerText('#statCapabilities'),/IP 地址/)
  assert.match(await page.innerText('#statHint-text'),/补录/)
  for(const width of [1280,390,320])await size(width)
  await page.locator('#statProspect').evaluate(el=>el.scrollIntoView({block:'center'}))
  await shot('preview-rights')
  await page.uncheck('#statGrant [name=individual]')
  await page.uncheck('#statGrant [name=text]')
  assert(!await page.isChecked('#statGrant [name=ip]'))
  await page.click('#statGrant [type=submit]')
  await page.waitForSelector('#statPreview')
  const url=new URL(await page.getAttribute('#statPreview','href'))
  assert.match(await page.innerText('#statManage .statAudience'),/仅汇总统计/)
  assert.equal(await page.inputValue('#statUrl'),url.href)
  role='guest'
  await page.goto(origin+url.pathname+url.hash)
  await page.waitForSelector('#statJump')
  assert.equal(await page.locator('#statView,.statReport details').count(),0)
  assert.doesNotMatch(await page.innerText('.statReport'),/TEST_PRIVATE_TEXT/)
  assert.match(await page.innerText('.statWechat'),/浏览器打开/)
  for(const width of [1280,390,320])await size(width)
  await shot('shared-mobile')
  await page.selectOption('#statJump','4')
  await page.waitForFunction(()=>document.activeElement===document.querySelectorAll('.statItem')[4])
  await shot('shared-jump')
  await page.click('#statTop')
  assert.deepEqual(errors,[])
  console.log('PASS recipient preview, redaction, WeChat hint, phone viewport and question navigation')
 }finally{worker.stdin.end();await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
