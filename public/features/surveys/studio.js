'use strict'
function studioInfo(k){return session.studio?.items?.[k]||{folder:'',tags:[],pinned:false}}
function studioFilter(keys){
 const f=$('#studioFolder')?.value,t=$('#studioTag')?.value
 return keys.filter(k=>{
  const m=studioInfo(k)
  return !m.trashed&&(!f||f===':'+m.folder)&&(!t||m.tags.includes(t))
 }).sort((a,b)=>Number(studioInfo(b).pinned)-Number(studioInfo(a).pinned))
}
function studioValues(field){
 return [...new Set(Object.values(session.studio?.items||{}).flatMap(m=>m[field]).filter(Boolean))].sort()
}
function studioRecoveries(){
 const prefix='studio-recover:'+session.user+':',list=[]
 try{
  for(const name of Object.keys(localStorage)){
   if(!name.startsWith(prefix))continue
   try{
    const doc=studioClean(JSON.parse(localStorage.getItem(name)))
    list.push({name,doc})
   }catch{}
  }
 }catch{}
 return list
}
function studioToolbar(){
 const drafts=session.studio?.drafts||[]
 return `<div class="studioTools"><select aria-label="文件夹" id="studioFolder">${optionsHTML([['','全部文件夹'],[':','未分类']])+editorRawOptions(studioValues('folder').map(v=>[':'+v,v]))}</select>
 <select aria-label="标签" id="studioTag">${optionsHTML([['','全部标签']])+editorRawOptions(studioValues('tags').map(v=>[v,v]))}</select>
 <button id="studioCards" aria-pressed="false">卡片视图</button><button class="soft" id="studioDrafts">${icon('FileText',16)}草稿箱 · ${drafts.length+studioRecoveries().length}</button></div>`
}
function bindStudioToolbar(refresh){
 if(!$('#studioFolder'))return
 $('#studioFolder').onchange=$('#studioTag').onchange=refresh
 const toggle=$('#studioCards')
 function mode(cards){
  $('#formList').classList.toggle('studioCards',cards)
  toggle.setAttribute('aria-pressed',cards)
  toggle.textContent=cards?'列表视图':'卡片视图'
 }
 try{mode(localStorage.getItem('studioView')==='cards')}catch{}
 toggle.onclick=()=>{
  const cards=toggle.getAttribute('aria-pressed')!=='true'
  mode(cards)
  try{localStorage.setItem('studioView',cards?'cards':'list')}catch{}
 }
 $('#studioDrafts').onclick=()=>{
  const drafts=session.studio?.drafts||[],local=studioRecoveries(),owner=session.user
  const copies=local.map(({doc},i)=>`<div class="studioLine"><div><b ${doc.title?'data-raw':''}>${esc(doc.title||'未命名问卷')}</b><p>${doc.questions.length} 题 · 本机未同步备份</p></div>
   <button data-recover="${i}">另存为云端副本</button></div>`).join('')
  const remote=drafts.map((d,i)=>`<div class="studioLine"><div><b data-raw>${esc(d.title)}</b><p>${d.count} 题 · ${fmt(d.date.slice(0,16))}</p></div>
   <a class="btn soft" href="${esc(d.href)}">继续编辑</a><button class="plain" data-drop-draft="${i}" aria-label="删除草稿">${icon('Trash2',16)}</button></div>`).join('')
  popup('草稿箱',(copies+remote)||empty('还没有云端草稿',createBtn))
  $$('[data-recover]').forEach(b=>b.onclick=async()=>{
   b.disabled=true
   const {name,doc}=local[+b.dataset.recover],key=studioId()
   try{
    await api('studio/save',{user:owner,key,rev:'',content:doc})
    localStorage.removeItem(name)
    if(b.isConnected)navigate('/create?draft='+key)
   }catch(e){b.disabled=false;errorText(e)}
  })
  $$('[data-drop-draft]').forEach(b=>b.onclick=()=>{
   const {key,rev,title}=drafts[+b.dataset.dropDraft]
   popup('删除这份草稿？',`<p><b data-raw>${esc(title)}</b>　将永久删除未发布内容，已发布版本不受影响。</p><button id="studioConfirm">确认删除</button>`)
   $('#studioConfirm').onclick=()=>studioAction('discard',{key,rev})
  })
 }
}
async function studioAction(name,data){
 const button=$('#studioConfirm')
 button.disabled=true
 try{await api('studio/'+name,data);modal.close();refreshView()}catch(e){button.disabled=false;errorText(e)}
}
function studioMeta(k){
 const m=studioInfo(k)
 const parts=[m.pinned?'置顶':'',m.folder,...m.tags.map(t=>'#'+t)].filter(Boolean)
 return parts.length?`<div class="studioMeta">${parts.map((p,i)=>`<small ${m.pinned&&!i?'':'data-raw'}>${esc(p)}</small>`).join('')}</div>`:''
}
function studioMore(k){
 return `<button data-organize="${k}" aria-label="更多操作">更多</button>`
}
function bindStudioRows(){
 $$('[data-organize]').forEach(b=>b.onclick=()=>{
  const k=b.dataset.organize,m=studioInfo(k),f=session.forms[k]
  popup('管理问卷',`<h3 data-raw>${esc(f.title)}</h3><div class="btns"><button id="studioSettings">${icon('Settings2',16)}收集设置</button>
   ${preset(k)?'<small>原始问卷受保护</small>':`<a class="btn" href="/create?copy=${k}">${icon('Copy',16)}复制为新版</a><button id="studioRevisions">${icon('FileClock',16)}版本历史</button><button class="plain" id="studioArchive">移至回收站</button>`}</div>
   <form id="studioOrganize"><label>文件夹<input maxlength="24" list="studioFolders" name="folder" value="${esc(m.folder)}" placeholder="选择或输入新文件夹，留空为未分类"></label>
   <datalist id="studioFolders">${studioValues('folder').map(v=>`<option value="${esc(v)}"></option>`).join('')}</datalist>
   <label>标签<input name="tags" value="${esc(m.tags.join('，'))}" placeholder="用逗号分隔，最多 8 个"></label>
   <label class="studioCheck"><input type="checkbox" name="pinned" ${m.pinned?'checked':''}>置顶问卷</label>
   <button class="primary wide" id="studioConfirm">保存整理结果</button></form>`)
  $('#studioSettings').onclick=()=>control(k)
  if($('#studioRevisions'))$('#studioRevisions').onclick=()=>revisionHistory(k)
  $('#studioOrganize').onsubmit=e=>{
   e.preventDefault()
   const x=e.currentTarget.elements
   studioAction('organize',{kind:k,folder:x.folder.value,tags:x.tags.value.split(/[,，、]/).map(v=>v.trim()).filter(Boolean),pinned:x.pinned.checked})
  }
  if($('#studioArchive'))$('#studioArchive').onclick=()=>{
   popup('移至回收站？',`<p><b data-raw>${esc(f.title)}</b>　将停止接受填写，已有 ${f.online} 份答卷保留。可从回收站恢复原收集设置。</p><button class="wide" id="studioConfirm">确认移入</button>`)
   $('#studioConfirm').onclick=()=>studioAction('trash',{kind:k})
  }
 })
}
function studioTrash(){
 const keys=Object.keys(session.forms).filter(k=>studioInfo(k).trashed)
 work().innerHTML=heading('回收站')+`<section class="box">${keys.length?keys.map(k=>`<div class="studioLine"><div><b data-raw>${esc(session.forms[k].title)}</b>
  <p>${session.forms[k].online} 份答卷 · ${fmt(studioInfo(k).trashed.slice(0,16))} 移入</p></div><button data-restore="${k}">恢复</button></div>`).join(''):empty('回收站为空')}</section>`
 $$('[data-restore]').forEach(b=>b.onclick=()=>{
  const k=b.dataset.restore
  popup('恢复问卷？',`<p><b data-raw>${esc(session.forms[k].title)}</b>　将按原有期限、名额及暂停状态恢复，原链接可能立即开放填写。</p><button class="primary wide" id="studioConfirm">确认恢复</button>`)
  $('#studioConfirm').onclick=()=>studioAction('restore',{kind:k})
 })
}
window.addEventListener('languagechange',()=>{
 document.querySelectorAll('[data-studio-template]').forEach(el=>{
  const index=Number(el.dataset.studioTemplate)
  el.textContent=(window.portalTemplate?.(index)||templates[index])[Number(el.dataset.field)]
 })
})
function studioFavorites(){
 let ids=[]
 try{
  const saved=JSON.parse(localStorage.getItem('yunwenjuan:template-favorites'))
  if(Array.isArray(saved))ids=saved.filter(i=>Number.isInteger(i)&&templates[i])
 }catch{}
 const link=`<a class="primary" href="/templates?category=${scenes.length+1}">管理收藏</a>`
 work().innerHTML=heading('模板收藏',link)+`<section class="box"><p class="hint">本浏览器收藏的模板</p>${ids.length?ids.map(i=>`<div class="studioLine"><div><b data-raw data-studio-template="${i}" data-field="0">${esc((window.portalTemplate?.(i)||templates[i])[0])}</b><p data-raw data-studio-template="${i}" data-field="1">${esc((window.portalTemplate?.(i)||templates[i])[1])}</p></div>
 <button data-fav-preview="${i}">预览</button><a href="/create?t=${i}" class="btn soft">使用模板</a></div>`).join(''):empty('前往模板中心，点击星标收藏常用模板','<a href="/templates">浏览模板</a>')}</section>`
 $$('[data-fav-preview]').forEach(b=>b.onclick=()=>templatePreview(+b.dataset.favPreview))
}

