'use strict';
const center118=(()=>{
 const modes=[['both','周报和月报'],['week','周报'],['month','月报'],['off','关闭']]
 const reportEvent=s=>s==='问卷周报已生成'||s==='问卷月报已生成'
 async function subscriptions(){
  popup('报告订阅',`<p class="hint">订阅只更改本人的站内提醒。生成周期由问卷发布者设置。</p>
   ${searchBox('搜索问卷或项目')}<div id="subList118" aria-live="polite">正在加载…</div>`)
  const list=$('#subList118'),query=modal.querySelector('.search input')
  let items
  try{items=(await api('subscriptions')).items}
  catch(err){if(list.isConnected)list.textContent=err.message;return}
  if(!list.isConnected)return
  list.innerHTML=items.map((r,i)=>`<div class="subRow118">
   <div><strong data-raw>${esc(r.title)}</strong><small><span data-raw>${esc(r.name)}</span> <span>生成周期</span> · <span>${modes.find(([v])=>v===r.schedule)?.[1]||'关闭'}</span></small></div>
   <select aria-label="报告订阅" data-sub="${i}">${optionsHTML(modes,r.cadence)}</select>
   ${!r.project?`<a class="link" href="${esc(reportLink(r.kind,'board'))}">前往看板设置</a>`:''}</div>`).join('')+'<p class="hint" hidden>没有匹配项</p>'
  for(const el of list.querySelectorAll('select'))el.onchange=async()=>{
   const r=items[+el.dataset.sub]
   el.disabled=true
   try{
    const result=await api('subscriptions',{kind:r.kind,project:r.project,cadence:el.value})
    r.cadence=result.cadence
    if(el.isConnected)toast('已保存')
   }catch(err){el.value=r.cadence;if(el.isConnected)errorText(err)}
   finally{el.disabled=false}
  }
  for(const link of list.querySelectorAll('a'))link.onclick=()=>modal.close()
  query.oninput=()=>{
   let found=false
   list.querySelectorAll('.subRow118').forEach((el,i)=>{
    el.hidden=!(items[i].title+' '+items[i].name).toLowerCase().includes(query.value.toLowerCase().trim())
    found||=!el.hidden
   })
   list.lastElementChild.hidden=found
  }
  query.oninput()
 }
 function inbox(rows,teams){
  const entries=[...document.querySelectorAll('[data-inbox-id]')]
  const messages=new Map(rows.map(r=>[String(r.id),r]))
  const notices=new Map((teams?.notifications||[]).map(n=>[String(n.id),n]))
  entries.forEach(a=>{
   const id=a.dataset.inboxId,team=a.hasAttribute('data-team-notice')
   const event=team?notices.get(id)?.event:messages.get(id)?.title
   a.dataset.category=reportEvent(event)?'reports':team?(a.dataset.teamTask==='1'?'task':'team'):'other'
   if(!team&&reportEvent(event)&&session.forms[messages.get(id).kind]?.owner)
    a.href=reportLink(messages.get(id).kind,'board')
  })
  const soon=$$('.inboxSoon118')
  const bar=$('#inboxTools118'),filter=bar.querySelector('select'),query=bar.querySelector('input'),unread=$('#onlyUnread')
  const apply=()=>{
   const active=unread.getAttribute('aria-pressed')==='true',term=query.value.toLowerCase().trim()
   let visible=0
   for(const a of entries){
    a.hidden=!!((active&&a.dataset.seen==='1')||(filter.value&&a.dataset.category!==filter.value)||!a.textContent.toLowerCase().includes(term))
    if(!a.hidden)visible++
   }
   for(const x of soon)x.hidden=!!(active||filter.value||term)
   for(const section of $$('.inbox118 .box'))section.hidden=![...section.querySelectorAll('[data-inbox-id],.inboxSoon118')].some(el=>!el.hidden)
   bar.querySelector('output').textContent=visible+' / '+entries.length
   $('#inboxEmpty118').hidden=visible>0||soon.some(el=>!el.hidden)
  }
  filter.onchange=query.oninput=apply
  unread.onclick=()=>{unread.setAttribute('aria-pressed',String(unread.getAttribute('aria-pressed')!=='true'));apply()}
  $('#clearInbox118').onclick=()=>{filter.value=query.value='';unread.setAttribute('aria-pressed','false');apply()}
  if($('#subscribe118'))$('#subscribe118').onclick=subscriptions
  apply()
 }
 function inboxTools(){
  return `<div id="inboxTools118" class="filters">${searchBox('搜索消息')}
   <select id="inboxFilter118" aria-label="消息类型">${optionsHTML([['','全部消息'],['reports','定期报告'],...(!platform?[['task','团队任务'],['team','团队消息']]:[]),['other','其他通知']],'')}</select>
   <button class="link" id="clearInbox118">清除筛选</button><output data-raw aria-live="polite"></output></div>
   <div id="inboxEmpty118" hidden>${empty('暂无匹配的消息')}</div>`
 }
 function metrics(){
  work().innerHTML=heading('运营数据',`<button id="metricsRefresh">${icon('RefreshCw',16)}刷新</button><button id="metricsExport" class="primary" disabled>${icon('Download',16)}导出 CSV</button>`)+
   `<section class="spread" id="metricsTop"><div class="pills">${[[7,'近 7 天'],[30,'近 30 天'],[90,'近 90 天'],[0,'全部']].map(([n,label])=>`<button data-span="${n}">${label}</button>`).join('')}</div><small data-raw></small></section>
    <div id="ops118" aria-live="polite"></div>`
  const root=$('#ops118'),download=$('#metricsExport'),top=$('#metricsTop')
  let days=30,seq=0
  const exportSeries=d=>{
   const label=document.documentElement.lang==='zh-CN'?'日期,答卷总数':'Date,Responses'
   const csv=[label,...d.series.map(([day,n])=>day+','+n)].join('\r\n')
   saveBlob(new Blob(['\uFEFF'+csv],{type:'text/csv;charset=utf-8'}),'responses-'+d.updated.slice(0,10)+'.csv')
  }
  async function load(span){
   const turn=++seq
   days=span
   download.disabled=true
   root.setAttribute('aria-busy','true')
   for(const b of top.querySelectorAll('button')){
    const active=+b.dataset.span===days
    b.setAttribute('aria-pressed',String(active));b.classList.toggle('selected',active)
   }
   try{
    const d=await api('metrics',{days})
    if(!root.isConnected||turn!==seq)return
    top.querySelector('small').textContent=d.updated+' UTC+8'
    download.disabled=!d.series.length
    download.onclick=()=>exportSeries(d)
    const peak=Math.max(1,...d.series.map(v=>v[1])),delta=d.total-d.previous
    const overview=[['普通用户',d.users,'UsersRound'],['问卷总数',d.forms,'Files'],['团队项目',d.projects,'UsersRound'],['已开启定期报告',d.reports,'FileClock']]
    const latest=d.series.at(-1)
    root.innerHTML=`<h3>平台现状</h3>${statCards(overview)}
     <div class="metrics118"><section class="box"><div class="spread"><h3>回收趋势</h3><output data-raw id="opsDay">${latest?esc(latest.join(' · ')):''}</output></div>
      <div class="metricTotal"><b>${d.total}</b>${d.previous==null?'':`<span>较上期</span><strong data-raw>${delta>0?'+':''}${delta}</strong>`}</div>
      ${latest?`<div class="opsScroll"><div class="opsBars" style="min-width:${d.series.length*9}px">${d.series.map(([day,n])=>`<button data-raw aria-label="${esc(day)} · ${n}"><i style="height:${100*n/peak}%"></i></button>`).join('')}</div></div>
      <div class="spread"><small data-raw>${esc(d.series[0][0])}</small><small data-raw>${esc(latest[0])}</small></div>`:empty('暂无回答')}</section>
     <section class="box"><h3>填写转化</h3><p class="hint">按首次打开时间统计访问记录，同一填写记录只计一次。</p>
      ${d.visits.map((n,i)=>`<div class="opsMeter"><span>${['打开问卷','开始填写','提交答卷'][i]}</span><b>${n}</b><small>${ratio(n,d.visits[0])}</small><i><em style="width:${100*n/(d.visits[0]||1)}%"></em></i></div>`).join('')}</section>
     <section class="box"><h3>问卷回收排行</h3>${d.top.map(({kind,n})=>`<a class="opsMeter" href="${esc(reportLink(kind))}"><span data-raw>${esc(session.forms[kind]?.title||kind)}</span><b>${n}</b><small>${ratio(n,d.total)}</small><i><em style="width:${100*n/d.top[0].n}%"></em></i></a>`).join('')||empty('暂无回答')}</section>
     <section class="box"><h3>运营待办</h3>${opLink('approval','ShieldCheck','权限审批',String(d.pending))}${opLink('cases','MessageSquare','反馈与举报',String(d.cases))}</section></div>`
    for(const btn of root.querySelectorAll('.opsBars button')){
     btn.onfocus=btn.onpointerenter=btn.onclick=()=>root.querySelector('output').textContent=btn.getAttribute('aria-label')
    }
   }catch(err){if(root.isConnected&&seq===turn){root.textContent=err.message;top.querySelector('small').textContent=''}}
   finally{if(seq===turn)root.removeAttribute('aria-busy')}
  }
  top.querySelectorAll('button').forEach(b=>b.onclick=()=>load(+b.dataset.span))
  $('#metricsRefresh').onclick=()=>load(days)
  return load(days)
 }
 return {inbox,inboxTools,subscriptions,metrics}
})()
