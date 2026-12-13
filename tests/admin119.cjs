// Real UI actions, with every same-origin request served by a temporary database.
const {chromium}=require('playwright'),path=require('path'),assert=require('node:assert/strict')
const origin='http://local.invalid'
async function exercise(browser,width){
 const mobile=width<700
 const page=await browser.newPage({viewport:{width,height:mobile?660:830},isMobile:mobile,hasTouch:mobile,
  locale:'zh-CN',reducedMotion:'reduce',...(mobile?{userAgent:'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/126.0.0.0 Mobile Safari/537.36 MicroMessenger/8.0.49'}:{})})
 const py=require('child_process').spawn('python',['-X','utf8','-B',path.join(__dirname,'view.py'),'--admin-fixture'],{stdio:['pipe','pipe','inherit']})
 const pending=[],errors=[]
 require('readline').createInterface({input:py.stdout}).on('line',l=>pending.shift()(JSON.parse(l)))
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
 page.setDefaultTimeout(4500)
 await page.route('**/*',async r=>{
  const req=r.request()
  if(req.url().startsWith('blob:'))return r.continue()
  if(!req.url().startsWith(origin+'/'))return r.abort()
  const x=await new Promise(resolve=>{pending.push(resolve);py.stdin.write(JSON.stringify({url:req.url().slice(origin.length),data:req.postData(),role:'admin'})+'\n')})
  await r.fulfill({...x,body:Buffer.from(x.body,'base64')})
 })
 const $=s=>page.locator(s),tap=s=>mobile?$(s).tap():$(s).click(),fill=(name,value)=>page.fill('body [name="'+name+'"]:visible',value)
 const snap=async id=>{
  if(process.env.SURVEY_SCREENSHOTS)await page.screenshot({path:path.join(process.env.SURVEY_SCREENSHOTS,'admin-'+id+'-'+width+'.png')})
  const overflow=await page.evaluate(()=>Math.max(document.documentElement.scrollWidth-innerWidth,...[...document.querySelectorAll('dialog[open]')].map(d=>d.scrollWidth-d.clientWidth)))
  if(overflow>1)errors.push([id,width,overflow])
  if(mobile){
   const small=await page.evaluate(()=>[...document.querySelectorAll('#users button,#queue button,#caseRows button,#logSearch button,#notesAdmin button,#platformPolicy button,#siteSettings button,.accountBox button,dialog.userDrawer[open] .btns>*')]
    .filter(b=>b.offsetHeight&&b.offsetHeight<44).map(b=>b.id||b.className))
   if(small.length)errors.push([id,width,'small controls',small.slice(0,3)])
  }
 }
 const view=async (name,selector)=>{
  if(mobile)await tap('#menu')
  await tap('.sideLinks [data-view='+name+']')
  await page.waitForSelector(selector)
  await snap(name)
 }
 const submit=async ()=>{
  await tap('#opDialog button[type=submit]')
  await page.waitForSelector('dialog[open]',{state:'hidden'})
  await page.waitForSelector('main:not([aria-busy])')
 }
 try{
  await page.goto(origin+'/admin')
  await page.waitForSelector('#dashReload')
  await snap('overview')
  const contains=async (s,text)=>$(s).filter({hasText:text}).first().waitFor()
  const download=async (s,pattern)=>{
   const [file]=await Promise.all([page.waitForEvent('download'),tap(s)])
   assert.match(require('fs').readFileSync(await file.path(),'utf8'),pattern)
  }
  await tap('#dashReload');await $('main:not([aria-busy])').waitFor();
  await tap('[data-period="7"]');await tap('[data-chart="bar"]')
  await tap('#trendDetails');await tap('#close')
  await view('metrics','#opsDay')
  for(const span of [7,90,0,30]){
   await tap('[data-span="'+span+'"]')
   await page.waitForSelector('#ops118:not([aria-busy]) .opsBars')
   assert.equal(await $('.opsBars button').count(),span||1)
  }
  await tap('#metricsRefresh')
  await tap('.opsBars button:last-child')
  await contains('#opsDay','· 1')
  await download('#metricsExport',/日期,答卷总数[\s\S]+,1/)
  await view('inbox','#onlyUnread')
  await tap('#onlyUnread');await page.selectOption('#inboxFilter118','reports')
  await $('#inboxEmpty118').waitFor();await tap('#clearInbox118');await tap('#readAll')
  await $('[data-inbox-id][data-seen="1"]').waitFor()
  await tap('[data-inbox-id]')
  await $('[data-case]').waitFor();await snap('cases')
  await page.fill('.search input','标题');await page.selectOption('#caseType',{index:1})
  await tap('[data-control]');await tap('#close')
  await tap('[data-case]');await fill('note','已复核');await submit()
  await page.selectOption('#caseType',{index:2});await contains('#caseRows','已复核')
  await view('approval','#filter')
  await tap('#refresh');await $('main:not([aria-busy])').waitFor();await page.fill('.search input','visitor_00')
  await tap('[data-do=approved]');await fill('until','2037-12-31T23:00');await fill('note','限时');await submit()
  await page.selectOption('#filter','已通过');await contains('#queue','2037-12-31')
  await tap('[data-do=revoked]');await submit();await contains('#queue','已撤销')
  await tap('[data-do=rejected]');await submit();await contains('#queue','已拒绝')
  await view('forms','.batchPick')
  for(const state of [1,0]){
   await tap('#pickAll');await tap('[data-pause="'+state+'"]');await fill('note','测试');await submit()
   await contains('.formRow .badge',state?'已暂停':'收集中')
  }
  await tap('[data-manage]');await tap('[data-transfer]');await fill('name','visitor_01');await fill('note','测试转交')
  await submit();await contains('.formName','visitor_01')
  await view('users','#uNext')
  await tap('#uNext');await $('#uPrev:enabled').waitFor();await tap('#uPrev')
  for(const index of [1,2,3,0])await page.selectOption('#uSort',{index})
  await page.fill('.search input','survey_owner');await tap('[data-lookup]');await snap('drawer')
  await tap('#endLogin');await submit()
  await page.fill('.search input','survey_owner');await tap('[data-lookup]')
  assert(await $('#endLogin').isDisabled())
  await tap('#resetUser');await fill('adminPassword','isolated-admin')
  await fill('password','dummy-new-password');await fill('confirm','dummy-mismatch')
  await tap('#opDialog [type=submit]');await contains('dialog .error','不一致')
  await fill('confirm','dummy-new-password');await submit()
  await page.fill('.search input','visitor_00')
  await tap('[data-toggle]');await fill('note','试停');await submit()
  await page.selectOption('#uState',{index:2});await contains('#users','visitor_00')
  await tap('[data-toggle]');await fill('note','恢复');await submit()
  await page.selectOption('#uState',{index:1});await page.fill('.search input','visitor_00');await tap('[data-lookup]')
  await tap('dialog a[href*="journal"]')
  await $('#logNext').waitFor();assert.equal(await $('#logActor').inputValue(),'visitor_00')
  await tap('#logSearch [type=reset]');await $('#logNext:enabled').waitFor();await snap('journal')
  await tap('#logNext');await $('#logPrev:enabled').waitFor();await tap('#logPrev')
  await page.selectOption('#logEvent','注册');await page.fill('#logActor','visitor_01')
  await page.fill('#logDay','2020-01-01');await page.fill('#logEnd','2037-01-01')
  await tap('#logSearch .primary');await contains('#events','共 1 条')
  await download('#logCsv',/visitor_01,注册/)
  await view('site','#siteSettings')
  await fill('name','临时网站名');await contains('#sitePreview','临时网站名')
  await tap('#siteSettings [type=reset]');await contains('#sitePreview','云问卷')
  const config={name:'演示调研',tagline:'演示简介',description:'演示描述',domain:'https://demo.example.com/',company:'测试单位',icp:'示例备案号',police:'示例123',phone:'12345',email:'contact@example.com',loginTitle:'演示登录',loginIntro:'演示说明',surveyBrand:'演示品牌',accent:'#1188FF',doneTitle:'谢谢',doneNote:'测试完成'}
  await fill('domain','invalid');await tap('#siteSettings [type=submit]');await contains('#siteError','域名')
  for(const [name,value] of Object.entries(config))await fill(name,value)
  await tap('#siteSettings [type=submit]');await $('.logoRow:has-text("演示调研")').waitFor({state:'attached'})
  await page.reload();await $('#siteSettings').waitFor()
  for(const [name,value] of Object.entries(config))assert.equal(await $('#siteSettings [name="'+name+'"]').inputValue(),name==='domain'?'demo.example.com':value)
  await view('policy','#brandDrop')
  await page.selectOption('[name=register]','0');await page.selectOption('[name=always]','1');await fill('notice','测试公告')
  await tap('#platformPolicy button');await contains('.toast.on','策略已生效')
  await page.reload();await $('#platformPolicy').waitFor()
  assert.equal(await $('[name=notice]').inputValue(),'测试公告')
  assert.equal(await $('[name=register]').inputValue(),'0');assert.equal(await $('[name=always]').inputValue(),'1')
  const choose=async file=>{
   const [picker]=await Promise.all([page.waitForEvent('filechooser'),tap('#brandDrop')])
   await picker.setFiles(file)
  }
  await choose({name:'invalid.png',mimeType:'image/png',buffer:Buffer.from('invalid')})
  await $('#brandStatus.invalid').waitFor()
  const image={name:'示例.png',mimeType:'image/png',buffer:await $('#brandDrop').screenshot()}
  await choose(image);await tap('#cancelBrand');assert(await $('#saveBrand').isDisabled())
  await choose(image);await tap('#saveBrand');await $('#resetBrand').waitFor()
  await page.reload();await $('#resetBrand').waitFor()
  page.once('dialog',d=>d.accept());await tap('#resetBrand');await $('#resetBrand').waitFor({state:'hidden'})
  await view('releases','#addNote')
  await tap('#addNote');await snap('releaseDialog')
  await fill('version','98.1.2');await fill('released','2025-01-01');await fill('displayTime','09:30')
  await fill('title','示例公告');await fill('content','测试内容')
  for(const [i,lang] of ['en','ja'].entries()){
   await tap('#opDialog summary >> nth='+i);await fill('title_'+lang,lang+' title');await fill('content_'+lang,lang+' content')
  }
  await submit()
  const row='.noteRow:has-text("98.1.2") '
  for(const action of ['edit','publish','edit','withdraw']){
   await tap(row+'[data-note='+action+']')
   if(action==='edit')await fill('content','测试内容更新')
   await submit()
  }
  await contains(row+'.badge','草稿')
  await view('health','#reloadOps');await tap('#reloadOps')
  await $('main:not([aria-busy])').waitFor();await tap('#backupNow');await submit()
  await $('.opsSplit .box:has(#backupNow) .opLine').waitFor()
  await view('account','#factorSetup')
  await tap('button[data-session]:visible >> nth=0');await submit()
  await tap('#offDevices');await submit()
  await $('#offDevices:disabled').waitFor()
  await tap('#factorSetup');await page.fill('#opDialog [name=password]','isolated-admin');await tap('#opDialog [type=submit]')
  const secret=await $('.seed119').innerText()
  const otp=()=>require('child_process').execFileSync('python',['-B','-c',
   'from backend.platform.identity import totp;import sys,time;print(totp(sys.stdin.read(),int(time.time()/30)))'],
   {cwd:path.resolve(__dirname,'..'),input:secret,encoding:'utf8'}).trim()
  for(let i=0;i<2;i++){
   await fill('code',otp());await tap('#opDialog [type=submit]')
   await $('#factorDone,dialog .error:not(:empty)').first().waitFor()
   if(await $('#factorDone').isVisible())break
  }
  const recovery=(await $('.recovery119').innerText()).split('\n')
  assert.equal(recovery.length,8)
  await tap('#factorDone');await contains('#factorSetup','关闭')
  await tap('#factorSetup');await page.fill('#opDialog [name=password]','isolated-admin');await fill('code',recovery[0]);await submit()
  await contains('#factorSetup','启用')
  await fill('old','isolated-admin');await fill('password','updated-admin');await fill('repeat','updated-admin')
  await tap('#passwd button');await contains('.toast.on','已修改密码')
  await tap('#findOps');await page.fill('#quickSearch','网站设置');await tap('#hits .chosen')
  await $('#siteSettings').waitFor()
  await tap('#logout');await $('body.gateway').waitFor({state:'attached'})

  assert.deepEqual(errors,[])
  console.log('PASS admin',width)
 }catch(e){
  console.error(width,page.url(),await page.locator('dialog[open] .error,.toast.on,#siteError').allTextContents())
  throw e
 }finally{await page.close();py.stdin.end()}
}
;(async()=>{
 const browser=process.env.QA_WEBKIT?await require('playwright').webkit.launch():await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined})
 try{await Promise.all([320,375,1366].map(width=>exercise(browser,width)))}
 finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
