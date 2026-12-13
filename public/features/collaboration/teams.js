'use strict'
// Project links contain only IDs. A signed-in invitee must fetch their own single-use token.
const teamWorkspace=(()=>{
 const roles={owner:'所有者',editor:'项目编辑',analyst:'分析员',viewer:'只读成员'}
 const grantNames={edit:'编辑草稿',publish:'发布修改',stats:'查看汇总',individual:'查看单份答卷',text:'查看开放题原文',ip:'查看 IP',export:'导出 Excel'}
 const members={active:'已加入',expired:'已过期',pending:'待接受'}
 const labels={forms:'项目问卷',templates:'团队模板库',members:'项目成员',discuss:'讨论与任务',activity:'项目动态'}
 const entries=Object.entries
 const href=(id,tab='forms')=>route('teams')+(id?'&project='+id+'&section='+tab:'')
 const reportUrl=(id,kind,filter)=>href(id)+'&report='+encodeURIComponent(kind)+(filter?'&filter='+filter:'')
 const expiry=value=>value?`<time data-raw>${esc(value)} UTC+8</time>`:'<span>不限期</span>'
 const user=text=>`<span data-raw>${esc(text)}</span>`
 const title=(text,ic)=>`<div class="tmTitle"><span class="tmIcon">${icon(ic,22)}</span><div>${text}</div></div>`
 const grantList=permissions=>`<div class="tmGrants">${['预览问卷',...entries(grantNames).filter(([k])=>permissions[k]).map(([,name])=>name)].map(v=>'<span>'+v+'</span>').join('')}</div>`
 const formTags=f=>{
  const tags=[f.editable&&f.permissions.edit?'可编辑':'预览问卷',f.permissions.stats&&'查看汇总',f.permissions.export&&'可导出',f.noCopy&&'禁止复制']
  if(f.permissions.stats&&tags[0]==='预览问卷')tags.shift()
  return '<div class="tmGrants">'+tags.filter(Boolean).map(v=>'<span>'+v+'</span>').join('')+'</div>'
 }
 const submit=(name,ic='Check')=>`<div class="tmFoot"><button type="button" data-cancel>取消</button><button class="primary" type="submit">${icon(ic,16)}${name}</button></div>`
 const call=(action,payload={})=>api('teams',{action,...payload})
 function editDialog(name,body,button,save,ic='Check'){
  popup(name,`<form id="tmEditor">${body}${submit(button,ic)}</form>`)
  modal.classList.add('tmModal')
  const form=$('#tmEditor')
  form.querySelector('[data-cancel]').onclick=()=>modal.close()
  form.onsubmit=async e=>{
   e.preventDefault()
   const btn=form.querySelector('[type=submit]')
   if(btn.disabled)return
   btn.disabled=true
   try{
    const next=await save(new FormData(form))
    if(!form.isConnected||!modal.open)return
    modal.close()
    if(typeof next==='function')return next()
    if(typeof next==='string')navigate(next,'replace')
    else refreshView()
   }catch(err){
    if(form.isConnected&&modal.open)errorText(err)
   }finally{btn.disabled=false}
  }
  modal.scrollTop=0
  return form
 }
 function ask(action,subject,perform){
  editDialog(action,`<p class="tmConfirm" data-raw>${esc(subject)}</p>`,action,perform)
 }
 function create(){
  editDialog('新建团队项目','<label>项目名称<input required maxlength="40" name="name" autocomplete="off" autofocus></label><p class="hint">创建后可加入已有问卷，再按需邀请成员。</p>','创建项目',async data=>{
   const result=await call('create',{name:data.get('name').trim()})
   return href(result.id)
  },'Plus')
 }
 function assign(project,member){
  const editing=Boolean(member)
  const info=editing?user(member.user):'<label>用户名或登录账号<input name="user" required autocomplete="off" maxlength="32" autofocus></label>'
  const form=editDialog(editing?'调整权限':'邀请成员',`
   <div class="tmScope">${icon('FolderOpen',18)}${user(project.name)}</div>
   ${info}
   <label>成员角色<select name="role">${optionsHTML(entries(roles).slice(1),member?.role||'viewer')}</select></label>
   <fieldset><legend>额外授权</legend><div class="tmChecks">${entries(grantNames).map(([k,v])=>`<label><input type="checkbox" name="${k}" ${member?.permissions[k]?'checked':''}>${v}</label>`).join('')}</div></fieldset>
   <label>访问截止时间（北京时间）<input name="expires" type="datetime-local" value="${esc((member?.expires||'').replace(' ','T'))}" min="${new Date(clock()+28860000).toISOString().slice(0,16)}"></label>
   <div class="tmProspect"><b>${icon('Eye',16)}授权预览</b><div id="tmGrants" aria-live="polite"></div><small>留空则长期有效，问卷保护设置仍然生效。</small></div>`,
   editing?'保存权限':'发送邀请',async data=>{
    const payload={project:project.id,role:data.get('role'),permissions:grants(),expires:data.get('expires').replace('T',' ')}
    if(editing){
     await call('update',{...payload,member:member.id})
     return
    }
    const result=await call('invite',{...payload,user:data.get('user').trim()})
    return async()=>{
     await navigate(href(project.id,'members'),'replace')
     if(view==='teams')toast('若账号有效，邀请将送达对方工作台')
    }
   },editing?'Check':'Send')
  const c=form.elements
  const grants=()=>Object.fromEntries(Object.keys(grantNames).map(k=>[k,c[k].checked]))
  const sync=()=>{
   for(const [child,parent] of [['publish','edit'],['individual','stats'],['text','stats'],['export','stats'],['ip','individual']]){
    c[child].disabled=!c[parent].checked
    if(c[child].disabled)c[child].checked=false
   }
   $('#tmGrants').innerHTML=grantList(grants())+'<small>'+expiry(c.expires.value.replace('T',' '))+'</small>'
  }
  form.onchange=e=>{
   if(e.target===c.role){
    for(const k of Object.keys(grantNames))c[k].checked=false
    c.edit.checked=c.role.value==='editor'
    c.stats.checked=c.role.value==='analyst'
   }
   sync()
  }
  sync()
 }
 function attach(project){
  const list=owned.filter(k=>!project.forms.some(f=>f.kind===k))
  if(!list.length){
   popup('加入问卷',empty('暂无可加入的问卷',createBtn))
   return
  }
  editDialog('加入问卷',`
   <label>选择问卷<select name="kind" data-raw>${optionsHTML(list.map(k=>[k,session.forms[k].title]))}</select></label>
   <div class="tmScope">${icon('UsersRound')}${user(project.name)}</div>
   <p>加入后，现有和后续成员可按项目权限访问此问卷。问卷所有者保持不变。</p>
   <div class="tmGrantReview">${project.members.filter(m=>m.state!=='expired').map(m=>`<div><b>${user(m.user)}</b> · <span>${roles[m.role]}</span>${grantList(m.permissions)}</div>`).join('')||'尚未邀请成员'}</div>`,
   '确认加入',async data=>{await call('attach',{project:project.id,kind:data.get('kind')})},'Plus')
 }
 function shareFilter(project,kind,names,projects){
  const choose=projects?`<label>团队项目<select name="project" data-raw>${optionsHTML(projects.map(p=>[p.id,p.name]))}</select></label>`:`<div class="tmScope">${icon('FolderOpen')}${user(project.name)}</div>`
  editDialog('共享筛选',choose+`<label>已保存方案<select name="filter" data-raw>${optionsHTML(names.map(name=>[name,name]))}</select></label>
   <p class="hint">仅共享客观题和日期条件，不复制答卷。成员查看和导出时按当前权限检查。</p>`,'共享到项目',async data=>{
    const id=project?.id||Number(data.get('project'))
    await call('share',{project:id,kind,name:data.get('filter')})
    if(project)return
    return ()=>toast('已共享筛选方案')
   },'Share2')
 }
 function shareControl(kind){
  const b=document.createElement('button')
  b.innerHTML=icon('Share2',15)+'共享到项目'
  b.id='tmShare'
  $('#saveFilter').after(b)
  b.onclick=async()=>{
   const name=$('#presets').value
   if(!name)return
   b.disabled=true
   try{
    const {projects}=await call('list')
    if(!b.isConnected)return
    const choices=projects.filter(p=>p.forms.some(f=>f.kind===kind&&f.permissions.stats&&!f.paused))
    if(!choices.length)return popup('共享筛选',empty('请先将问卷加入可查看统计的项目。',`<a class="primary" href="${href()}">团队项目</a>`))
    shareFilter(null,kind,[name],choices)
   }catch(e){if(b.isConnected)errorText(e)}
   finally{b.disabled=false}
  }
  return b
 }
 function inbox(data){
  if(!data||!data.notifications.length)return ''
  return `<section class="box tmInbox"><div class="spread"><h3>团队消息</h3><a href="${href()}" class="link">团队项目 ${icon('ChevronRight',16)}</a></div>${data.notifications.map(n=>{
   const invitation=data.invites.find(i=>i.project===n.project)
   const project=data.projects.find(p=>p.id===n.project)
   const url=invitation?href()+'&invite='+invitation.id:project&&n.kind?href(project.id,'discuss')+'&survey='+encodeURIComponent(n.kind):project?href(project.id,'activity'):href()
   return `<a class="opLine" data-inbox-id="${n.id}" data-team-notice data-team-event="${esc(n.event)}" data-team-task="${Number(['分派任务','完成任务','重开任务'].includes(n.event))}" data-seen="${Number(n.read)}" href="${esc(url)}">${icon(n.read?'Mail':'BellRing')}<span>${esc(n.event)}<small>${user(n.name)} · ${user(n.actor)} · ${esc(n.created)}</small></span>${n.read?'':badge('未读')}</a>`
  }).join('')}</section>`
 }
 function invitations(data){
  const desired=+params.get('invite')
  if(!data.invites.length&&!desired)return ''
  return `<div class="box tmInvites"><h3>${icon('Mail',18)}项目邀请</h3>${desired&&!data.invites.some(i=>i.id===desired)?'<p>此账号没有对应的待接受邀请。</p>':''}
   ${data.invites.map((i,index)=>`<article class="tmRow ${i.id===desired?'tmFocus':''}">
    <div><h3>${user(i.name)}</h3><small>${user(i.owner)} · <span>${roles[i.role]}</span> · ${expiry(i.expires)}</small>${grantList(i.permissions)}</div>
    <div class="btns"><button data-decline="${index}">拒绝邀请</button><button class="primary" data-accept="${index}">接受邀请</button></div>
   </article>`).join('')}</div>`
 }
 function home(data){
  work().innerHTML=heading('团队项目',`<button class="primary" id="tmCreate">${icon('Plus')}新建团队项目</button>`)+`<div class="tmHome">${invitations(data)}
   ${data.projects.length?`<div class="tmGrid">${data.projects.map(p=>`<a class="box tmTile" href="${href(p.id)}">
     <div class="tmHead"><span class="tmIcon">${icon('FolderOpen',22)}</span><span class="badge">${roles[p.role]}</span></div>
     <h2 data-raw>${esc(p.name)}</h2><small><span>所有者</span> · ${user(p.owner)}</small>
     <div class="tmTileFoot">${icon('Files',16)}<span>项目问卷</span> · ${p.forms.length}${icon('ArrowRight',17)}</div></a>`).join('')}</div>`:
    `<section class="box tmWelcome"><span class="tmIcon">${icon('UsersRound',32)}</span><h2>与团队一起管理问卷</h2><p>把问卷放入项目，按成员分配编辑、统计和导出权限。</p><button class="soft" id="tmStart">${icon('FolderOpen')}新建团队项目</button></section>`}
   </div>`
  $('#tmCreate').onclick=create
  if($('#tmStart'))$('#tmStart').onclick=create
  for(const action of ['accept','decline'])for(const b of $$('[data-'+action+']'))b.onclick=async()=>{
   const i=data.invites[+b.dataset[action]]
   b.disabled=true
   try{
    await call(action,{project:i.project,token:i.token})
    if(b.isConnected)navigate(href(action==='accept'?i.project:0),'replace')
   }catch(e){if(b.isConnected){b.disabled=false;errorText(e)}}
  }
 }
 function forms(p,body,owner){
  body.innerHTML=p.forms.length?p.forms.map((f,i)=>`
   <article class="tmRow tmForm">
    <div class="tmHead">${title(`<h3 data-raw>${esc(f.title)}</h3>${f.paused?'<small>问卷已暂停共享</small>':formTags(f)}`,['FileText','ChartColumnBig','ClipboardList','ListChecks'][i%4])}
     <div class="btns">
     ${!f.paused?`<a class="btn" data-tm-discuss href="${esc(href(p.id,'discuss')+'&survey='+encodeURIComponent(f.kind))}">讨论与任务</a><button data-preview-team="${i}">${icon('Eye',15)}预览</button>
      ${!preset(f.kind)&&f.permissions.edit?`<button data-history-team="${i}">${icon('FileClock',15)}修订历史</button>${f.editable?`<a class="btn" href="/create?edit=${esc(f.kind)}&project=${p.id}">${icon('SquarePen',15)}编辑草稿</a>`:''}`:''}
      ${f.permissions.stats?`<a class="primary" href="${esc(reportUrl(p.id,f.kind))}">${icon('ChartPie',15)}查看汇总</a><a class="btn" href="${esc(reportUrl(p.id,f.kind)+'&board=1')}">数据看板</a>`:''}`:''}
      ${owner&&!preset(f.kind)&&!f.noCopy&&!f.paused?`<button data-template-team="${i}">${f.template?'编辑分类':'存为模板'}</button>`:''}
      ${owner?`<button class="plain tmDetach" data-detach="${i}" title="移除问卷" aria-label="移除问卷">${icon('Trash2',16)}</button>`:''}</div>
    </div>
    ${!f.paused&&f.permissions.stats&&(f.filters?.length||f.presets?.length)?`<div class="tmFilters"><b>${icon('ListFilter',15)}共享筛选</b>
      ${(f.filters||[]).map((r,j)=>`<div><a class="link" href="${esc(reportUrl(p.id,f.kind,r.id))}">${user(r.name)}</a>${owner||r.author===session.user?`<button class="plain" data-unshare="${i}:${j}" aria-label="删除筛选">${icon('X',14)}</button>`:''}</div>`).join('')}
      ${f.presets?.length?`<button class="link" data-share-team="${i}">${icon('Plus',15)}共享到项目</button>`:''}</div>`:''}
   </article>`).join(''):empty(owner?'选择已发布的问卷加入项目。':'项目中还没有问卷')
  team117.forms(p,body,href)
  for(const b of $$('[data-template-team]'))b.onclick=()=>projects115.publish(p,p.forms[+b.dataset.templateTeam])
  for(const b of $$('[data-history-team]'))b.onclick=()=>window.revisionHistory(p.forms[+b.dataset.historyTeam].kind,p.id)
  for(const b of $$('[data-preview-team]'))b.onclick=async()=>{
   const f=p.forms[+b.dataset.previewTeam]
   b.disabled=true
   try{
    const schema=await call('preview',{project:p.id,kind:f.kind})
    if(!b.isConnected)return
    studioPreview({...schema,questions:qsOf(schema)})
    if(schema.noCopy){
     const stop=new AbortController()
     protectReport(stop.signal,modal.querySelector('.studioPair'))
     modal.addEventListener('close',()=>stop.abort(),{once:true})
    }
   }catch(e){if(b.isConnected)errorText(e)}
   finally{b.disabled=false}
  }
  for(const b of $$('[data-detach]'))b.onclick=()=>{
   const f=p.forms[+b.dataset.detach]
   ask('移除问卷',f.title,()=>call('detach',{project:p.id,kind:f.kind}))
  }
  for(const b of $$('[data-share-team]'))b.onclick=()=>{
   const f=p.forms[+b.dataset.shareTeam]
   shareFilter(p,f.kind,f.presets.map(x=>x.name))
  }
  for(const b of $$('[data-unshare]'))b.onclick=()=>{
   const [index,j]=b.dataset.unshare.split(':')
   const f=p.forms[index],r=f.filters[j]
   ask('删除筛选',r.name,()=>call('unshare',{project:p.id,kind:f.kind,filter:r.id}))
  }
 }
 function memberList(p,body,owner){
  const people=owner?p.members:[{role:p.role,permissions:p.permissions,user:session.user,state:'active',expires:p.expires}]
  body.innerHTML=`<div class="tmRow">${title(`<h3>${user(p.owner)}</h3><small>所有者</small>`,'ShieldUser')}</div>`+
   people.map((m,i)=>`<div class="tmRow">
    ${title(`<h3>${user(m.user)} <span class="badge ${m.state==='active'?'ok':''}">${members[m.state]}</span></h3>
     <small><span>${roles[m.role]}</span> · ${expiry(m.expires)}</small>${grantList(m.permissions)}`,m.state==='active'?'UserRoundCheck':'UserRound')}
    ${owner?`<div class="btns">
     ${m.state==='pending'?`<button class="soft" data-tm-link="${m.id}">${icon('Link2',16)}复制邀请链接</button>`:''}
     <button data-tm-edit="${i}">调整权限</button>
     <button class="plain tmDanger" data-tm-remove="${i}">${m.state==='pending'?'撤回邀请':'移除成员'}</button>
    </div>`:''}
   </div>`).join('')
  if(owner)team117.members(p,body)
  for(const b of $$('[data-tm-link]'))b.onclick=()=>copyLink(href()+'&invite='+b.dataset.tmLink)
  for(const b of $$('[data-tm-edit]'))b.onclick=()=>assign(p,p.members[+b.dataset.tmEdit])
  for(const b of $$('[data-tm-remove]'))b.onclick=()=>{
   const m=p.members[+b.dataset.tmRemove]
   ask(m.state==='pending'?'撤回邀请':'移除成员',m.user,()=>call('remove',{project:p.id,member:m.id}))
  }
 }
 function activity(p,body){team117.activity(p,body,href,call)}
 function render(data){
  const id=Number(params.get('project'))
  if(!id)return home(data)
  const p=data.projects.find(x=>x.id===id)
  const back=`<a class="link tmBack" href="${href()}">${icon('ArrowLeft',16)}团队项目</a>`
  if(!p){work().innerHTML=back+empty('无权访问此项目');return}
  const owner=p.role==='owner',tab=Object.hasOwn(labels,params.get('section'))?params.get('section'):'forms'
  const report=params.get('report')
  if(report){
   const f=p.forms.find(f=>f.kind===report&&f.permissions.stats&&!f.paused)
   work().innerHTML=`<a class="link tmBack" href="${href(p.id)}">${icon('ArrowLeft',16)}${user(p.name)}</a>`
   if(!f){work().insertAdjacentHTML('beforeend',empty('无权执行此操作'));return}
   if(params.get('board')==='1'){
    work().insertAdjacentHTML('beforeend','<div id="teamBoard"></div>')
    return briefsUI.mount($('#teamBoard'),{kind:report,project:id})
   }
   const filter=+params.get('filter')
   if(filter&&!f.filters.some(r=>r.id===filter)){work().insertAdjacentHTML('beforeend',empty('筛选方案已失效'));return}
   if(f.filters?.length){
    work().insertAdjacentHTML('beforeend',`<div class="tmReportFilter"><label>共享筛选<select id="tmFilter">
     <option value="">全部在线答卷</option>${f.filters.map(r=>`<option data-raw value="${r.id}" ${filter===r.id?'selected':''}>${esc(r.name)}</option>`).join('')}</select></label></div>`)
    $('#tmFilter').onchange=e=>navigate(reportUrl(p.id,report,+e.target.value))
   }
   work().insertAdjacentHTML('beforeend','<div id="tmReport"></div>')
   return sharedStatistics(null,{mount:$('#tmReport'),request:{project:id,kind:report,...filter?{filter}:{}}})
  }
  work().innerHTML=back+`<section class="box tmProject">
   <div class="tmHead">${title(`<h1 data-raw>${esc(p.name)}</h1><small><span>${roles[p.role]}</span> · ${expiry(p.expires)}</small>`,'FolderOpen')}
    <div class="btns"><button class="plain" id="tmRefresh" aria-label="刷新">${icon('RefreshCw',16)}</button>
    ${owner?`<button class="soft" id="tmInvite">${icon('UserPlus',16)}邀请成员</button><button class="primary" id="tmAttach">${icon('Plus',17)}加入问卷</button>`:''}</div>
   </div>
   <nav class="tmTabs">${entries(labels).map(([k,v])=>`<a href="${href(p.id,k)}" ${k===tab?'aria-current="page"':''}>${v}${k==='activity'||k==='discuss'||k==='templates'||k==='members'&&!owner?'':' <span>'+(k==='forms'?p.forms.length:p.members.length+1)+'</span>'}</a>`).join('')}</nav>
   <div id="tmPanel"></div></section>`
  $('#tmRefresh').onclick=()=>refreshView()
  if(owner){$('#tmInvite').onclick=()=>assign(p);$('#tmAttach').onclick=()=>attach(p)}
  ;({forms,templates:projects115.templates,members:memberList,discuss:(p,body,owner)=>team118.mount(p,body,owner,call,href),activity})[tab](p,$('#tmPanel'),owner)
 }
 return {render,inbox,shareControl}
})()

