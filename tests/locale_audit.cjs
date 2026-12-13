// Exercise public and authenticated screens against an isolated disposable database.
const {chromium}=require('playwright'),path=require('path'),fs=require('fs'),assert=require('node:assert/strict')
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
 const out={}
 try{
 for(const lang of (process.env.AUDIT_LANGS||'zh-CN,zh-TW,en-US,ja-JP,ko-KR,fr-FR,es-ES').split(',')){
 const seen=new Set(),res=out[lang]={}
 for(const route of ['/about','/','/features','/privacy','/results','/templates','/mine','/mine?view=forms','/mine?view=results&q=operator','/create','/admin?view=users','/admin?view=policy','/admin?view=health']){
  role=route.startsWith('/admin')?'admin':/^\/(mine|create)/.test(route)?'survey_owner':'guest'
  await page.goto(root+route+(route.includes('?')?'&':'?')+'lang='+lang)
  await page.waitForSelector('body:not(.loadingView) main:not([aria-busy])',{state:'attached'})
  await page.waitForTimeout(70)
  if(route==='/mine?view=results&q=operator')await page.click('#exportOptions')
  const read=()=>page.evaluate(()=>{
   const collect=new Set()
   const skip='[data-raw],script,style,[translate=no],textarea,code,pre,[contenteditable=true]'
   const w=document.createTreeWalker(document.body,5,{acceptNode:n=>n.nodeType===1&&n.matches(skip)?2:1})
   while(w.nextNode()){
    const n=w.currentNode
    for(const s of n.nodeType===3?[n.data]:['title','aria-label','placeholder','alt'].map(k=>n.getAttribute(k))){
     if(s&&/\p{Letter}/u.test(s))collect.add(s.trim())
    }
   }
   return [...collect]
  })
  let lines=await read()
  assert.equal(await page.locator('html').getAttribute('lang'),lang,route)
  if(route.includes('q=operator')){
   const expected={'zh-CN':'附加信息（选填）','zh-TW':'附加資訊（選填）','en-US':'Optional fields','ja-JP':'追加項目（任意）','ko-KR':'선택 항목','fr-FR':'Champs facultatifs','es-ES':'Campos opcionales'}
   assert.equal(await page.locator('dialog legend').last().innerText(),expected[lang],lang)
   assert.equal(await page.locator('dialog [name=exportField]').count(),5)
  }
  if(route==='/templates'){
   const catalog=await page.evaluate(()=>templates.map((_,i)=>[portalTemplate(i),templateQuestions(i)]))
   assert.equal(catalog.length,40)
   for(const [entry,questions] of catalog){
    assert(questions.length>0&&questions.every(q=>q.title))
    if(['ko-KR','fr-FR','es-ES'].includes(lang))assert.doesNotMatch(entry.slice(0,7).join(' '),/[一-龥]|▁|<unk>/)
   }
   if(lang==='fr-FR'){
    // Switch while a rendered label and an authored string share the same text.
    await page.evaluate(()=>{
     const probe=document.createElement('section')
     probe.id='languageProbe'
     probe.innerHTML='<span></span><span data-raw></span><textarea></textarea>'
     for(const el of probe.children)el.textContent=L('自定义导出','Customize export','出力設定')
     document.body.append(probe)
    })
    for(const [target,expected] of [['es-ES','Personalizar exportación'],['zh-CN','自定义导出'],['fr-FR','Personnaliser l’export']]){
     await page.click('#quickLang:enabled')
     await page.click('#languageMenu [data-choice="'+target+'"]')
     await page.waitForSelector('html[lang="'+target+'"] #quickLang:enabled')
     assert.deepEqual(await page.locator('#languageProbe > *').allTextContents(),[expected,'Personnaliser l’export','Personnaliser l’export'])
    }
   }
  }
  if(route==='/about')for(const el of await page.locator('[data-guide]').all()){
   await el.click();await page.waitForTimeout(60)
   if(await page.locator('[data-feed]').count())for(const button of await page.locator('[data-feed]').all()){
    await button.click();await page.waitForTimeout(40);lines.push(...await read())
   }
   lines.push(...await read())
  }
  for(const line of lines){
   assert.doesNotMatch(line,/▁|<unk>/,route)
   if(['ko-KR','fr-FR','es-ES'].includes(lang))assert.doesNotMatch(line,/^(Start with a blank survey|Customize export|[0-9]+ answered ·|Download chart for Q|[0-9]+ of [0-9]+ matched|Search help|User \/ Sign-in ID|Optional fields|Online responses)/,lang+' '+route)
   if(!lang.startsWith('zh'))assert.doesNotMatch(line,/^(搜索用户名、账号或手机号|用户 \/ 登录账号|最近登录 \/ 注册时间|填写时长（秒）|移动体验与一键导出|自动保存与答卷修改)$/,lang+' '+route)
  }
  res[route]=[...new Set(lines)].filter(t=>!seen.has(t))
  lines.forEach(t=>seen.add(t))
 }
 }
 if(process.env.AUDIT_FILE)fs.writeFileSync(process.env.AUDIT_FILE,JSON.stringify(out,null,2))
 assert.deepEqual(errors,[])
 console.log('PASS',Object.keys(out).length,'locales, 13 screens')
 }finally{py.stdin.end();await browser.close()}
})()