// Only these fields can reach questionMarkup from local or remote drafts.
function studioClean(raw,fallback={}){
 const str=x=>typeof x==='string'?x:''
 const choices=a=>Array.isArray(a)?a.map(str):[]
 const num=x=>Number.isFinite(x)?x:0
 if(!raw||!Array.isArray(raw.questions)||raw.questions.length>30)throw Error('草稿格式错误')
 const ids=new Set()
 const questions=raw.questions.map(q=>{
  if(!q||!Object.hasOwn(toolset,q.kind)||!Number.isSafeInteger(q.uid)||q.uid<1||q.uid>1e9||ids.has(q.uid))throw Error('草稿题目格式错误')
  ids.add(q.uid)
  const picture=q.kind==='picture'
  const images=picture?choices(q.options).map((v,i)=>builderImageSize(q.images?.[i])?q.images[i]:''):[]
  return {uid:q.uid,kind:q.kind,pageBreak:q.pageBreak===true,...(picture?{images}:{}),title:str(q.title),required:q.required!==false,options:q.kind==='yesno'?['是','否']:choices(q.options),factors:choices(q.factors),
   shuffleOptions:q.shuffleOptions===true&&['one','multi','yesno','dropdown','picture','rank'].includes(q.kind),
   quotas:Array.isArray(q.quotas)?q.quotas.slice(0,20).map(r=>({value:str(r?.value),limit:num(r?.limit)})):[],
   match:q.match==='any'?'any':'all',extraRules:q.source&&Array.isArray(q.extraRules)?q.extraRules.slice(0,29).map(r=>({source:num(r?.source),value:str(r?.value)})):[],
   minimum:num(q.minimum),maximum:num(q.maximum??100),source:num(q.source),value:str(q.value),jumpTo:num(q.jumpTo),jumpValue:str(q.jumpValue)}
 })
 return {...studioRules(raw,fallback),shuffleQuestions:raw.shuffleQuestions===true,title:str(raw.title),design:design115.clean(raw.design),intro:str(raw.intro),theme:['blue','purple','green','orange'].includes(raw.theme)?raw.theme:'blue',questions}
}
function studioId(){
 return 'd-'+Array.from(crypto.getRandomValues(new Uint8Array(8)),b=>b.toString(16).padStart(2,'0')).join('')
}
const studioLabels={
 '识别方式':['Identify by','識別方法','식별 방식','Identification','Identificación'],
 '本浏览器免登录':['Browser (no sign-in)','ブラウザー（ログイン不要）','브라우저 (로그인 불필요)','Sans connexion','Sin iniciar sesión'],
 '登录账号跨设备':['Account (all devices)','アカウント（端末間共有）','계정 (기기 간 공유)','Compte connecté','Con cuenta'],
 '在本浏览器中只能提交一次。':['One submission per browser.','このブラウザーで1回のみ送信できます。','이 브라우저에서 한 번만 제출할 수 있습니다.','Un envoi par navigateur.','Un envío por navegador.'],
 '在本浏览器中再次提交会更新原答卷。':['Submitting again in this browser updates the original response.','同じブラウザーから再送信すると元の回答が更新されます。','이 브라우저에서 다시 제출하면 기존 응답이 갱신됩니다.','Un nouvel envoi depuis ce navigateur modifie la réponse initiale.','Al volver a enviar desde este navegador se actualiza la respuesta original.'],
 '清除 Cookie、更换浏览器或设备后可再次填写。':['Clearing cookies or switching browsers or devices allows another response.','Cookieを削除したり、ブラウザーや端末を変えたりすると再回答できます。','쿠키를 지우거나 다른 브라우저 또는 기기를 사용하면 다시 응답할 수 있습니다.','Effacer les cookies ou changer de navigateur ou d’appareil permet de répondre à nouveau.','Se puede volver a responder al borrar las cookies o cambiar de navegador o dispositivo.'],
 '公用设备上的其他人可能查看或修改原答卷。':['On shared devices, others may see or edit the original response.','共有端末では、ほかの利用者が元の回答を閲覧・編集できる場合があります。','공용 기기에서는 다른 사람이 기존 응답을 보거나 수정할 수 있습니다.','Sur un appareil partagé, d’autres personnes peuvent voir ou modifier la réponse.','En equipos compartidos, otras personas pueden ver o modificar la respuesta.'],
 '指定名单或限制账号填写次数时仍需登录。':['An invite list or per-account limit still requires sign-in.','回答者の指定やアカウント単位の回数制限にはログインが必要です。','참여자 명단이나 계정별 응답 횟수 제한이 있으면 로그인이 필요합니다.','Une liste d’invités ou une limite par compte exige toujours une connexion.','Las listas de invitados o los límites por cuenta requieren iniciar sesión.'],
 '上次自动保存':['Last autosave','最終自動保存','마지막 자동 저장','Dernière sauvegarde','Último guardado'],
 '重试保存':['Retry save','保存を再試行','저장 재시도','Réessayer','Reintentar'],
 '草稿尚未保存，请重试':['Draft not saved. Please retry.','下書きを保存できません。もう一度お試しください。'],
 '填写规则':['Submission rules','回答ルール','응답 규칙','Règles de réponse','Reglas de respuesta'],
 '可重复填写':['Multiple responses','複数回回答可','여러 번 응답 가능','Plusieurs réponses','Varias respuestas'],
 '仅可填写一次':['One response only','回答は1回のみ','한 번만 응답 가능','Une seule réponse','Una sola respuesta'],
 '允许修改原答卷':['Edit existing response','回答の修正可','기존 응답 수정 가능','Réponse modifiable','Editar la respuesta'],
 '发布后可在收集设置中限制每个账号的填写次数。':['After publishing, set a limit per account in collection settings.','公開後、収集設定でアカウントごとの回答回数を制限できます。','게시 후 수집 설정에서 계정별 응답 횟수를 제한할 수 있습니다.','Après publication, limitez les réponses par compte dans les paramètres de collecte.','Tras publicar, puedes limitar los envíos por cuenta en los ajustes de recopilación.'],
 '需要登录，每个账号只能提交一次。':['Sign-in required. Each account may submit only once.','ログインが必要です。各アカウントは1回のみ送信できます。','로그인이 필요하며 계정당 한 번만 제출할 수 있습니다.','Connexion requise. Un seul envoi par compte.','Se requiere iniciar sesión. Solo un envío por cuenta.'],
 '需要登录，再次提交会更新原答卷。':['Sign-in required. Submitting again updates the original response.','ログインが必要です。再送信すると元の回答が更新されます。','로그인이 필요합니다. 다시 제출하면 원래 응답이 수정됩니다.','Connexion requise. Un nouvel envoi modifie la réponse initiale.','Se requiere iniciar sesión. El nuevo envío actualiza la respuesta original.'],
 '允许本机续填（24 小时）':['Resume on device (24h)','この端末で回答を再開（24時間）','이 기기에서 이어 쓰기 (24시간)','Reprendre ici (24 h)','Continuar aquí (24 h)']
}
window.words(Object.fromEntries(Object.entries(studioLabels).map(([k,v])=>[k,v[0]])))
window.jaWords(Object.fromEntries(Object.entries(studioLabels).map(([k,v])=>[k,v[1]])))
window.addEventListener('DOMContentLoaded',()=>{
 const prior=window.extraText
 window.extraText=cn=>studioLabels[cn]?.[{'ko-KR':2,'fr-FR':3,'es-ES':4}[document.documentElement.lang]]||prior?.(cn)
},{once:true})
function studioRules(raw={},fallback={}){
 const mode=raw.responseMode??fallback.responseMode
 // Drafts created before browser identification required sign-in for these rules.
 const identity=raw.responseIdentity??(raw.responseMode?null:fallback.responseIdentity)
 const responseIdentity=identity==='browser'||identity==='account'?identity:['once','edit'].includes(mode)?'account':'browser'
 return {responseIdentity,responseMode:['once','edit'].includes(mode)?mode:'repeat',
  allowResume:typeof raw.allowResume==='boolean'?raw.allowResume:fallback.allowResume!==false}
}
function studioLocalNames(owner,key){
 const prefix='studio-recover:'+owner+':'+key
 try{return Object.keys(localStorage).filter(k=>k===prefix||k.startsWith(prefix+':'))}catch{return []}
}
function studioCloud(model,key,rev,onConflict,revision,project){
 const user=session.user,el=$('#saveState'),retry=$('#retryDraft'),stamp=$('#savedAt')
 const editVersion=revision?.editVersion??session.studio?.versions?.[key.slice(5)]??''
 let timer,pending,dirty=false,disposed=false,conflict=false,backupName='',snapshot='',saved=''
 const status=(label,failed=false)=>{
  el.dataset.save=failed?'retry':label==='正在保存'?'pending':'done'
  el.innerHTML=label.split(' · ').map(part=>`<span>${esc(part)}</span>`).join(' · ')+' · <span>'+model.questions.length+' 题</span>'
  retry.hidden=!failed
 }
 function showTime(date){
  if(!Number.isFinite(date.getTime()))return
  const two=n=>String(n).padStart(2,'0')
  stamp.hidden=false
  const time=stamp.querySelector('time')
  time.dateTime=date.toISOString()
  time.textContent=`${date.getFullYear()}-${two(date.getMonth()+1)}-${two(date.getDate())} ${two(date.getHours())}:${two(date.getMinutes())}:${two(date.getSeconds())}`
 }
 const existing=session.studio?.drafts?.find(d=>d.key===key&&d.rev===rev)
 if(existing)showTime(new Date(existing.date))
 // Each open editor owns its recovery slot. A successful save in another tab
 // must never erase a newer local edit or a previously skipped recovery.
 function backup(){
  if(revision?.canCopy===false)return false
  try{
   if(!backupName){
    backupName='studio-recover:'+user+':'+key+':'+studioId()
   }
   if(saved!==snapshot||localStorage.getItem(backupName)!==snapshot){localStorage.setItem(backupName,snapshot);saved=snapshot}
   return true
  }catch{return false}
 }
 function clean(){
  try{if(backupName)localStorage.removeItem(backupName)}catch{}
  backupName='';saved=''
 }
 function failed(label){
  status(label+(backup()?' · 已备份到本机':' · 未保存'),true)
  return false
 }
 function change(content=JSON.stringify(model)){
  dirty=true;snapshot=content
  clearTimeout(timer)
  if(!navigator.onLine)return failed('离线，等待联网')
  status('正在保存')
  if(document.visibilityState==='hidden')backup()
  timer=setTimeout(flush,600)
 }
 async function send(){
  while(dirty){
   if(!navigator.onLine)return failed('离线，等待联网')
   dirty=false
   status('正在保存')
   const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),15000)
   try{
    const r=await api('studio/save',{user,key,rev,editVersion,project:key.startsWith('edit-')?project:undefined,content:model},controller.signal)
    rev=r.rev
    if(revision&&!disposed)revisionStamp(user,new Date(clock()))
    showTime(new Date(clock()))
    if(!dirty){clean();status(conflict?'版本冲突，已另存云端副本':'云端已保存')}
   }catch(e){
    dirty=true
    if(e.status===409&&!conflict&&revision?.canCopy===false){
     if(!disposed)revisionConflict()
     return failed('云端草稿已变更')
    }
    if(e.status===409&&!conflict){
     revision=null
     conflict=true;key=studioId();rev=''
     if(!disposed)onConflict(key)
     continue
    }
    return failed(e.status?e.message:'离线或连接中断')
   }finally{clearTimeout(timeout)}
  }
  return true
 }
 async function flush(){
  clearTimeout(timer)
  if(!pending)pending=send().finally(()=>{pending=null})
  const done=await pending
  return done&&dirty?flush():done
 }
 function protect(){
  if(!dirty&&!pending)return true
  const stored=backup()
  if(dirty)flush()
  return stored
 }
 function leaving(event){
  if(!protect()){event.preventDefault();event.returnValue=''}
 }
 function visibility(){
  if(document.visibilityState==='hidden')protect()
  else reconnect()
 }
 function reconnect(){if(dirty&&navigator.onLine)flush()}
 function offline(){if(dirty||pending)failed('离线，等待联网')}
 retry.onclick=async()=>{
  retry.disabled=true
  try{await flush()}finally{retry.disabled=false}
 }
 const hooks=[[window,'beforeunload',leaving],[window,'pagehide',protect],[window,'online',reconnect],
  [window,'offline',offline],[document,'visibilitychange',visibility]]
 for(const [target,name,fn] of hooks)target.addEventListener(name,fn)
 window.flushSurveyDraft=async()=>{
  if(dirty||pending)backup()
  const done=await flush()
  if(!done&&!backup())throw Error('草稿尚未保存，请重试')
  return done
 }
 disposeView=()=>{
  disposed=true
  for(const [target,name,fn] of hooks)target.removeEventListener(name,fn)
  delete window.flushSurveyDraft
  protect()
 }
 return {change,flush,clean,get key(){return key},get rev(){return rev},get disposed(){return disposed}}
}
function studioIssues(items){
 const issues=[]
 items.forEach((q,i)=>{
  const issue=s=>issues.push({i,msg:s})
  if(!q.title.trim())issue('缺少题目标题')
  const matrix=q.kind==='matrix'
  if(matrix||['one','multi','dropdown'].includes(q.kind)){
   const a=matrix?q.factors:q.options
   if(a.length<(matrix?1:2)||a.length>20||new Set(a).size!==a.length||a.some(x=>!x.trim()||x.length>80))issue(matrix?'请检查矩阵评价项':'请填写 2 至 20 个不重复的选项，每项最多 80 字')
  }
  if(q.kind==='rank'||q.kind==='picture'){
   const picture=q.kind==='picture',a=q.options
   if(a.length<2||a.length>(picture?8:12)||new Set(a).size!==a.length||a.some(x=>!x.trim()||x.length>80))
    issue(picture?'请为 2 至 8 张图片填写不同的选项名称':'请填写 2 至 12 个不重复的排序项，每项最多 80 字')
   if(picture&&(q.images.length!==a.length||q.images.some(v=>!builderImageSize(v))))issue('每个选项都需要一张图片')
  }
  if(q.kind==='number'&&!(q.minimum>=-1e12&&q.minimum<q.maximum&&q.maximum<=1e12))issue('请检查数字范围')
  if(q.jumpTo&&!design115.validJump(q,i,items))issue('跳题目标或选项无效')
  if(!logic119.valid(q,i,items))issue(q.extraRules?.length?logic119.t('conflict'):'请重新选择前置题和触发项')
  if(!logic119.validQuota(q))issue(logic119.t('invalid'))
 })
 if(builderTotal(items)>builderTotalMax)issues.push({i:items.findIndex(q=>q.kind==='picture'),msg:'图片总量超过 3 MB，请删除部分图片'})
 return issues
}
function studioPreview(def){
 const steps=logic119.arrange(fill111.stepsOf([def]),def.shuffleQuestions,studioId())
 const preview=steps.flatMap(s=>s.questions)
 const content=`<h2 data-raw>${esc(def.title)}</h2><p data-raw>${esc(def.intro)}</p>${preview.map(q=>questionMarkup(q)).join('')}`
 popup('试填预览',`<p class="hint">左右独立试填，不会写入答卷。窄屏可向下滚动查看手机版。</p><div class="studioPair theme-${def.theme}">${['电脑端','手机端'].map((label,i)=>`<div><b>${label}</b><form class="studioTest">${i?content.replace(/id="q(\d+)"/g,'id="mobileq$1"').replace(/(id|aria-labelledby)="f111title(\d+)"/g,'$1="mobilef111title$2"'):content}</form></div>`).join('')}</div>`)
 modal.className='detailDialog preview studioPreview'
 modal.scrollTop=0
 $$('.studioTest').forEach((form,i)=>{
  design115.decorate(form,def.design)
  const el=id=>form.querySelector((i?'#mobileq':'#q')+id)
  let selected=0
  const pageIndex=steps.length-1
  const pages=steps.flatMap((s,index)=>s.questions.map(q=>{
   window.fill111?.mount(el(q.id),q,null)
   return index
  }))
  let nav
  if(pageIndex){
   nav=document.createElement('div');nav.className='btns previewNav'
   nav.innerHTML='<button type="button">前一页</button><small></small><button type="button">后一页</button>'
   form.append(nav)
  }
  function show(){
   const active=design115.visible(def.questions,(id,value)=>[...el(id).querySelectorAll('input:checked,option:checked')].some(x=>x.value===value))
   const available=new Set()
   preview.forEach((q,k)=>{
    const box=el(q.id)
    if(active.has(q.id))available.add(pages[k])
    else if(fill111.custom(box))fill111.reset(box)
    else box.querySelectorAll('input,textarea,select').forEach(input=>{
     if(['checkbox','radio'].includes(input.type))input.checked=false
     else input.value=''
    })
    box.hidden=!active.has(q.id)||pages[k]!==selected
   })
   if(!nav)return
   const visible=[...available],n=visible.indexOf(selected)
   const [back,label,next]=nav.children
   label.textContent=(n+1)+' / '+visible.length
   back.disabled=n===0;next.disabled=n===visible.length-1
   function select(page){selected=page;show();form.scrollTop=0}
   back.onclick=()=>select(visible[n-1]);next.onclick=()=>select(visible[n+1])
  }
  form.onsubmit=e=>e.preventDefault()
  form.onchange=show;show()
 })
}
