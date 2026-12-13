'use strict';
const team118=(()=>{
 const raw=v=>`<span data-raw>${esc(v)}</span>`
 function card(item,owner){
  const {id,content,author,assignee,done,created,version,changed}=item
  const canChange=assignee&&(owner||assignee===session.user)
  return `<article class="threadEntry" data-thread="${id}">
   <div class="threadMeta"><b>${raw(author)}</b>
    <time data-raw>${esc(created)}</time>
    ${assignee?`<span class="badge ${done?'ok':''}">${done?'已完成':'待处理'}</span>`:''}</div>
   <p data-raw>${esc(content)}</p>
   ${assignee?`<div class="threadBottom"><div><span>执行人</span> · ${raw(assignee)}
    ${version>1?`<time data-raw>${esc(changed)}</time>`:''}</div>
    ${canChange?`<button data-tm-done="${id}" data-done="${done}" data-version="${version}">${done?'重开任务':'完成任务'}</button>`:''}</div>`:''}
  </article>`
 }
 function mount(p,body,owner,call,href){
  const forms=p.forms.filter(f=>!f.paused)
  if(!forms.length)return body.innerHTML=empty('项目中还没有问卷')
  const selected=params.get('survey')||forms[0].kind
  if(!forms.some(f=>f.kind===selected))return body.innerHTML=empty('无权执行此操作')
  body.innerHTML=`<section id="thread118">
    <div class="threadHeading"><label>项目问卷<select id="tmThreadKind" data-raw>${optionsHTML(forms.map(f=>[f.kind,f.title]),selected)}</select></label>
     <label>筛选<select id="tmThreadFilter">${optionsHTML([['all','全部动态'],['comments','仅评论'],['mine','我的待办'],['open','待处理'],['done','已完成']],'all')}</select></label></div>
    <form id="tmPost">
     <div class="threadMode">
      <button id="tmCommentMode" type="button" aria-pressed="true">发表评论</button>
      ${owner?'<button id="tmTaskMode" type="button" aria-pressed="false">分派任务</button>':''}
     </div>
     ${owner?'<label id="tmAssignLabel" hidden>执行人<select id="tmAssignee" data-raw></select></label>':''}
     <textarea id="tmPostText" required maxlength="600" rows="3" aria-label="讨论内容" placeholder="写下讨论内容或工作要求"></textarea>
     <div class="threadBottom"><small>项目成员可见，请勿填写答卷隐私信息。</small><button class="primary" type="submit">提交内容</button></div>
    </form>
    <div id="tmThreadList" aria-live="polite"></div>
    <button id="tmThreadMore" hidden>加载更多</button>
   </section>`
  const el=id=>body.querySelector('#'+id)
  const root=el('thread118'),kind=el('tmThreadKind'),filter=el('tmThreadFilter'),list=el('tmThreadList')
  const form=el('tmPost'),field=el('tmPostText'),more=el('tmThreadMore'),person=el('tmAssignee')
  const task=el('tmTaskMode'),comment=el('tmCommentMode'),submit=form.querySelector('[type=submit]')
  let before,seq=0,isTask=false,writing=false
  const alive=()=>root.isConnected
  function mode(value){
   isTask=value
   comment.setAttribute('aria-pressed',String(!value))
   if(task){
    task.setAttribute('aria-pressed',String(value))
    el('tmAssignLabel').hidden=!value
    person.required=value
   }
  }
  comment.onclick=()=>mode(false)
  if(task)task.onclick=()=>mode(true)
  function fail(err){
   if(!alive())return
   if([401,403,404].includes(err.status)){body.innerHTML=empty('无权访问此项目');return}
   errorText(err)
  }
  async function load(append=false){
   const id=++seq
   more.disabled=true
   list.setAttribute('aria-busy','true')
   try{
    const data=await call('thread',{project:p.id,kind:selected,scope:filter.value,...append?{before}:{}})
    if(!alive()||id!==seq)return
    if(person){
     const who=person.value
     person.innerHTML='<option value="">—</option>'+optionsHTML(data.people.map(v=>[v,v]),who)
    }
    const html=data.items.map(row=>card(row,owner)).join('')
    if(append)list.insertAdjacentHTML('beforeend',html)
    else list.innerHTML=html||empty('暂无相关讨论或任务')
    before=data.before
    more.hidden=!before
   }catch(err){
    if(!alive()||id!==seq)return
    if(!append){list.innerHTML=empty('加载失败，请刷新重试');more.hidden=true}
    fail(err)
   }finally{
    if(id===seq){list.removeAttribute('aria-busy');more.disabled=false}
   }
  }
  function lock(value){
   writing=value
   for(const el of [comment,task,submit,filter,kind,field,person,...list.querySelectorAll('[data-tm-done]')]){
    if(el)el.disabled=value
   }
  }
  form.onsubmit=async e=>{
   e.preventDefault()
   if(writing||!field.value.trim())return
   lock(true)
   try{
    await call(isTask?'assign':'comment',{project:p.id,kind:selected,content:field.value.trim(),...isTask?{assignee:person.value}:{}})
    if(!alive())return
    field.value=''
    filter.value='all'
    await load()
   }catch(err){fail(err)}
   finally{lock(false)}
  }
  list.onclick=async e=>{
   const b=e.target.closest('[data-tm-done]')
   if(!b||writing)return
   lock(true)
   try{
    await call('resolve',{project:p.id,kind:selected,id:+b.dataset.tmDone,version:+b.dataset.version,done:b.dataset.done==='0'})
    if(alive())await load()
   }catch(err){
    fail(err)
    if(alive()&&err.status===409)await load()
   }finally{lock(false)}
  }
  kind.onchange=()=>navigate(href(p.id,'discuss')+'&survey='+encodeURIComponent(kind.value))
  filter.onchange=()=>load()
  more.onclick=()=>load(true)
  load()
 }
 return {mount}
})()
