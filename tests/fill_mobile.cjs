const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {spawn}=require('node:child_process')
const path=require('node:path')
const {createInterface}=require('node:readline')

;(async()=>{
 const browser=process.env.QA_WEBKIT?await require("playwright").webkit.launch():await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined})
 const py=spawn('python',['-X','utf8','-B',path.join(__dirname,'view.py')],{stdio:['pipe','pipe','inherit']})
 const queue=[],errors=[],origin='http://local.invalid'
 createInterface({input:py.stdout}).on('line',line=>queue.shift()(JSON.parse(line)))
 const wire=(url,data=null,role='guest')=>new Promise(resolve=>{
  queue.push(resolve);py.stdin.write(JSON.stringify({url,data,role})+'\n')
 })
 const api=async(url,payload)=>{
  const r=await wire('/api/'+url,payload?JSON.stringify(payload):null,'survey_owner')
  const v=JSON.parse(Buffer.from(r.body,'base64'))
  assert.equal(r.status,200,v.error)
  return v
 }
 let role='guest',submitted
 const open=async width=>{
  const mobile=width<760
  const p=await browser.newPage({locale:'zh-CN',viewport:{width,height:mobile?667:900},isMobile:mobile,hasTouch:mobile,
   userAgent:mobile?'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Mobile Safari/537.36 MicroMessenger/8.0.57':undefined})
  p.setDefaultTimeout(5000)
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)})
  await p.route('**/*',async route=>{
   const req=route.request(),u=new URL(req.url())
   // The SDK is an offline test double. No external requests leave the harness.
   if(u.hostname==='res.wx.qq.com')return route.fulfill({contentType:'application/javascript',body:`
    window.wx={config(){},error(){},ready(cb){cb()},updateAppMessageShareData(data){window.wxCard=data},updateTimelineShareData(){}}`})
   if(u.protocol==='blob:')return route.continue()
   if(u.origin!==origin)return route.abort()
   if(u.pathname==='/api/wx-config/tourist')return route.fulfill({json:{}})
   const result=await wire(u.pathname+u.search,req.postData(),role)
   if(u.pathname.startsWith('/api/submit/'))submitted=JSON.parse(req.postData())
   if(u.pathname==='/api/form/tourist'){
    const form=JSON.parse(Buffer.from(result.body,'base64'))
    form.distribution.wxEnabled=true
    return route.fulfill({json:form})
   }
   await route.fulfill({...result,body:Buffer.from(result.body,'base64')})
  })
  return p
 }
 const shot=async(p,name)=>{if(process.env.DESIGN_SHOTS)await p.screenshot({path:path.join(process.env.DESIGN_SHOTS,name+'.png'),animations:'disabled'})}
 const inspect=async(p,name)=>{
  const outside=await p.evaluate(()=>[...document.querySelectorAll('main *,dialog[open] *')].filter(el=>{
   const r=el.getBoundingClientRect()
   return r.width&&(r.left< -1||r.right>innerWidth+1)
  }).map(e=>[e.tagName,e.className,e.innerText?.slice(0,25)]).slice(0,5))
  assert.deepEqual(outside,[],name)
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name)
 }
 try{
 const p=await open(320)
 const forms=(await api('session')).forms
 for(const kind of ['tourist','operator']){
  if(!forms[kind]){console.log('SKIP missing legacy workbook',kind);continue}
  await p.goto(origin+'/'+kind+(kind==='tourist'?'?lang=zh-CN':''))
  await p.waitForSelector('#q1')
  await shot(p,kind)
  assert(await p.isVisible('#dsWechat'))
  for(const lang of ['en-US','fr-FR','es-ES','ko-KR','ja-JP','zh-TW','original']){
   await p.selectOption('#answerLanguage',lang)
   await inspect(p,kind+lang)
   if(lang==='en-US')await shot(p,kind+'-en')
  }
  await p.tap('#share')
  await p.waitForSelector('#dsCode')
  await shot(p,kind+'-share')
  await inspect(p,'share')
  await p.tap('#close')
  for(const step of require('../public/questions.json')[kind].steps){
   await p.waitForSelector('#q'+step.questions[0].id)
   if(kind==='tourist'&&step.questions[0].id==='7'){
    await p.selectOption('#answerLanguage','en-US')
    await p.waitForFunction(()=>window.wxCard?.link.includes('lang=en-US'))
    assert.equal(await p.evaluate(()=>window.wxCard.title),await p.innerText('.form h1'))
    await p.tap('#quickLang')
    await p.tap('#languageMenu [data-choice=ja-JP]')
    await p.waitForFunction(()=>window.wxCard?.link.includes('lang=ja-JP'))
    assert.equal(new URL(p.url()).searchParams.get('lang'),null)
    assert.equal(await p.inputValue('#answerLanguage'),'')
    await p.selectOption('#answerLanguage','original')
    await p.waitForFunction(()=>window.wxCard?.link.includes('lang=original'))
   }
   for(const q of step.questions){
    const box=p.locator('#q'+q.id)
    if(q.kind==='long')await box.locator('textarea').fill('本地测试')
    else if(q.unit){
     for(const b of await box.locator('button').all()){
      await b.tap()
      await p.fill('#numberSearch','10')
      if(q.id==='8')await shot(p,'picker')
      await p.tap('#numberList [data-n="10"]')
     }
    }else{
     for(const options of await box.locator('.options').all())await options.locator('label').first().tap()
    }
    if(q.kind==='matrix')await shot(p,'matrix')
   }
   await p.tap('#next')
  }
  await p.waitForSelector('#respondAgain')
  if(kind==='tourist')assert.deepEqual(submitted.answers[19],Array(7).fill(1))
  else assert.deepEqual(submitted.answers[8],[10,10])
 }
 role='survey_owner'
 const phone=await open(375),desk=await open(1280)
 const image='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
 const {kind}=await api('create',{title:'移动填写',responseMode:'edit',responseIdentity:'account',allowResume:true,questions:[
  {kind:'dropdown',title:'分支',options:['展开','免填']},
  {kind:'email',title:'邮箱',when:{id:'1',value:'展开'}},
  {kind:'number',title:'数字',minimum:-2,maximum:100},
  {kind:'nps',title:'推荐度'},
  {kind:'rating',title:'评分'},
  {kind:'date',title:'日期'},
  {kind:'yesno',title:'是否',pageBreak:true},
  {kind:'rank',title:'排序',options:['第一','第二','第三']},
  {kind:'picture',title:'图片',options:['左','右'],images:[image,image]},
  {kind:'slider',title:'滑块'},
  {kind:'signature',title:'签名'},
  {kind:'file',title:'附件'}
 ]})
 const tap=s=>phone.tap(s)
 await phone.goto(origin+'/'+kind)
 await phone.selectOption('#q1 select','展开')
 await phone.fill('#q2 input','invalid')
 await phone.fill('#q3 input','0')
 await tap('#q4 label:first-child')
 await shot(phone,'nps')
 assert((await phone.locator('#q4 label').first().boundingBox()).height>=44)
 await tap('#q5 label:last-child')
 await tap('#q6 input')
 await tap('.datePanel [data-when="0"]')
 await tap('.datePanel [data-apply]')
 assert.match(await phone.inputValue('#q6 input'),/^\d{4}-\d{2}-\d{2}$/)
 await tap('#next')
 assert(await phone.innerText('#q2 .error'))
 await phone.selectOption('#q1 select','免填')
 assert(!await phone.isVisible('#q2'))
 await tap('#next')
 await tap('#q7 label:first-child')
 await tap('#q8 li:first-child [data-shift="1"]')
 await tap('#q9 label:last-child')
 await tap('#q10 input[type=range]')
 assert.equal(await phone.inputValue('#q10 input[type=number]'),'50')
 await tap('#q11 canvas')
 await phone.setInputFiles('#q12 input',{name:'测试.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4\n% isolated test\n%%EOF')})
 await phone.waitForFunction(()=>document.querySelector('#q12 output').textContent.includes('pdf'))
 await shot(phone,'sensitive')
 await phone.reload()
 await tap('#continueDraft')
 await phone.waitForSelector('#q7')
 await tap('#next')
 assert(await phone.innerText('#q11 .error'))
 assert(await phone.innerText('#q12 .error'))
 await tap('#q11 canvas')
 await phone.setInputFiles('#q12 input',{name:'测试.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4\n% isolated test\n%%EOF')})
 await phone.waitForFunction(()=>document.querySelector('#q12 output').textContent.includes('pdf'))
 await tap('#next')
 await phone.waitForSelector('#respondAgain')
 assert.equal(submitted.answers[2],undefined)
 assert.deepEqual(submitted.answers[8],['第二','第一','第三'])
 await desk.goto(origin+'/'+kind)
 await desk.click('#editPrevious')
 await desk.waitForSelector('#q1')
 await inspect(desk,'desktop')
 assert.equal(await desk.inputValue('#q3 input'),'0')
 await desk.fill('#q3 input','7')
 await desk.click('#next')
 await desk.click('#q11 canvas')
 await desk.setInputFiles('#q12 input',{name:'修订.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4\n% isolated test\n%%EOF')})
 await desk.waitForFunction(()=>document.querySelector('#q12 output').textContent.includes('pdf'))
 await desk.click('#next')
 await desk.waitForSelector('#respondAgain')
 assert.equal(submitted.revision,1)
 assert.equal(submitted.answers[3],7)
 assert.equal((await api('result/'+kind+'/online')).rows.length,1)
 const id=(await api('create',{title:'配额',questions:[
  {kind:'dropdown',title:'预定',options:['一','二'],quotas:[{value:'一',limit:1}]},
  {kind:'text',title:'补充',when:{id:'1',value:'一'}}
 ]})).kind
 for(const tab of [desk,phone]){
  await tab.goto(origin+'/'+id)
  await tab.selectOption('#q1 select','一')
  await tab.fill('#q2 input','测试')
 }
 await desk.click('#next')
 await desk.waitForSelector('#respondAgain')
 await tap('#next')
 await phone.waitForSelector('.quotaFull119')
 assert.equal(await phone.inputValue('#q1 select'),'')
 assert(await phone.isDisabled('#q1 option[value="一"]'))
 assert(!await phone.isVisible('#q2'))
 await phone.selectOption('#q1 select','二')
 await tap('#next')
 await phone.waitForSelector('#respondAgain')
 const rule=data=>api('admin/deadline',{kind:id,deadline:'',quota:0,...data})
 await rule({guardVersion:0,guards:{noCopy:true,hideShare:true,requestsOff:false,exportOff:false,privateResults:false}})
 await phone.reload()
 await phone.waitForSelector('#surveyGuardNote')
 assert.equal(await phone.locator('#share,#dsWechat').count(),0)
 await rule({deadline:'2020-01-01T01:00'})
 await phone.reload()
 await phone.waitForSelector('#go')
 assert.match(await phone.innerText('main'),/过期/)
 await rule({paused:true})
 await phone.reload()
 await phone.waitForSelector('#go')
 assert.match(await phone.innerText('main'),/暂停/)
 await rule({collection:{users:['survey_owner'],maximum:1,rev:0}})
 role='guest'
 await phone.reload()
 await phone.waitForSelector('#go')
 assert.match(await phone.innerText('main'),/登录/)
 assert.deepEqual(errors,[])
 console.log('PASS mobile fill, touch, branches, autosave, cross-device edit, concurrent quota and access states')
 }finally{await browser.close();py.stdin.end()}
})().catch(e=>{console.error(e);process.exitCode=1})
