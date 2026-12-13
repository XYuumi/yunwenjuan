// Isolated front-end fixtures only. Wire requests use tests/view.py's temporary database.
const {chromium}=require('playwright'),path=require('path'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined})
 const py=require('child_process').spawn('python',['-X','utf8','-B',path.join(__dirname,'view.py')],{stdio:['pipe','pipe','inherit']})
 const pending=[],errors=[],root='http://local.invalid'
 require('readline').createInterface({input:py.stdout}).on('line',line=>pending.shift()(JSON.parse(line)))
 const page=await browser.newPage({locale:'zh-CN',reducedMotion:'reduce',viewport:{width:1280,height:810}})
 page.setDefaultTimeout(3400)
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
 await page.route('**/*',async r=>{
  const req=r.request(),url=req.url().slice(root.length),data=req.postData()
  const x=await new Promise(res=>{pending.push(res);py.stdin.write(JSON.stringify({url,data,role:'survey_owner'})+'\n')})
  await r.fulfill({...x,body:Buffer.from(x.body,'base64')})
 })
 const fixture={revision:2,modified:'2026-12-13 20:20:20',started:'2026-12-13 20:19:00',ip:'2001:db8:aaaa:bbbb:cccc:dddd:eeee:ffff',duration:80}
 const mount=async(owner=true,history=false)=>page.evaluate(({owner,history,fixture})=>{
  window.testState?.cleanup?.()
  const state=window.testState={notes:new Map(),reverse:false,selected:null,full:false}
  const data={meta:history?[2,2,2]:null,headers:['No.'],rows:[[1],[2]],extra:['',''],
   details:[['192.0.2.8','2026-12-11 12:00:00','2026-12-11 12:01:00',60],[]],
   answers:[{'1':'B'},{'1':'A'}],schema:{steps:[{questions:[{kind:'one',title:'Choice',id:'1',options:['A','B']}]}]},
   mutations:[fixture,null]}
  data.rows[0][30]='A1';data.rows[1][30]='A2'
  session.forms.tourist.owner=owner
  records('tourist',data,[0,1],{signals:[[],[]],endpoint:'',state})
 },{owner,history,fixture})
 try{
  await page.goto(root+'/mine?view=records&q=tourist')
  await page.waitForSelector('[data-source=online][aria-pressed=true]')
  assert.deepEqual(await page.locator('.reportTools [data-source]').evaluateAll(bs=>bs.map(b=>b.dataset.source)),['online','original'])
  await page.click('[data-source=original]')
  await page.waitForSelector('#insList [data-record]')
  assert.equal(new URL(page.url()).searchParams.get('view'),'records')
  await page.reload()
  await page.waitForSelector('[data-source=original][aria-pressed=true]')
  await page.click('[data-source=online]')
  await page.waitForSelector('[data-source=online][aria-pressed=true]')
  const url=root+'/mine?view=results&q=tourist&tab=stats&source=original'
  await page.goto(url)
  await page.waitForSelector('#stat1')
  await mount()
  await page.waitForSelector('#insPane .anRevision')
  assert.equal(await page.locator('#insList .anRevisionBadge').count(),1)
  const text=await page.textContent('#insPane .anRevision')
  for(const part of ['已修改','v2','80 秒',fixture.ip,fixture.started,fixture.modified])assert(text.includes(part),part)
  assert((await page.textContent('#insPane .detailMeta')).includes('192.0.2.8'))
  await page.click('#sort')
  assert.equal(await page.locator('#insList [data-record="0"] .anRevisionBadge').count(),1)
  await page.click('#full')
  assert.equal(await page.locator('.insDesktopRows .anRevisionBadge').count(),1)
  await page.click('#insList [data-record="1"] button')
  await page.waitForSelector('#insPane .anRevision',{state:'hidden'})
  for(const [owner,history] of [[false,false],[true,true]]){
   await mount(owner,history)
   await page.waitForSelector('#insPane .detailMeta')
   assert.equal(await page.locator('.anRevisionBadge').count(),0)
   const html=await page.innerHTML('#reportBody')
   assert(!html.includes(fixture.ip)&&!html.includes(fixture.modified))
   if(!owner)assert(!html.includes('192.0.2.8'))
  }
  await page.setViewportSize({width:320,height:740})
  for(const [lang,label] of Object.entries({'en-US':'Latest edit','ja-JP':'最終編集','fr-FR':'Dernière modification','es-ES':'Última modificación','ko-KR':'최근 수정','zh-TW':'最近一次修改'})){
   await page.goto(url+'&lang='+lang)
   await page.waitForSelector('#stat1')
   await mount()
   await page.click('#insList [data-record="0"]')
   await page.waitForSelector('dialog .anRevision')
   await page.waitForFunction(expected=>document.querySelector('dialog .anRevisionHead h4')?.textContent===expected,label)
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.querySelector('dialog .anRevision').scrollWidth<=document.querySelector('dialog .anRevision').clientWidth))
  }
  assert.deepEqual(errors,[])
  console.log('PASS revisions 1.11.1: list, full desktop, original details, privacy, mobile, 7 languages')
 }finally{py.stdin.end();await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