// These terms are registered alongside the other deferred UI language packs.
;(()=>{
 const terms=new Map([
  ["提交内容",["Post","投稿","게시","Publier","Publicar"]],
  ["讨论与任务",["Discussion & tasks","コメントとタスク","토론 및 작업","Discussion et tâches","Debate y tareas"]],
  ["发表评论",["Post a comment","コメント投稿","댓글 작성","Commenter","Comentar"]],
  ["分派任务",["Assign task","タスクを割り当てる","작업 할당","Attribuer une tâche","Asignar tarea"]],
  ["执行人",["Assignee","担当者","담당자","Responsable","Responsable"]],
  ["完成任务",["Complete task","完了にする","작업 완료","Terminer","Completar tarea"]],
  ["重开任务",["Reopen task","再開する","작업 다시 열기","Rouvrir","Reabrir tarea"]],
  ["全部动态",["All entries","すべての投稿","전체 활동","Toutes les entrées","Todas las entradas"]],
  ["仅评论",["Comments only","コメントのみ","댓글만","Commentaires","Solo comentarios"]],
  ["我的待办",["My open tasks","自分の未完了タスク","내 미완료 작업","Mes tâches en cours","Mis pendientes"]],
  ["待处理",["Open","未完了","대기 중","En attente","Pendiente"]],
  ["已完成",["Completed","完了","완료","Terminé","Completado"]],
  ["筛选",["Filter","絞り込み","필터","Filtrer","Filtrar"]],
  ["讨论内容",["Message","内容","내용","Message","Mensaje"]],
  ["写下讨论内容或工作要求",["Write a comment or describe a task","コメントや作業内容を入力","의견이나 업무 내용을 적어 주세요","Ajoutez un commentaire ou décrivez la tâche","Comenta o describe una tarea"]],
  ["项目成员可见，请勿填写答卷隐私信息。",["Visible to project members. Omit private response data.","メンバーに公開されます。回答者の個人情報を含めないでください。","프로젝트 구성원에게 공개됩니다. 개인 정보를 제외하세요.","Visible par les membres. Évitez les données personnelles.","Visible para el equipo. Omite datos privados."]],
  ["暂无相关讨论或任务",["No comments or tasks yet","該当する投稿はありません","해당 댓글이나 작업이 없습니다","Aucun commentaire ni tâche","Sin comentarios ni tareas"]],
  ["请输入 1 至 600 字的内容",["Enter 1–600 characters","1〜600字で入力してください","1~600자로 입력하세요","Saisissez 1 à 600 caractères","Introduce de 1 a 600 caracteres"]],
  ["请选择有效项目成员",["Choose an active member","有効なメンバーを選択","활성 구성원을 선택하세요","Choisissez un membre actif","Elige a un miembro activo"]],
  ["加载失败，请刷新重试",["Could not load. Refresh to retry.","再読み込みしてください","새로고침하세요","Actualisez la page","Actualiza la página"]],
  ["加载更多",["Load more","さらに読み込む","더 보기","Charger plus","Cargar más"]],
  ["搜索项目问卷",["Search project surveys","プロジェクト内を検索","프로젝트 설문 검색","Rechercher une enquête","Buscar encuestas"]],
  ["搜索项目成员",["Search members","メンバーを検索","구성원 검색","Rechercher un membre","Buscar miembros"]],
  ["全部状态",["All statuses","すべての状態","모든 상태","Tous les statuts","Todos los estados"]],
  ["定位问卷",["Locate survey","アンケートを表示","설문 찾기","Voir l’enquête","Localizar encuesta"]],
  ["查看动态",["View activity","履歴を表示","활동 보기","Voir l’activité","Ver actividad"]],
  ["搜索已加载的动态",["Search loaded activity","読込済み履歴を検索","불러온 활동 검색","Rechercher dans les activités chargées","Buscar en la actividad cargada"]],
  ["全部动态类型",["All event types","すべての種類","모든 활동 유형","Tous les types","Todos los tipos"]],
  ["加载更早的动态",["Load older activity","以前の履歴を読み込む","이전 활동 불러오기","Charger les activités précédentes","Cargar actividad anterior"]],
  ["没有匹配项",["No matches","一致する項目なし","일치 항목 없음","Aucun résultat","Sin coincidencias"]],
  ["仅显示我的动态",["Only your activity is shown","自分の履歴のみ表示","내 활동만 표시","Votre activité uniquement","Solo tu actividad"]],
  ["可编辑",["Can edit","編集可能","편집 가능","Modification","Edición"]],
  ["可导出",["Can export","出力可能","내보내기 가능","Export autorisé","Exportación habilitada"]],
  ["团队项目",["Team projects","チームプロジェクト","팀 프로젝트","Projets d’équipe","Proyectos de equipo"]],
  ["新建团队项目",["New project","新規プロジェクト","새 프로젝트","Nouveau projet","Nuevo proyecto"]],
  ["项目名称",["Project name","プロジェクト名","프로젝트 이름","Nom du projet","Nombre del proyecto"]],
  ["创建项目",["Create project","プロジェクトを作成","프로젝트 만들기","Créer le projet","Crear proyecto"]],
  ["创建后可加入已有问卷，再按需邀请成员。",["Add existing surveys and invite members after creation.","作成後に既存のアンケートを追加し、メンバーを招待できます。","생성 후 기존 설문을 추가하고 구성원을 초대할 수 있습니다.","Ajoutez vos questionnaires puis invitez des membres.","Después de crear el proyecto, añade encuestas e invita a miembros."]],
  ["与团队一起管理问卷",["Manage surveys with your team","チームでアンケートを管理","팀과 함께 설문 관리","Gérez vos enquêtes en équipe","Gestiona encuestas en equipo"]],
  ["把问卷放入项目，按成员分配编辑、统计和导出权限。",["Add surveys to a project and grant editing, reporting and export permissions to each member.","アンケートを追加し、編集・集計・出力の権限を個別に設定できます。","프로젝트에 설문을 추가하고 구성원별로 편집, 통계 및 내보내기 권한을 설정하세요.","Ajoutez des enquêtes et attribuez les droits de modification, d’analyse et d’export à chaque membre.","Añade encuestas al proyecto y asigna permisos de edición, análisis y exportación a cada miembro."]],
  ["所有者",["Owner","所有者","소유자","Propriétaire","Propietario"]],
  ["项目编辑",["Editor","編集者","편집자","Éditeur","Editor"]],
  ["分析员",["Analyst","分析担当","분석가","Analyste","Analista"]],
  ["只读成员",["Viewer","閲覧者","열람자","Lecteur","Lector"]],
  ["项目成员",["Members","メンバー","구성원","Membres","Miembros"]],
  ["项目问卷",["Surveys","アンケート","설문","Questionnaires","Encuestas"]],
  ["项目动态",["Activity","履歴","활동","Activité","Actividad"]],
  ["成员角色",["Member role","役割","구성원 역할","Rôle du membre","Rol del miembro"]],
  ["编辑草稿",["Edit draft","下書きを編集","초안 편집","Modifier le brouillon","Editar borrador"]],
  ["恢复草稿",["Restore draft","下書きを復元","초안 복원","Restaurer le brouillon","Restaurar borrador"]],
  ["编辑冲突",["Edit conflict","編集の競合","편집 충돌","Conflit de modification","Conflicto de edición"]],
  ["发布修改",["Publish changes","変更を公開","변경 사항 게시","Publier les modifications","Publicar cambios"]],
  ["查看汇总",["View summary","集計を表示","요약 보기","Voir la synthèse","Ver resumen"]],
  ["查看单份答卷",["View individual responses","個別の回答を表示","개별 응답 보기","Voir les réponses individuelles","Ver respuestas individuales"]],
  ["查看开放题原文",["Read written answers","自由記述を表示","서술형 응답 보기","Lire les réponses libres","Leer respuestas abiertas"]],
  ["查看 IP",["View IP addresses","IP アドレスを表示","IP 주소 보기","Voir les adresses IP","Ver direcciones IP"]],
  ["已加入",["Joined","参加済み","참여 중","Membre","Miembro"]],
  ["待接受",["Pending","招待中","수락 대기 중","En attente","Pendiente"]],
  ["邀请成员",["Invite member","メンバーを招待","구성원 초대","Inviter un membre","Invitar miembro"]],
  ["调整权限",["Edit permissions","権限を変更","권한 변경","Modifier les droits","Editar permisos"]],
  ["移除成员",["Remove member","メンバーを削除","구성원 삭제","Retirer le membre","Eliminar miembro"]],
  ["额外授权",["Permissions","権限設定","권한 설정","Autorisations","Permisos"]],
  ["访问截止时间（北京时间）",["Access expires (UTC+8)","有効期限（UTC+8）","접근 기한(UTC+8)","Fin de l’accès (UTC+8)","Fin del acceso (UTC+8)"]],
  ["授权预览",["Access preview","権限のプレビュー","권한 미리보기","Aperçu des droits","Vista previa de permisos"]],
  ["留空则长期有效，问卷保护设置仍然生效。",["Leave the date blank for no expiry. Survey restrictions still apply.","空欄なら無期限です。アンケートの制限は引き続き適用されます。","기한을 비워 두면 만료되지 않습니다. 설문 보호 설정은 계속 적용됩니다.","Sans date, l’accès est permanent. Les restrictions du questionnaire s’appliquent toujours.","Sin fecha, el acceso es indefinido. Se mantienen las restricciones de la encuesta."]],
  ["保存权限",["Save permissions","権限を保存","권한 저장","Enregistrer","Guardar permisos"]],
  ["发送邀请",["Send invitation","招待を送信","초대 보내기","Envoyer l’invitation","Enviar invitación"]],
  ["复制邀请链接",["Copy invitation link","招待リンクをコピー","초대 링크 복사","Copier le lien d’invitation","Copiar enlace de invitación"]],
  ["接受邀请",["Accept invitation","招待を承認","초대 수락","Accepter","Aceptar invitación"]],
  ["拒绝邀请",["Decline invitation","招待を辞退","초대 거절","Refuser","Rechazar invitación"]],
  ["撤回邀请",["Cancel invitation","招待を取り消す","초대 취소","Annuler l’invitation","Cancelar invitación"]],
  ["用户名或登录账号",["Username or sign-in ID","ユーザー名またはログインID","사용자 이름 또는 로그인 ID","Nom ou identifiant de connexion","Nombre de usuario o ID de acceso"]],
  ["若账号有效，邀请将送达对方工作台",["If the account is valid, the invitation will appear in their workspace.","有効なアカウントの場合、招待は相手のワークスペースに届きます。","유효한 계정이면 상대방의 워크스페이스로 초대가 전송됩니다.","Si le compte existe, l’invitation apparaîtra dans son espace.","Si la cuenta es válida, la invitación aparecerá en su espacio."]],
  ["尚未邀请成员",["No members invited","招待したメンバーはいません","초대한 구성원 없음","Aucun membre invité","No hay miembros invitados"]],
  ["加入问卷",["Add survey","アンケートを追加","설문 추가","Ajouter une enquête","Añadir encuesta"]],
  ["确认加入",["Confirm addition","追加を確認","추가 확인","Confirmer l’ajout","Confirmar"]],
  ["移除问卷",["Remove survey","アンケートを外す","설문 제외","Retirer l’enquête","Quitar encuesta"]],
  ["修订历史",["Revision history","変更履歴","변경 이력","Historique des versions","Historial de revisiones"]],
  ["暂无可加入的问卷",["No surveys available to add","追加できるアンケートがありません","추가 가능한 설문이 없습니다","Aucune enquête disponible","No hay encuestas disponibles"]],
  ["加入后，现有和后续成员可按项目权限访问此问卷。问卷所有者保持不变。",["Current and future members will have access according to their project permissions. Ownership stays unchanged.","現在と今後のメンバーが権限に応じてアクセスできます。所有者は変わりません。","현재 및 향후 구성원에게 권한에 따라 접근이 허용됩니다. 소유자는 변경되지 않습니다.","Les membres actuels et futurs y auront accès selon leurs droits. Le propriétaire reste le même.","Los miembros actuales y futuros tendrán acceso según sus permisos. No cambia el propietario."]],
  ["共享筛选",["Shared filters","共有フィルター","공유 필터","Filtres partagés","Filtros compartidos"]],
  ["删除筛选",["Remove filter","フィルターを削除","필터 삭제","Retirer le filtre","Quitar filtro"]],
  ["已共享筛选方案",["Filter shared","フィルターを共有しました","필터를 공유했습니다","Filtre partagé","Filtro compartido"]],
  ["共享到项目",["Share with project","プロジェクトで共有","프로젝트에 공유","Partager avec le projet","Compartir con el proyecto"]],
  ["仅共享客观题和日期条件，不复制答卷。成员查看和导出时按当前权限检查。",["Only choice, numeric and date filters are shared. Responses stay in place. Viewing and export permissions are checked each time.","選択・数値・日付の条件のみ共有し、回答は複製しません。閲覧・出力時に権限を確認します。","선택형, 숫자 및 날짜 조건만 공유하며 응답은 복사하지 않습니다. 조회하거나 내보낼 때마다 권한을 확인합니다.","Seuls les critères de choix, de nombres et de dates sont partagés. Les réponses ne sont pas copiées. Les droits sont vérifiés à chaque consultation et export.","Solo se comparten criterios de opción, número y fecha. No se copian respuestas. Los permisos se comprueban al consultar y exportar."]],
  ["请先将问卷加入可查看统计的项目。",["First add this survey to a project where you can view reports.","先に、集計権限のあるプロジェクトに追加してください。","먼저 통계를 볼 수 있는 프로젝트에 설문을 추가하세요.","Ajoutez d’abord cette enquête à un projet où vous pouvez consulter les rapports.","Añade la encuesta a un proyecto donde puedas ver estadísticas."]],
  ["团队消息",["Team notifications","チーム通知","팀 알림","Notifications de l’équipe","Avisos del equipo"]],
  ["项目邀请",["Project invitations","プロジェクトへの招待","프로젝트 초대","Invitations","Invitaciones"]],
  ["此账号没有对应的待接受邀请。",["No matching pending invitation for this account.","このアカウントに該当する招待はありません。","이 계정에 해당하는 초대가 없습니다.","Aucune invitation correspondante pour ce compte.","No hay invitaciones pendientes para esta cuenta."]],
  ["选择已发布的问卷加入项目。",["Add a published survey to this project.","公開済みのアンケートを追加してください。","게시한 설문을 프로젝트에 추가하세요.","Ajoutez une enquête publiée au projet.","Añade una encuesta publicada al proyecto."]],
  ["项目中还没有问卷",["No surveys in this project","アンケートはまだありません","프로젝트에 설문이 없습니다","Aucune enquête dans ce projet","Este proyecto aún no tiene encuestas"]],
  ["全部成员",["All members","すべてのメンバー","모든 구성원","Tous les membres","Todos los miembros"]],
  ["权限到期",["Access expired","権限が終了しました","권한 만료","Accès expiré","Acceso caducado"]],
  ["权限即将到期",["Access expiring soon","権限がまもなく終了します","권한 만료 예정","Accès bientôt expiré","Acceso a punto de caducar"]],
  ["导出统计",["Export summary","集計を出力","통계 내보내기","Exporter la synthèse","Exportar resumen"]],
  ["导出答卷",["Export responses","回答を出力","응답 내보내기","Exporter les réponses","Exportar respuestas"]],
  ["无权访问此项目",["You cannot access this project.","このプロジェクトにアクセスできません。","이 프로젝트에 접근할 수 없습니다.","Vous n’avez pas accès à ce projet.","No tienes acceso a este proyecto."]],
  ["无权执行此操作",["You do not have permission for this action.","この操作の権限がありません。","이 작업을 수행할 권한이 없습니다.","Vous n’avez pas les droits nécessaires.","No tienes permiso para esta operación."]],
  ["问卷已暂停共享",["Sharing is paused.","共有が停止されています。","공유가 중지되었습니다.","Partage suspendu.","Uso compartido en pausa."]],
  ["筛选方案已失效",["Filter no longer available.","このフィルターは利用できません。","사용할 수 없는 필터입니다.","Ce filtre n’est plus disponible.","Este filtro ya no está disponible."]],
  ["只支持按客观题和提交日期共享筛选",["Only choice, numeric and submission-date filters can be shared.","選択・数値・送信日の条件のみ共有できます。","선택형, 숫자 및 제출일 조건만 공유할 수 있습니다.","Seuls les filtres de choix, de nombres et de dates d’envoi peuvent être partagés.","Solo se pueden compartir filtros de opciones, números y fechas de envío."]],
  ["项目名称无效",["Invalid project name.","プロジェクト名が無効です。","잘못된 프로젝트 이름입니다.","Nom de projet incorrect.","Nombre de proyecto no válido."]],
  ["该账号已有邀请或已加入项目",["Account already invited or a member.","招待済みまたは参加済みです。","이미 초대했거나 참여 중입니다.","Compte déjà invité ou membre.","La cuenta ya está invitada o pertenece al proyecto."]],
  ["需要完整的用户名或登录账号",["Enter the full username or sign-in ID.","ユーザー名またはログインIDをすべて入力してください。","전체 사용자 이름 또는 로그인 ID를 입력하세요.","Saisissez le nom complet ou l’identifiant.","Escribe el usuario o ID de acceso completo."]],
  ["有效期必须晚于当前时间",["The expiry must be in the future.","期限は現在より後に設定してください。","현재 시각 이후로 설정하세요.","La date d’expiration doit être future.","La fecha de vencimiento debe ser futura."]],
  ["问卷已加入项目",["Survey already in this project.","追加済みのアンケートです。","이미 추가된 설문입니다.","Enquête déjà ajoutée.","La encuesta ya está en el proyecto."]],
  ["仅可添加自己发布的问卷",["Only surveys you published can be added.","自分で公開したものだけ追加できます。","직접 게시한 설문만 추가할 수 있습니다.","Vous pouvez uniquement ajouter vos propres enquêtes publiées.","Solo puedes añadir encuestas que hayas publicado tú."]],
  ["邀请已失效",["Invitation no longer valid.","この招待は無効です。","유효하지 않은 초대입니다.","Invitation invalide.","Invitación no válida."]],
  ["未授权导出这些信息",["Export not allowed for these fields.","この項目は出力できません。","이 정보는 내보낼 수 없습니다.","Export non autorisé pour ces champs.","No tienes permiso para exportar estos campos."]],
  ["找不到该份答卷",["Response not found.","回答が見つかりません。","응답을 찾을 수 없습니다.","Réponse introuvable.","Respuesta no encontrada."]]
 ])
 words(Object.fromEntries([...terms].map(([key,row])=>[key,row[0]])))
 jaWords(Object.fromEntries([...terms].map(([key,row])=>[key,row[1]])))
 const prior=window.extraText
 window.extraText=s=>terms.get(s)?.[['en-US','ja-JP','ko-KR','fr-FR','es-ES'].indexOf(document.documentElement.lang)]??prior?.(s)
})()
