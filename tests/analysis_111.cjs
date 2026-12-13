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
 let exported
 const wire=(url,data,role='survey_owner')=>new Promise(res=>{
  pending.push(res)
  py.stdin.write(JSON.stringify({url,data,role})+'\n')
 })
 await page.route('**/*',async r=>{
  const req=r.request(),url=req.url().slice(root.length),data=req.postData()
  const x=await wire(url,data)
  const body=Buffer.from(x.body,'base64')
  if(x.status>=400)console.error(x.status,url)
  if(url.endsWith('/export')){
   exported={serials:JSON.parse(data).serials,body}
   x.headers={'Content-Disposition':'attachment; filename="filtered.xlsx"'}
  }
  await r.fulfill({...x,body})
 })
 const first=s=>page.locator(s).first()
 const count=async()=>Number((await page.textContent('#matches')).match(/\d+/)[0])
 const hit=async n=>{
  await page.waitForSelector('[data-tab=records].selected')
  await page.waitForSelector('#returnPlot')
  assert.equal(await count(),n)
  assert.equal(parseInt(await page.textContent('#chartFilter strong')),n)
 }
 try{
  await page.goto(root+'/mine?view=results&q=tourist&tab=stats&source=original')
  await page.waitForSelector('.barrow.anHit')
  assert.equal(await count(),216)
  const bar=first('.barrow.anHit'),n=parseInt(await bar.locator('b').textContent())
  const axis=first('.legendHead .shareAxis')
  assert.equal(await axis.locator('span').innerText(),'占比分布')
  for(const width of [1600,1024,768,375,1280]){
   await page.setViewportSize({width,height:810})
   for(const type of ['.breakdown:not(.many)','.breakdown.many']){
    const chart=first(type),header=chart.locator('.shareAxis')
    const compact=width<=(type.endsWith('.many')?780:650)
    assert.equal(await header.isVisible(),!compact)
    if(!compact){
     const a=await header.boundingBox(),t=await chart.locator('.track').first().boundingBox()
     assert(Math.abs(a.x-t.x)<1 && Math.abs(a.width-t.width)<1)
     assert.equal(await header.locator('small:visible').count(),a.width>=390?4:a.width>=210?2:0)
     for(const tick of await header.locator('small:visible').all()){
      const box=await tick.boundingBox(),pct=parseInt(await tick.innerText())
      const anchor=box.x+box.width*(pct===100?1:0.5)
      assert(box.height<=a.height && Math.abs(anchor-t.x-t.width*pct/100)<1)
     }
    }
   }
   if(process.env.CHART_SHOTS)await first('.qStat').screenshot({path:path.join(process.env.CHART_SHOTS,'chart-'+width+'.png')})
  }
  await bar.press('Enter')
  await hit(n)
  await page.click('#exportOptions')
  assert.equal(await page.locator('[name=exportSource]:checked').inputValue(),'matched')
  await Promise.all([page.waitForEvent('download'),page.click('#confirmDownload')])
  const readRows="import sys,io,zipfile,xml.etree.ElementTree as et; z=zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read())); print(len(et.fromstring(z.read('xl/worksheets/sheet1.xml')).findall('.//{*}row'))-1)"
  const rowCount=require('child_process').execFileSync('python',['-B','-c',readRows],{input:exported.body})
  assert.equal(Number(rowCount),n)
  assert.equal(exported.serials.length,n)
  assert.equal(new Set(exported.serials).size,n)
  exported=null
  await Promise.all([page.waitForEvent('download'),page.click('#download')])
  assert.equal(exported.serials.length,n)
  assert.equal(await page.locator('dialog[open]').count(),0)
  const endpoint='/api/insights/tourist/original/'
  const denied=await wire(endpoint+'export',JSON.stringify({serials:[1]}),'guest')
  assert([401,403].includes(denied.status))
  const invalid=await wire(endpoint+'save',JSON.stringify({name:'bad',settings:{rules:[{field:'2',op:'invalid',value:'1'}]}}))
  assert.equal(invalid.status,400)
  await page.click('[data-tab=stats]')
  const second=first('#stat2 .barrow.anHit')
  const m=parseInt(await second.locator('b').textContent())
  await second.click()
  await hit(m)
  await page.click('#returnPlot')
  assert.equal(await count(),n)
  await page.click('#returnPlot')
  assert.equal(await count(),216)
  const score=first('.factor .scores .anHit')
  await score.click()
  await page.waitForSelector('#returnPlot')
  assert((await count())>0)
  await page.click('#returnPlot')
  await page.click('[data-mode=pie]')
  const ring=first('.ring.anRing')
  await ring.waitFor()
  assert.equal(await page.locator('.withPie .shareAxis').count(),0)
  const {width,height}=await ring.boundingBox()
  await ring.click({position:{x:width*.90,y:height*.5}})
  await page.waitForSelector('#returnPlot')
  assert((await count())>0)
  await page.click('#returnPlot')
  await page.click('[data-tab=cross]')
  const initial=await page.inputValue('#by')
  await page.click('#swapAxes')
  assert.equal(await page.inputValue('#against'),initial)
  await page.selectOption('#crossBasis','column')
  await page.click('#crossChart')
  await page.check('#crossNonzero')
  const brBar=first('#crossTable .brOption:enabled')
  const brCount=Number(await brBar.locator('b').textContent())
  await brBar.click()
  await hit(brCount)
  await page.click('#returnPlot')
  assert(await page.isChecked('#crossNonzero'))
  await page.click('#crossChart')
  const cell=first('#crossTable .anCell:enabled'),cellN=Number(await cell.locator('b').textContent())
  await cell.click()
  await hit(cellN)
  await page.click('#returnPlot')
  assert.equal(await page.inputValue('#crossBasis'),'column')
  assert.equal(await page.inputValue('#against'),initial)
  for(let i=0;i<2;i++){
   await page.click('#addCondition')
   await page.locator('.anRows [data-rule=value]').nth(i).selectOption({index:1})
  }
  const all=await count()
  await page.selectOption('.anRowActions select','any')
  const any=await count()
  assert(all<any&&any<=216)
  await page.click('#saveFilter')
  await page.fill('#presetForm [name=name]','two conditions')
  await page.click('#presetForm button')
  await page.waitForSelector('#presetForm',{state:'hidden'})
  await page.reload()
  await page.selectOption('#presets','two conditions')
  assert.equal(await count(),any)
  await page.setViewportSize({width:320,height:740})
  await page.click('[data-tab=cross]')
  await page.waitForSelector('.anCell')
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  const checks=await page.evaluate(()=>{
   const qs=[{id:'1',kind:'multi',options:['A','B']},{id:'2',kind:'picture',options:['X','Y']},{id:'3',kind:'rank',options:['red','blue']},{id:'4',kind:'slider'},{id:'5',kind:'file'},{id:'6',kind:'signature'}]
   const rows=[{1:['A','A','B'],2:'X',3:['red','blue'],4:'0'},{1:['A'],2:'Y',3:['blue','red'],4:'100'},{1:[],2:'Y'}]
   const [a,b,rank,,slider]=analysis111.dimensions(qs)
   const c=analysis111.compute(a,b,rows)
   const seq=Array.from({length:101},(_,n)=>({4:String(n),2:'X'}))
   const s=analysis111.compute(slider,b,seq)
   return [c.counts,c.total,s.rowCounts.reduce((n,x)=>n+x,0),rank.get(rows[0]),
    questionStats(qs[2],rows,'bar',false).includes('anRanks'),
    questionStats(qs[3],rows,'bar',false).includes('50'),
    analysis111.attachment('id',qs[4],'附件：test.pdf',42,true).includes('/attachment/id/42/5'),
    !analysis111.attachment('id',qs[5],'已签名',42,false).includes('href=')]
  })
  assert.deepEqual(checks,[[[1,1],[1,0]],2,101,'red',true,true,true,true])
  await page.goto(root+'/mine?view=results&q=operator&tab=stats&source=original')
  await page.waitForSelector('#stat3 .barrow.anHit:visible')
  for(const id of [3,4]){
   const control=first('#stat'+id+' .barrow.anHit:visible')
   const matches=parseInt(await control.locator('b').textContent())
   await control.click()
   await hit(matches)
   await page.click('#returnPlot')
  }
  assert.deepEqual(errors,[])
  console.log('PASS analysis 1.11: chart, matrix, pie, cross-tab, export, filters, presets, mobile, new kinds')
 }finally{py.stdin.end();await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
