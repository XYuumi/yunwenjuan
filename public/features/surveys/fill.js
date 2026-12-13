// Guard only the public questionnaire. Editable answers retain native selection,
// clipboard actions, keyboard navigation and assistive technology support.
function applySurveyCopyPolicy(protectedForm){
 const body=document.body,notice=$('#surveyGuardNote')
 body.classList.toggle('guardSurvey',protectedForm)
 if(!protectedForm){
  body.removeAttribute('data-guard-message')
  notice?.remove()
  return
 }
 const text=L('发布者已限制复制和打印问卷内容。您仍可复制或粘贴自己的回答。',
  'The owner has restricted copying and printing this survey. You can still copy and paste your own answers.',
  '作成者が設問のコピーと印刷を制限しています。ご自身の回答はコピー・貼り付けできます。')
 body.dataset.guardMessage=text
 const note=notice||document.createElement('p')
 if(!notice){
  note.id='surveyGuardNote'
  note.setAttribute('data-raw','')
  note.setAttribute('role','note')
  $('#time').after(note)
 }
 if(note.textContent!==text)note.textContent=text
}
;(()=>{
 const panel=()=>document.body.classList.contains('guardSurvey')&&$('#survey')?.closest('.panel.form')
 function restricted(event){
  const form=panel()
  if(!form)return
  const target=event.target
  if(target.closest?.('input:not([type=radio]):not([type=checkbox]),textarea,[contenteditable=true]'))return
  const picker=$('#numberSearch')?.closest('dialog[open]')
  if(form.contains(target)||picker?.contains(target))return event.preventDefault()
  // A document-wide selection can start outside the protected panel.
  if(event.type==='copy'||event.type==='cut'){
   const selection=window.getSelection()
   for(let i=0;i<(selection?.rangeCount||0);i++){
    const range=selection.getRangeAt(i)
    if(!range.collapsed&&(range.intersectsNode(form)||(picker&&range.intersectsNode(picker))))return event.preventDefault()
   }
  }
 }
 for(const type of ['selectstart','copy','cut','dragstart','contextmenu'])document.addEventListener(type,restricted,true)
 let oldTitle
 window.addEventListener('beforeprint',()=>{
  if(panel()&&oldTitle===undefined){oldTitle=document.title;document.title=site.name}
 })
 window.addEventListener('afterprint',()=>{
  if(oldTitle!==undefined){if(document.title===site.name)document.title=oldTitle;oldTitle=undefined}
 })
})()
function pickNumber(button,q,changed){
 const input=button.previousElementSibling
 const lo=q.minimum,hi=q.maximum,unit=q.unit
 const step=unit==='元'?(q.id==='8'?100:10):1
 const label=button.dataset.season
 popup(esc(label||'选择数值'),`<p data-raw>${esc(q.title)}</p><input type="number" inputmode="numeric" id="numberSearch" min="${lo}" max="${hi}" placeholder="搜索确切数值（${unit}）"><p class="hint">可选 ${lo} 至 ${hi} ${unit}，输入数字可定位任意整数。</p><div id="numberList" class="numberList"></div>`)
 function show(){
  const term=$('#numberSearch').value
  let n=term===''?(input.value===''?lo:+input.value):Number(term)
  if(!Number.isInteger(n)||n<lo||n>hi){$('#numberList').innerHTML='<p>超出可选范围</p>';return}
  const start=term!==''?n:Math.max(lo,n-4*step)
  const nums=Array.from({length:Math.min(120,1+Math.floor((hi-start)/step))},(_,i)=>start+i*step)
  $('#numberList').innerHTML=nums.map(v=>`<button type="button" class="${String(v)===input.value?'soft':''}" data-n="${v}">${v} ${unit}</button>`).join('')
  $('#numberList').scrollTop=0
  $$('#numberList button').forEach(b=>b.onclick=()=>{
   input.value=b.dataset.n
   button.querySelector('span').textContent=input.value+' '+unit
   button.closest('.question').querySelector('.error').textContent=''
   modal.close();changed()
  })
 }
 $('#numberSearch').oninput=show
 $('#numberSearch').onkeydown=e=>{if(e.key==='Enter'&&e.target.value){e.preventDefault();$('#numberList button')?.click()}}
 show()
}
function booleanText(i,lang=document.documentElement.lang){
 return ({'en-US':['Yes','No'],'ja-JP':['はい','いいえ'],'ko-KR':['예','아니요'],'es-ES':['Sí','No'],'fr-FR':['Oui','Non']}[lang]||['是','否'])[i]
}
function questionMarkup(q,peak=true){
 function options(q,opts,key=q.id,multiple=false){
  return `<div data-raw class="options ${opts.length===12?'months':''}">${opts.map((opt,i)=>`<label><input type="${multiple?'checkbox':'radio'}" name="q${key}" value="${esc(opt)}">${q.kind==='yesno'?booleanText(q.optionIndex?.[i]??i):esc(opt)}</label>`).join('')}</div>`
 }
 function question(q){
  let body='',id=q.id
  if(['multi','one','yesno'].includes(q.kind))body=options(q,q.offseason&&!peak?q.offseason:q.options,id,q.kind==='multi')
  if(q.kind==='long')body=`<textarea ${q.placeholder?'data-raw':''} name="q${id}" maxlength="2000" placeholder="${esc(q.placeholder||'请输入回答')}"></textarea>`
  if(q.kind==='dropdown')body=`<select name="q${id}">${optionsHTML([['','请选择']])+editorRawOptions(q.options.map(v=>[v,v]))}</select>`
  if(q.kind==='date')body=`<input type="date" name="q${id}" aria-labelledby="f111title${id}">`
  if(q.kind==='email')body=`<input type="email" name="q${id}" maxlength="254" placeholder="请输入邮箱">`
  if(q.kind==='rating'||q.kind==='nps')body=`<div data-raw class="scale ${q.kind}">${choices(q).map(v=>`<label><input type="radio" name="q${id}" value="${v}">${q.kind==='rating'?icon('Star',22):''} ${v}</label>`).join('')}</div><div class="spread"><small data-raw>${q.kind==='rating'?'很不满意':'完全不推荐'}</small><small data-raw>${q.kind==='rating'?'非常满意':'非常推荐'}</small></div>`
  if(q.kind==='text')body=`<input type="text" maxlength="500" name="q${id}" placeholder="请输入回答">`
  if(q.kind==='cash')body=options(q,q.options,'10a')+'<h4 data-raw>近三年是否在淡季整月停业过？</h4>'+options(q,['是','否'],'10b')
  if(q.kind==='number'||q.kind==='pair'){
   body='<div class="numbers">'+(q.kind==='number'?['']:['旺季','淡季']).map((s,i)=>`<label><span data-raw>${s}</span><input type="number" inputmode="decimal" placeholder="${q.unit?'请输入整数':'请输入数值'}" min="${q.minimum}" max="${q.maximum}" step="${q.unit?1:'any'}" name="q${id}n${i}">${q.unit||''}</label>`).join('')+'</div>'
  }
  if(q.unit&&(q.kind==='pair'||q.kind==='number')){
   const seasons=q.kind==='pair'?['旺季','淡季']:['']
   body=`<div class="numericChoices">${seasons.map((season,i)=>`<div><input type="hidden" name="q${id}n${i}"><button type="button" data-number="${id}" data-season="${season}"><b data-raw>${season}</b><span>请选择（${q.unit}）</span>${icon('ChevronDown',16)}</button></div>`).join('')}</div>`
  }
  if(q.kind==='matrix')body=`<p class="hint" data-raw>1 非常不同意　2 不同意　3 一般　4 同意　5 非常同意</p>${q.factors.map((f,i)=>`<div class="matrix" data-raw>${esc(f)}${options(q,[1,2,3,4,5],id+'m'+i)}</div>`).join('')}`
  if(fill111.kinds[q.kind])body=fill111.markup(q)
  return `<section class="question" id="q${id}" ><h3 id="f111title${id}"><em>${q.displayNumber??id}.</em> <span data-raw>${esc(q.title)}</span><small>${q.required===false?'选填':q.unit?'数值单选':q.kind==='cash'?'单选':types[q.kind]||fill111.kinds[q.kind]}</small></h3>${body}<div class="error"></div></section>`
 }

 return question(q)
}
function message(symbol,title,content,button='返回问卷首页',action=()=>location.href='/'){
 if(document.body.classList.contains('guardSurvey'))applySurveyCopyPolicy(false)
 main.innerHTML=`<section class="panel centered narrow"><div class="bigIcon">${icon(symbol,38)}</div><h2>${title}</h2><p>${content}</p><button class="primary" id="go">${button}</button></section>`
 $('#go').onclick=action
}
function timeout(end){
 clearInterval(timer)
 modal.close()
 message('CalendarX2','问卷已过期',`<span data-raw>${titles[page]}</span> 已截止，当前无法访问或提交。${end?'<br>截止时间　'+fmt(end)+'（北京时间）':''}`)
}
async function form({editNow=false}={}){
 const account=session.user||''
 const baseKey='survey.resume.'+page
 const key=account?baseKey+'.'+await fill111.version([page,account]):baseKey

 const msg=draft111.msg,life=new AbortController()
 let display={},contentLang='',chosen=''
 let saved=null,storage=true,info,pending=null,started=false,opened=false,busy=false
 let stored=null,stale=false,dirty=false,mode='repeat',previous=null,resume=false,live=false
 function markConflict(){
  if(stale||life.signal.aborted)return
  stale=true;resume=false
  const row=$('#dsResumeRow')
  if(row){
   row.innerHTML=`<div class="f111conflict" role="alert">${msg('conflict')}<button type="button" class="link" id="draftRefresh">${msg('refresh')}</button></div>`
   $('#draftRefresh').onclick=()=>location.reload()
  }
  if($('#next'))$('#next').disabled=true
 }
 function ownsDraft(){
  if(!storage||stale)return false
  if(stored===localStorage.getItem(key))return true
  markConflict()
  return false
 }
 function draftStatus(){
  const has=!!stored&&resume
  const erase=$('#dsErase')
  if(!erase)return
  erase.disabled=!has
  const state=has?'saved':resume?'ready':'off'
  const row=$('#dsResumeRow')
  if(row.dataset.state===state)return
  row.dataset.state=state
  row.querySelectorAll('[data-autosave]').forEach(el=>el.setAttribute('aria-hidden',String(el.dataset.autosave!==state)))
 }
 function discard(){
  saved=null
  try{if(ownsDraft()&&stored!==null){localStorage.removeItem(key);stored=null}}catch{storage=false}
  draftStatus()
 }
 async function send(action,body){
  const controller=new AbortController(),tid=setTimeout(()=>controller.abort(),12000)
  try{return await api(action+'/'+page,body,controller.signal)}
  finally{clearTimeout(tid)}
 }
 function closeForm(){
  live=false;life.abort();clearInterval(timer);modal.close()
 }
 function finish(){
  closeForm();discard();pending=null
  const closing=display.closing||info?.distribution?.closing
  const summary=closing?`<span data-raw>${esc(closing)}</span>`:'感谢您的参与，您的答卷已保存。'
  const extra=mode==='once'?msg('onceDone'):mode==='edit'?msg(previous?'editHint':'editLater'):''
  message('CircleCheck','提交成功',summary+(extra?'<br>'+extra:'')+(browserNote?'<span class="f111successNote">'+browserNote+'</span>':''))
  experience119.done()
  if(mode!=='once'){
   $('#go').insertAdjacentHTML('beforebegin',`<div class="f111again"><button id="respondAgain" class="primary">${msg(mode==='edit'?'edit':'repeat')}</button></div>`)
   $('#go').className='link'
   $('#respondAgain').onclick=async e=>{
    e.currentTarget.disabled=true
    try{
     const fresh=await api(sessionPath)
     if((fresh.user||'')!==account)return location.reload()
     await form({editNow:mode==='edit'})
    }catch(e){unavailable(e.message)}
   }
  }
 }
 function unavailable(reason){
  closeForm()
  if(reason.includes('不能重复提交')||reason.includes('您已填写过')){
   try{
    const record=JSON.parse(localStorage.getItem(key))
    if(record?.mode==='once')localStorage.removeItem(key)
   }catch{}
   return message('CircleCheck',msg('submitted'),msg('once'))
  }
  const title=reason.includes('过期')?'问卷已过期':reason.includes('尚未')?'问卷尚未开放':reason.includes('上限')?'问卷已满额':reason.includes('暂停')?'暂停收集':'问卷不可用'
  message('CircleAlert',title,esc(reason),'刷新状态',()=>location.reload())
 }
 try{
  info=await api('form/'+page)
  if(!info)return
 }catch(e){
  if(e.status===410)return e.message.includes('过期')?timeout(deadline(page)):unavailable(e.message)
  if([401,403,423].includes(e.status))return unavailable(e.message)
  throw e
 }
 const card=info.distribution||{title:info.form.title,summary:'邀请您填写这份问卷，感谢您的参与。'}
 mode=card.responseMode||'repeat'
 previous=mode==='edit'?info.previous:null
 const revision=previous?.revision||0
 const scope=info.resumeScope||''
 const browser=card.responseIdentity==='browser'&&mode!=='repeat'
 const browserNote=browser?msg('browser')+(mode==='edit'?' '+msg('shared'):''):''
 // Authorization precedes all reads. Drafts never contain binary answers.
 try{
  stored=localStorage.getItem(key)
  saved=JSON.parse(stored)
  if(saved&&(saved.scoped!==true||(saved.resumeScope||'')!==scope||!Number.isFinite(saved.expires)||saved.expires<=Date.now()))discard()
  resume=card.allowResume!==false&&localStorage.getItem(key+'.off')!=='1'
 }catch{discard();storage=resume=false}
 if(!resume)discard()
 function syncPolicy(state){
  const previous=!!card.hideShare
  if(typeof state.noCopy==='boolean')card.noCopy=state.noCopy
  if(typeof state.hideShare==='boolean')card.hideShare=state.hideShare
  applySurveyCopyPolicy(!!card.noCopy)
  if(card.hideShare){
   card.refreshShare=null
   $('#share')?.remove()
   $('#dsWechat')?.remove()
   if(modal.querySelector('#dsCode')){
    modal.close()
    modal.replaceChildren()
   }
   return
  }
  if(!$('#share')){
   $('.form .back').insertAdjacentHTML('afterend',`<button class="link" id="share">${icon('Link2')}分享问卷</button>`)
   if(matchMedia('(max-width:760px)').matches)$('#dsFeedback').before($('#share'))
   $('#share').onclick=()=>{
    if(!card.hideShare)respondentShare({...card,title:card.shareTitle||card.title},channel,chosen||contentLang)
   }
  }
  if(inWeChat&&!$('#dsWechat'))$('#time').insertAdjacentHTML('afterend','<p class="hint" id="dsWechat">可使用微信右上角菜单分享问卷。</p>')
  if(previous)configureWeChat(card,channel)
 }
 document.title=card.title+' · '+site.name
 const {intro}=info.form
 let steps=fill111.stepsOf(info.form.steps)
 const questions=steps.flatMap(s=>s.questions)
 const paginated=steps.length!==info.form.steps.length
 const restrictedIds=new Set(questions.filter(fill111.sensitive).map(q=>q.id))
 const {source,versions}=info.translations
 const asked=params.get('lang')
 if(asked==='original'){chosen='original';applyFormLocale('zh-CN')}
 const languageBar=()=>Object.keys(versions).length?`<label class="answerLanguage">问卷语言<select id="answerLanguage"><option value="">跟随界面</option><option value="original">原文</option>${editorRawOptions(Object.keys(versions).map(k=>[k,interfaceLanguages[k]]))}</select></label>`:''
 function useText(){
  const target=chosen||document.documentElement.lang
  contentLang=versions[target]?target:chosen==='original'||preset(page)?'zh-CN':document.documentElement.lang
  display={...source,...versions[target]}
  card.shareLanguage=chosen||contentLang
  card.shareTitle=card.title===info.form.title||card.title===source.title?display.title:card.title
  card.refreshShare?.()
  if($('#answerLanguage'))$('#answerLanguage').value=chosen
  const set=(selector,text)=>{const node=$(selector);if(node&&text!==undefined)node.textContent=text}
  document.title=(display.title||card.title)+' · '+site.name
  set('.form h1',display.title)
  let introText=display.intro
  if(mode!=='repeat'&&!browser&&page==='tourist'&&introText){
   for(const phrase of ['问卷无需登录，','問卷無需登錄，','問卷無需登入，','ログインは不要です。','No sign-in is required. ','로그인 없이 참여하실 수 있으며, ','No hace falta iniciar sesión. ','Aucune connexion n’est nécessaire. ']){
    introText=introText.replace(phrase,'')
   }
  }
  set('#surveyIntro',introText)
  set('#surveyHint',display.hint)
  if(!paginated)$$('.form .steps span').forEach((n,i)=>n.textContent=(i+1)+'. '+(display['step.'+steps[i].source]||steps[i].name))
  for(const q of steps[step].questions){
   const box=$('#q'+q.id)
   const labels=logic119.translated(q,display)
   localizeQuestion(box,q,labels,contentLang,peak())
   if(box)fill111.localize(box,q,labels)
   if(box&&info.fullOptions?.[q.id]?.length){
    const full=info.fullOptions[q.id]
    for(const input of box.querySelectorAll('input[type=radio],input[type=checkbox],option')){
     if(full.includes(input.value)&&!input.checked&&!input.selected){
      input.disabled=true;input.dataset.quotaFull='1'
     }
    }
    const note=box.querySelector('.quotaFull119')||document.createElement('small')
    note.className='quotaFull119';note.dataset.raw=''
    note.textContent=logic119.t('full')+' · '+full.map(v=>{
     const i=q.options.indexOf(v),label=labels[q.id+'.options.'+i]||v
     return q.kind==='yesno'&&label===v?booleanText(q.optionIndex?.[i]??i,contentLang):label
    }).join(' / ')
    if(!note.isConnected)box.querySelector('.error').before(note)
   }
  }
 }
 window.addEventListener('followinterface',event=>{
  chosen=''
  if(!$('#survey'))return
  useText();remember()
  if(event.detail?.urlChanged&&!card.hideShare)configureWeChat(card,channel)
 },{signal:life.signal})
 window.addEventListener('languagechange',()=>{if($('#survey')){useText();applySurveyCopyPolicy(!!card.noCopy)}},{signal:life.signal})
 let step=0,answers={},end=info.deadline,count=0
 offset=Date.parse(info.now)-Date.now()
 let token=Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('')
 let channel=params.get('ch')||''
 if(!/^[a-f0-9]{12}$/.test(channel))channel=''

 // Compare the complete schema, including option order and skip rules, before restoring.
 const version=await fill111.version(info.form)
 const safeAnswers=data=>Object.fromEntries(questions.filter(q=>!restrictedIds.has(q.id)&&Object.hasOwn(data,q.id)).map(q=>[q.id,data[q.id]]))
 const meaningful=v=>Array.isArray(v)?v.some(meaningful):typeof v==='string'?!!v.trim():typeof v==='number'&&Number.isFinite(v)
 const hasAnswers=data=>Object.values(data).some(meaningful)
 let resumeSensitive=false,restored=false
 if(saved&&(saved.version!==version||(saved.mode||'repeat')!==mode)){
  discard();toast('问卷已更新，旧版本的本机暂存已清除。')
 }
 if(saved&&(saved.revision||0)!==revision){
  discard();toast(draft111.label('changed'))
 }
 if(saved&&(!Number.isInteger(saved.step)||!steps[saved.step]||!saved.answers||typeof saved.answers!=='object'||!hasAnswers(safeAnswers(saved.answers))||!/^[a-f0-9]{32}$/.test(saved.token)))discard()
 if(saved?.pending){
  try{if((await send('receipt',{token:saved.token})).received)return finish()}catch{}
 }
 if(saved||previous){
  const choice=editNow&&previous&&!saved?'edit':await draft111.choose({
   draft:saved,previous,title:versions[chosen||asked||document.documentElement.lang]?.title||source.title||card.title,
   sensitive:!!(saved?.reenter?.length||previous?.reenter?.length),browser,editable:mode==='edit'
  })
  try{
   const sessionNow=await api(sessionPath)
   if((sessionNow.user||'')!==account||saved&&saved.expires<=Date.now()||storage&&!ownsDraft())return location.reload()
   const check=await api('form/'+page)
   if(!check)return
   if((check.resumeScope||'')!==scope){
    discard()
    return message('LockKeyhole',msg('cookies'),'',msg('refresh'),()=>location.reload())
   }
   if((check.previous?.revision||0)!==revision||version!==await fill111.version(check.form)||(check.distribution?.responseMode||'repeat')!==mode||check.distribution?.allowResume===false&&saved)return location.reload()
   info.started=check.started;info.signature=check.signature;end=check.deadline
   if(check.distribution)Object.assign(card,check.distribution)
   info.fullOptions=check.fullOptions
   if(mode==='edit')previous=check.previous
  }catch(e){return unavailable(e.message)}
  if(choice==='resume'){
   restored=dirty=true;step=saved.step;answers=safeAnswers(saved.answers);token=saved.token
   if(Array.isArray(saved.reenter)){
    const first=steps.findIndex(s=>s.questions.some(q=>restrictedIds.has(q.id)&&saved.reenter.includes(q.id)))
    if(first>=0){resumeSensitive=true;step=Math.min(step,first)}
   }
   info.started=saved.started;info.signature=saved.signature
   if(!asked&&!chosen&&(saved.language==='original'||Object.hasOwn(versions,saved.language))){chosen=saved.language;applyFormLocale(chosen==='original'?'zh-CN':chosen)}
   channel=/^[a-f0-9]{12}$/.test(saved.channel)?saved.channel:''
  }else{
   if(choice==='edit')answers=safeAnswers(previous.answers)
   if(saved)discard()
  }
 }
 // Keep questions in canonical order for skip evaluation. Only the rendered pages move.
 if(!preset(page))steps=logic119.arrange(steps,info.form.shuffleQuestions,previous?.orderSeed??token)
 let savedAt=stored?saved?.savedAt||Date.now():0
 function remember(change=false){
  if(!live||!resume||!storage||!dirty||stale)return
  try{
   if(!ownsDraft())return
   const data=safeAnswers(answers)
   if(!hasAnswers(data)){discard();return}
   if(change||!savedAt)savedAt=Date.now()
   if(Date.now()>=savedAt+86400000){discard();return}
   const reenter=Array.from(restrictedIds).filter(id=>populated(answers[id]))
   const record=JSON.stringify({scoped:true,resumeScope:scope,mode,revision,version,step,language:chosen,answers:data,reenter,token,channel,started:info.started,
    signature:info.signature,savedAt,expires:savedAt+86400000,pending:!!pending,scroll:window.scrollY})
   if(record!==stored){localStorage.setItem(key,record);stored=record}
   draftStatus()
  }catch{
   discard();storage=resume=false
   const box=$('#dsResume')
   if(box){box.disabled=true;box.checked=false}
   draftStatus()
   toast('浏览器无法保存，当前页面仍可填写，请勿关闭。')
  }
 }
 window.addEventListener('storage',e=>{
  if((e.key===key||e.key===null)&&storage&&live){
   try{if(localStorage.getItem(key)!==stored)markConflict()}catch{}
  }
 },{signal:life.signal})
  function visit(event){
  if(previous||document.hidden||document.prerendering)return
  if(event==='start'?started:opened)return
  if(event==='start')started=true
  else opened=true
  api('delivery/'+page,{token,channel,event}).catch(()=>{if(event==='start')started=false;else opened=false})
 }
 function lock(state){
  busy=state
  $('#survey').setAttribute('aria-busy',String(state))
  $$('#survey input,#survey textarea,#survey select,#survey button').forEach(el=>el.disabled=state||!!el.dataset.quotaFull)
 }
 function uncertain(){
  $('#next').disabled=false;$('#next').textContent='核对收卷状态并重试'
  $('#dsSendStatus').textContent='网络异常，暂时无法确认是否已收卷。请保留页面，重试时将先核对状态，不会重复收卷。'
  busy=false
 }
 async function submit(challenge={}){
  if(busy||stale||!$('#survey'))return
  lock(true)
  const status=$('#dsSendStatus')
  status.textContent='正在提交，请勿关闭页面…'
  if(pending){
   try{if((await send('receipt',pending)).received)return finish()}
   catch(e){if(e.status===409)return unavailable(e.message);return uncertain()}
  }else{
   pending={token,channel,revision,answers:JSON.parse(JSON.stringify(answers)),started:info.started,signature:info.signature}
   if(new Blob([JSON.stringify(pending)]).size>8*1024*1024){pending=null;lock(false);status.textContent='附件和签名共计过大，请缩小文件后再提交。';return}
   remember()
  }
  try{
   await send('submit',{...pending,...challenge})
   finish()
  }catch(e){
   if(!e.status||e.status>=500){
    try{if((await send('receipt',pending)).received)return finish()}catch{}
    return uncertain()
   }
   if(e.status===401||e.status===403){
    pending=null;remember()
    return unavailable(e.message)
   }
   if(e.status===409&&mode==='edit')discard()
   if(e.status===410||e.status===423||e.status===409){
    try{if((await send('receipt',pending)).received)return finish()}catch(err){
     if(err.status===409)return unavailable(err.message)
     return uncertain()
    }
    return unavailable(e.message+' 本次答卷未收录。')
   }
   pending=null;lock(false);remember()
   status.textContent=''
   if(e.status===428)return challengeAnswer(data=>submit(data))
   if(e.status===422){
    const [,id,option]=/^Q([0-9]+) · .*[(]([0-9]+)[)]$/.exec(e.message)||[]
    const target=steps.findIndex(s=>s.questions.some(q=>q.id===id))
    if(target>=0){
     const blocked=questions.find(q=>q.id===id).options[Number(option)-1]
     const full=info.fullOptions[id]||[]
     if(!full.includes(blocked))info.fullOptions[id]=[...full,blocked]
     step=target;clearFullOptions();render();remember()
     const box=$('#q'+id)
     box.querySelector('.error').textContent=logic119.t('full')
     box.scrollIntoView({block:'center'})
     return
    }
   }
   status.textContent=e.message
  }
 }
 const peak=()=>['5月','6月','7月','8月','9月','10月'].includes(answers[1])
 function active(q){
  if(page==='operator'&&q.id==='12')return answers[11]==='是'
  if(!preset(page))return design115.visible(questions,(id,value)=>includesValue(answers[id],value)).has(q.id)
  if(q.when)return includesValue(answers[q.when.id],q.when.value)
  return true
 }
 function pages(){
  return steps.map((s,i)=>s.questions.some(active)?i:-1).filter(i=>i>=0)
 }
 // The server exempts options already held by an editable response. A draft
 // or an in-flight submission can still lose a place to another respondent.
 function clearFullOptions(){
  let changed=false
  for(const [id,full] of Object.entries(info.fullOptions||{})){
   const value=answers[id]
   if(Array.isArray(value)){
    const kept=value.filter(v=>!full.includes(v))
    if(kept.length===value.length)continue
    answers[id]=kept
   }else if(full.includes(value))delete answers[id]
   else continue
   const target=steps.findIndex(s=>s.questions.some(q=>q.id===id))
   if(target>=0)step=Math.min(step,target)
   changed=true
  }
  return changed
 }
 function render(){
  const stage=steps[step],last=step===pages().at(-1)
  main.innerHTML=`<div class="narrow ${page} theme-${info.form.theme||'blue'}"><div class="panel form">
  <div class="spread"><a class="back" href="/">${icon('ChevronLeft',16)} 问卷首页</a></div>
    ${experience119.survey(info.distribution)}${window.showBrand111?.(info.distribution)||''}${languageBar()}<h1 data-raw>${titles[page]}</h1>${step===0?`<p id="surveyIntro" data-raw>${esc(intro.replace('问卷匿名填写，不收集姓名与联系方式，','问卷无需登录，').replace('匿名处理，',''))}</p>
  <p class="hint" id="surveyHint" data-raw>${page==='operator'?'每家住宿设施填写一份。旺季为 5—10 月，淡季为 11 月至次年 4 月。':page==='tourist'?'请年满 18 周岁、2023 年 11 月以来到访过迪庆州的游客填写。':''}</p>`:''}
  ${step===0||last?'<p class="privacy">提交后将记录 IP 地址、开始时间、提交时间和填写时长，用于回收核验。发布者和平台管理员可查看这些信息。发布者可向团队成员或统计链接访问者单独授权查看 IP。</p>':''}
  <p class="hint" id="time"></p>
  ${mode==='repeat'?'':`<div class="f111edit">${icon('FileText',18)}<div>${browserNote}${msg(previous?'editHint':mode==='once'?'onceDone':'editLater')}${previous?.reenter?.length?msg('sign'):''}</div></div>`}
  ${card.allowResume===false?'':`<div id="dsResumeRow"><label class="ds-check"><input type="checkbox" id="dsResume" ${resume?'checked':''} ${storage?'':'disabled'}>${storage?msg('local'):'此浏览器无法暂存进度，请勿关闭页面'}</label>
  <div class="draftLine119"><div role="status" class="draftIndicator119">
   <span data-autosave="ready">等待填写</span><span data-autosave="saved" id="f111saved">已自动暂存</span><span data-autosave="off">未开启暂存</span>
  </div><button type="button" class="link" id="dsErase" disabled>${icon('Trash2',14)}<span>清除暂存</span></button></div>
  ${restrictedIds.size?'<p class="hint">仅在自己的设备开启。签名和附件不在本机暂存，恢复后需重新提供。</p>':''}</div>`}
  ${paginated?'<div class="f111pages"><span>本页进度</span><b></b><progress></progress></div>':`<div class="steps">${steps.map((s,i)=>`<span data-raw class="${i<=step?'filled':''}">${i+1}. ${esc(s.name)}</span>`).join('')}</div>`}
  <form id="survey" autocomplete="off" novalidate>${stage.questions.map(q=>questionMarkup(q,peak())).join('')}
  <div class="spread"><button type="button" id="prev">${icon('ArrowLeft')}${step?'上一页':'返回首页'}</button><button class="primary" id="next">${last?'提交问卷':'下一页'}${icon(last?'Send':'ArrowRight')}</button></div><p id="dsSendStatus" role="status"></p></form>
  <button class="link" id="dsFeedback">反馈或举报此问卷</button></div></div>`
  design115.decorate(main.querySelector('.panel.form'),info.form.design,step===0)
  $('#survey').insertAdjacentHTML('afterbegin','<div class="completion"><span></span><progress></progress></div>')
  syncPolicy(card)
  if($('#answerLanguage'))$('#answerLanguage').onchange=e=>{chosen=e.target.value;applyFormLocale(chosen==='original'?'zh-CN':chosen);useText();remember()}
  $('#dsFeedback').onclick=()=>sendFeedback(page)
  if($('#dsResume')){
   draftStatus()
   $('#dsResume').onchange=e=>{
    resume=e.target.checked
    try{if(resume)localStorage.removeItem(key+'.off');else localStorage.setItem(key+'.off','1')}catch{}
    if(resume)remember(true);else discard()
    draftStatus()
   }
   $('#dsErase').onclick=()=>{
    resume=false;discard()
    $('#dsResume').checked=false;toast('本机暂存已清除，当前页面可继续填写')
   }
  }
  showTime()
  for(const q of stage.questions){
   let v=answers[q.id]
   if(fill111.kinds[q.kind]){
    fill111.mount($('#q'+q.id),q,v,update)
    continue
   }
   if(v==null)continue
   $$('#q'+q.id+' input,#q'+q.id+' select,#q'+q.id+' textarea').forEach((el,i)=>{
    if(!['radio','checkbox'].includes(el.type))el.value=Array.isArray(v)?v[i]??'':v
    else if(q.kind==='cash')el.checked=el.value===v[el.name==='q10a'?0:1]
    else if(q.kind==='matrix')el.checked=+el.value===v[+el.name.split('m')[1]]
    else el.checked=Array.isArray(v)?v.includes(el.value):el.value===String(v)
   })
  }
  $$('[data-number]').forEach(b=>{
   const q=stage.questions.find(x=>x.id===b.dataset.number)
   const v=b.previousElementSibling.value
   if(v!=='')b.querySelector('span').textContent=v+' '+q.unit
   b.onclick=()=>pickNumber(b,{...q,title:display[q.id+'.title']||q.title},update)
  })
  function update(input=true){
   collect(false)
   for(const stage of steps)for(const q of stage.questions){
    const box=$('#q'+q.id),visible=active(q)
    if(!visible){
     delete answers[q.id]
     if(box?.querySelector('.error'))box.querySelector('.error').textContent=''
     if(fill111.custom(box)){if(!box.hidden)fill111.reset(box)}
     else box?.querySelectorAll('input,textarea,select').forEach(el=>{
      if(['radio','checkbox'].includes(el.type))el.checked=false
      else el.value=''
     })
    }
    if(box)box.hidden=!visible
   }
   if(input){dirty=true;visit('start');remember(true)}
   const req=steps.flatMap(s=>s.questions).filter(q=>active(q)&&q.required!==false)
   const n=req.filter(q=>{let v=answers[q.id];return populated(v)&&(!Array.isArray(v)||v.every(populated))}).length
   $('.completion span').textContent='必答进度　'+n+' / '+req.length
   $('.completion progress').max=req.length||1;$('.completion progress').value=n
   const visiblePages=pages(),current=visiblePages.indexOf(step)+1,isLast=step===visiblePages.at(-1)
   if(paginated){
    $('.f111pages b').textContent=current+' / '+visiblePages.length
    $('.f111pages progress').max=visiblePages.length||1
    $('.f111pages progress').value=current
   }
   if($('#next').dataset.last!==String(isLast)){
    $('#next').dataset.last=String(isLast)
    $('#next').innerHTML=(isLast?(previous?msg('update'):'提交问卷'):'下一页')+icon(isLast?'Send':'ArrowRight')
   }
   if(input)$('#dsSendStatus').textContent=''
   $$('.rating').forEach(row=>{const checked=row.querySelector(':checked');row.querySelectorAll('label').forEach((l,i)=>l.classList.toggle('rated',checked&&i<+checked.value))})
  }
  update(false)
  useText()
  $('#survey').oninput=e=>{
   if(busy||pending||e.target.type==='file')return
   e.target.closest('.question').querySelector('.error').textContent=''
   update()
  }
  $('#prev').onclick=()=>{
   if(pending||busy||stale)return
   const previous=pages().filter(i=>i<step).at(-1)
   if(previous==null){location.href='/';return}
   collect(false);step=previous;render();remember()
  }
  $('#survey').onsubmit=async e=>{
   e.preventDefault()
   if(stale)return
   if(pending)return submit()
   if(busy||!collect(true))return
   const next=pages().find(i=>i>step)
   if(next!=null){step=next;render();remember();return}
   await submit()
  }
  window.scrollTo(0,0)
  reveal($('#survey'),true)
 }
 function collect(validate){
  const fd=new FormData($('#survey'))
  let first
  for(const q of steps[step].questions){
   let id=q.id,key='q'+id,v=fd.get(key),error=''
   if(!active(q)){delete answers[id];continue}
   const box=$('#q'+id)
   if(fill111.custom(box)){
    v=fill111.read(box)
    error=fill111.error(box)
    if(!error&&q.kind==='rank'&&!populated(v)&&q.required!==false)error='请调整或确认当前顺序'
   }
   if(['text','long'].includes(q.kind))v=v?.trim()
   if(q.kind==='email'&&v&&!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v))error='请填写有效的邮箱地址'
   if(['rating','nps'].includes(q.kind)&&v!==null)v=Number(v)
   if(q.kind==='multi')v=fd.getAll(key)
   if(q.kind==='matrix')v=q.factors.map((_,i)=>Number(fd.get(key+'m'+i))||null)
   if(q.kind==='cash')v=[fd.get('q10a'),fd.get('q10b')]
   if(['number','pair'].includes(q.kind)){
    let vals=$$('#q'+id+' input').map(e=>e.value===''?null:Number(e.value))
    if(vals.some(x=>x===null||q.unit&&!Number.isInteger(x)||x<q.minimum||x>q.maximum))error=`请输入 ${q.minimum} 至 ${q.maximum} 之间的${q.unit?'整数':'数值'}`
    v=q.kind==='pair'?vals:vals[0]
   }else if(!populated(v)||Array.isArray(v)&&(!v.length||v.includes(null)))error=error||'请完成此题'
   if(q.required===false&&!(fill111.custom(box)&&error)&&(!populated(v)||Array.isArray(v)&&!v.some(populated))){delete answers[id];continue}
   answers[id]=v
   if(validate&&error){
    $('#q'+id+' .error').textContent=error
    first=first||$('#q'+id)
   }
  }
  if(first){
   first.tabIndex=-1;first.focus({preventScroll:true})
   $('#dsSendStatus').textContent='请检查标记的题目'
  }
  if(first)first.scrollIntoView({block:'center',behavior:reducedMotion.matches?'auto':'smooth'})
  return !first
 }
 function showTime(){if($('#time'))$('#time').textContent='共 '+steps.reduce((n,s)=>n+s.questions.length,0)+' 题（实际作答以显示为准）　'+(end?'截止 '+fmt(end)+'（北京时间）':'不限期')}
 let refreshSequence=0
 async function refresh(){
  if(!$('#survey')||document.hidden)return
  const sequence=++refreshSequence
  try{
   const status=await api(sessionPath)
   if(sequence!==refreshSequence||!$('#survey'))return
   if((status.user||'')!==account)return unavailable(L('登录账号已变更，请刷新后重新填写。','The signed-in account changed. Refresh to continue.','ログイン中のアカウントが変わりました。ページを更新してください。'))
   const f=status.forms[page]
   if(f)syncPolicy(f)
   if(busy||pending)return
   if(!f)return unavailable('问卷已下线')
   offset=Date.parse(status.now)-Date.now();end=f.deadline;showTime()
   if(f.allowResume===false){
    card.allowResume=false;resume=false;discard()
    $('#dsResumeRow')?.remove()
   }
   if(f.trashed)return unavailable('该问卷已停止收集')
   if(f.paused||f.full&&!previous)return unavailable(f.paused?'问卷已暂停收集':'已达到答卷收集上限')
   if(f.opensAt&&!expired(f.opensAt))return unavailable('问卷尚未开放，将于 '+fmt(f.opensAt)+'（北京时间）开放。')
  }catch{}
  if(sequence===refreshSequence&&!busy&&!pending&&expired(end)&&$('#survey'))timeout(end)
 }
 live=true
 const lostOption=clearFullOptions()
 if(!pages().includes(step))step=pages()[0]||0
 render()
 if(restored){
  if(lostOption)remember()
  else if(saved.scroll&&!resumeSensitive)window.scrollTo(0,saved.scroll)
  toast(resumeSensitive?'已恢复进度，请重新签名或选择附件。':'已恢复本机保存的填写进度')
 }
 if(!card.hideShare)configureWeChat(card,channel)
 visit('open')
 function visible(){
  if(!$('#survey'))return
  if(document.hidden){remember();return}
  visit('open');refresh()
 }
 document.addEventListener('visibilitychange',visible,{signal:life.signal})
 window.addEventListener('pagehide',()=>{if($('#survey'))remember()},{signal:life.signal})
 window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()},{signal:life.signal})
 timer=setInterval(()=>{if(++count%10===0||(!busy&&!pending&&expired(end)))refresh()},1000)
}
