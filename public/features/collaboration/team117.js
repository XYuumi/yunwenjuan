'use strict';
const team117=(()=>{
 const normalize=v=>String(v??'').normalize('NFKC').toLowerCase().trim()
 const includes=(fields,text)=>fields.some(v=>normalize(v).includes(text))
 const textField=(id,label)=>`<input type="search" id="${id}" maxlength="120" aria-label="${label}" placeholder="${label}">`
 const url=(href,p,section,kind)=>esc(href(p.id,section)+'&survey='+encodeURIComponent(kind))
 function finder(body,people){
  const rows=[...body.querySelectorAll(':scope > .tmRow')]
  if(!rows.length)return
  const list=!!people
  const select=list?`<select id="tmMemberState" aria-label="全部状态">${optionsHTML([['','全部状态'],['active','已加入'],['pending','待接受'],['expired','已过期']],'')}</select>`:''
  body.insertAdjacentHTML('afterbegin',`<div class="tmFind117">
   ${list?textField('tmMemberSearch','搜索项目成员'):textField('tmFormSearch','搜索项目问卷')}
   ${select}<output aria-live="polite" data-raw></output><button type="button" class="link">清除筛选</button>
  </div><p class="tmEmpty117" hidden>没有匹配项</p>`)
  const bar=body.querySelector('.tmFind117'),search=bar.querySelector('input'),state=bar.querySelector('select')
  function filter(){
   const term=normalize(search.value)
   let count=0
   rows.forEach((row,i)=>{
    row.hidden=!!((state?.value&&state.value!==people[i].state)||!includes([row.querySelector('h3').textContent,row.querySelector('small')?.textContent,row.dataset.form],term))
    if(!row.hidden)count++
   })
   body.querySelector('.tmEmpty117').hidden=!!count
   bar.querySelector('output').textContent=count+' / '+rows.length
  }
  search.oninput=filter
  if(state)state.onchange=filter
  bar.querySelector('button').onclick=()=>{search.value='';if(state)state.value='';filter();search.focus()}
  filter()
 }
 function forms(p,body,href){
  const focus=params.get('survey')
  body.querySelectorAll('.tmForm').forEach((row,i)=>{
   const kind=p.forms[i].kind
   row.dataset.form=kind
   row.querySelector('.btns').insertAdjacentHTML('afterbegin',`<a class="btn" data-tm-activity href="${url(href,p,'activity',kind)}">${icon('Activity',15)}查看动态</a>`)
   if(focus===kind){
    row.tabIndex=-1
    row.classList.add('tmTrace117')
    requestAnimationFrame(()=>{
     if(row.isConnected){row.focus({preventScroll:true});row.scrollIntoView({block:'center'})}
    })
   }
  })
  finder(body)
 }
 function members(p,body){finder(body,[{state:'active'},...p.members])}
 function activity(p,body,href,call){
  const owner=p.role==='owner',forms=new Map(p.forms.map(f=>[f.kind,f.title]))
  const visible=new Set(forms.keys())
  const events=p.activity.slice()
  let before=p.activityBefore
  body.innerHTML=`<div class="tmToolbar tmActivity117">
   ${textField('tmActivitySearch','搜索已加载的动态')}
   <select id="tmEventType" aria-label="全部动态类型"></select>
   ${owner?'<select id="tmActor" aria-label="项目成员"></select>':''}
   <select id="tmKind" aria-label="项目问卷"></select>
   <input type="date" aria-label="日期" id="tmDay">
   <button id="tmClear">清除筛选</button></div>
   <div class="tmMeta117"><output data-raw aria-live="polite"></output>${owner?'':'<small>仅显示我的动态</small>'}
    <button id="tmActivityMore" class="link" hidden>加载更早的动态</button></div>
   <div id="tmTimeline"></div>`
  const find=id=>body.querySelector('#'+id)
  const actor=find('tmActor'),form=find('tmKind'),type=find('tmEventType'),search=find('tmActivitySearch'),day=find('tmDay'),more=find('tmActivityMore')
  function choices(){
   for(const a of events)if(a.kind&&!forms.has(a.kind))forms.set(a.kind,a.kind)
   const actors=[...new Set(events.flatMap(a=>[a.actor,a.target]).filter(Boolean))]
   const raw=(el,label,options)=>{
    const chosen=el.value
    el.innerHTML=`<option value="">${label}</option>`+options.map(([k,v])=>`<option data-raw value="${esc(k)}">${esc(v)}</option>`).join('')
    el.value=chosen
   }
   if(actor)raw(actor,'全部成员',actors.map(v=>[v,v]))
   raw(form,'全部问卷',[...forms])
   type.innerHTML=optionsHTML([['','全部动态类型'],...[...new Set(events.map(a=>a.event))].map(e=>[e,e])],type.value)
   more.hidden=!before
  }
  function update(){
   const who=actor?.value,kind=form.value,when=day.value,action=type.value,term=normalize(search.value)
   const labels=new Map([...type.options].map(o=>[o.value,o.textContent]))
   const matches=events.filter(a=>(!who||a.actor===who||a.target===who)&&(!kind||a.kind===kind)&&(!action||a.event===action)&&(!when||a.created.startsWith(when))&&
    (!term||includes([a.actor,a.target,a.kind,forms.get(a.kind),a.event,labels.get(a.event),a.created],term)))
   body.querySelector('output').textContent=matches.length+' / '+events.length
   find('tmTimeline').innerHTML=matches.map(a=>`<div class="tmEvent"><span>${icon('Activity',16)}</span><div>
    <b>${esc(a.event)}</b><small data-raw>${[a.actor,a.target,forms.get(a.kind)].filter(Boolean).map(esc).join(' · ')}</small></div>
    <time data-raw>${esc(a.created)}</time>
    ${visible.has(a.kind)?`<a class="link" data-tm-trace href="${url(href,p,'forms',a.kind)}">定位问卷${icon('ChevronRight',14)}</a>`:''}</div>`).join('')||empty(events.length?'没有匹配项':'暂无操作记录')
  }
  body.querySelector('.tmToolbar').onchange=update
  search.oninput=update
  find('tmClear').onclick=()=>{
   if(actor)actor.value=''
   form.value=day.value=type.value=search.value=''
   if(params.has('survey')){
    const current=new URL(location.href)
    current.searchParams.delete('survey')
    history.replaceState(history.state,'',current)
   }
   update()
  }
  more.onclick=async()=>{
   if(!before||more.disabled)return
   more.disabled=true
   try{
    const data=await call('activity',{project:p.id,before})
    if(!body.isConnected)return
    events.push(...data.activity)
    before=data.activityBefore
    choices()
    update()
   }catch(e){
    if(!body.isConnected)return
    if(e.status===403||e.status===401){body.innerHTML=empty('无权访问此项目');return}
    errorText(e)
   }finally{more.disabled=false}
  }
  choices()
  const kind=params.get('survey')
  if(visible.has(kind))form.value=kind
  update()
 }
 return {forms,members,activity}
})()
