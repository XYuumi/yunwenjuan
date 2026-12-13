const palette=['#386bf2','#1cbeaa','#ffb34c','#9171f4','#ec7398','#56aeee','#74ba5b','#a4855e','#567395','#e8946a','#508cc3','#bc71c9']
const tint=i=>palette[i%palette.length]
let owned=[],requests=[],pending=0
const work=()=>$('#work')
const badge=s=>`<span class="badge ${['收集中','已通过','正常'].includes(s)?'ok':s==='待审核'?'pending':''}">${s}</span>`
const states={pending:'待审核',approved:'已通过',rejected:'已拒绝',revoked:'已撤销',expired:'已失效'}
const levelName=l=>l==='view'?'仅查看':'查看并导出'
const empty=(text,link='')=>`<div class="emptyBox">${icon('Inbox',34)}<p>${text}</p>${link}</div>`
const createBtn=`<a class="primary" href="/create">${icon('Plus')}创建问卷</a>`
const heading=(text,actions='')=>`<div class="spread heading"><h1>${text}</h1><div class="btns">${actions}</div></div>`
const statCards=items=>`<div class="kpis">${items.map(([name,n,ic],i)=>`<div class="box"><div class="spot" style="--color:${tint(i)}">${icon(ic,22)}</div><div><span>${name}</span><b>${esc(n)}</b></div></div>`).join('')}</div>`
const searchBox=placeholder=>`<div class="search">${icon('Search',16)}<input type="search" aria-label="${placeholder}" placeholder="${placeholder}"></div>`
const reportLink=(k,tab='stats')=>route('results',k)+'&tab='+tab
function workspace(next,sameDesk){
 owned=kinds.filter(k=>session.forms[k].owner&&(platform||!session.forms[k].trashed))
 requests=next.requests;pending=requests.filter(r=>r.state==='pending').length
 let navItems=[
 ['overview','LayoutDashboard',platform?'运营概览':'工作台'],
 ['forms','Files',platform?'全部问卷':'我的问卷'],
 ...(!platform?[['create','FilePlus2','创建问卷']]:[]),
 ['results','ChartPie','统计分析'],['records','Table2','答卷明细'],
 ['approval','ShieldCheck','权限审批'],...(platform?[['metrics','ChartBar','运营数据'],['users','UsersRound','用户管理'],['cases','MessageSquare','反馈与举报'],['journal','FileClock','操作日志'],['site','Monitor','网站设置'],['policy','SlidersHorizontal','平台策略'],['releases','FileClock','版本管理'],['health','Activity','系统维护']]:[['teams','UsersRound','团队项目'],['shared','Share2','与我共享'],['favorites','Star','模板收藏'],['trash','Trash2','回收站']]),
 ['inbox','Bell','消息中心'],['account','Settings','账号安全']]
 if(!navItems.some(x=>x[0]===view))view='overview'
 const name=platform?'平台管理员':esc(session.user),label=navItems.find(x=>x[0]===view)[2]
 document.title=label+' · '+site.name
 if(!sameDesk){
 document.body.className='desk '+(platform?'platform':'personal')
 $('header').innerHTML=`<aside><div class="logoRow">${logo}<span>${platform?'管理端':'工作台'}</span></div>
 <div class="sideLinks">${navItems.map(([k,ic,t])=>`${['overview','results','approval','site'].includes(k)?`<small>${k==='overview'?'工作空间':k==='results'?'数据中心':k==='site'?'系统管理':'管理与协作'}</small>`:''}<a data-view="${k}" class="${view===k?'current':''}" href="${k==='create'?'/create':route(k)}">${icon(ic,19)}${t}${k==='approval'&&pending?`<b>${pending}</b>`:''}</a>`).join('')}</div>
 <div class="sideBottom"><a href="/about">${icon('CircleHelp')}帮助中心</a><a href="/">${icon('ArrowLeft')}返回官网</a></div></aside><button class="veil" aria-label="关闭导航"></button>
 <div class="deskbar"><button class="plain" id="menu" aria-label="切换菜单">${icon('Menu',22)}</button><span>${platform?'管理后台':'我的空间'}</span>${icon('ChevronRight',14)}<b>${label}</b>
 <div class="account"><a href="${route('inbox')}" title="消息中心" class="bell">${icon('Bell',20)}${pending?'<i></i>':''}</a>
 <a href="${route('account')}" class="person"><strong>${platform?icon('ShieldCheck',19):esc(session.user.slice(0,1).toUpperCase())}</strong><span ${platform?"":"data-raw"}>${name}</span></a>
 <button id="logout" class="plain" aria-label="退出登录" title="退出登录">${icon('LogOut')}</button></div></div>`
 $('#logout').onclick=logout
 $('#menu').onclick=$('.veil').onclick=()=>document.body.classList.toggle('toggled')
 }else{
  $('.deskbar>b').textContent=label
  $('.bell').innerHTML=icon('Bell',20)+(pending?'<i></i>':'')
  const approvalLink=$('.sideLinks [data-view="approval"]')
  approvalLink.querySelector('b')?.remove()
  if(pending)approvalLink.insertAdjacentHTML('beforeend','<b>'+pending+'</b>')
 }
 $$('.sideLinks a').forEach(a=>{
  const active=a.dataset.view===view
  a.classList.toggle('current',active)
  if(active)a.setAttribute('aria-current','page')
  else a.removeAttribute('aria-current')
 })
 if(!work())main.innerHTML='<div id="work"></div>'
 augmentShell();const routes={...consoleRoutes,teams:()=>teamWorkspace.render(next.data),site:websiteSettings,overview:()=>dashboard(next.data||{}),forms:catalog,shared:()=>catalog(true),users:()=>userList(next.data),approval,account:()=>{account();return devicePanel()},create:()=>builder(next.data),results:()=>report(false,next),records:()=>report(true,next)}
 Promise.resolve(routes[view]()).catch(errorText)
}
// Daily keys are Beijing calendar dates. Fill empty periods before computing changes.
function recoverySeries(trends,keys,source,period,month){
 const daily=new Map()
 for(const k of keys)for(const origin of ['original','online']){
  if(source!=='both'&&source!==origin)continue
  for(const [date,n] of Object.entries(trends[k]?.[origin]||{})){
   if(!/^\d{4}-\d\d-\d\d$/.test(date))continue
   if(!daily.has(date))daily.set(date,{original:0,online:0})
   daily.get(date)[origin]+=n
  }
 }
 const dates=[...daily.keys()].sort()
 const today=opsDate()
 let first=period?opsDate(1-period):dates[0],last=period?today:dates.at(-1)
 if(month){
  first=month+'-01'
  const d=new Date(first+'T00:00:00Z')
  d.setUTCMonth(d.getUTCMonth()+1,0)
  last=month===today.slice(0,7)?today:d.toISOString().slice(0,10)
 }
 if(!first)return {rows:[],total:0}
 const span=(Date.parse(last)-Date.parse(first))/86400000+1
 const monthly=span>45
 const rows=[],byDate=new Map()
 const cursor=new Date(first+'T00:00:00Z')
 if(monthly)cursor.setUTCDate(1)
 while(cursor.getTime()<=Date.parse(last)){
  const key=cursor.toISOString().slice(0,monthly?7:10)
  const item={date:key,original:0,online:0,total:0}
  rows.push(item);byDate.set(key,item)
  if(monthly)cursor.setUTCMonth(cursor.getUTCMonth()+1)
  else cursor.setUTCDate(cursor.getUTCDate()+1)
 }
 let total=0
 for(const [date,v] of daily){
  if(date<first||date>last)continue
  const row=byDate.get(monthly?date.slice(0,7):date)
  row.original+=v.original;row.online+=v.online
  row.total+=v.original+v.online;total+=v.original+v.online
 }
 return {rows,total,monthly,first,last}
}
function recoveryDashboard(trends){
 const panel=$('.graphPanel'),stage=$('#trendStage'),info=$('#trendSummary'),source=$('#range')
 const num=n=>n.toLocaleString('zh-CN',{maximumFractionDigits:1})
 const label=s=>s.length===7?s.slice(0,4)+' 年 '+Number(s.slice(5))+' 月':s.replaceAll('-','.')
 const short=s=>s.length===7?Number(s.slice(5))+' 月':s.slice(5).replace('-','/')
 let period=0,month='',mode='line',series,selectedIndex=-1,geometry,locked=false
 const combined=()=>source&&!source.hidden&&source.value==='both'
 const sourceLabel=()=>source&&!source.hidden?source.selectedOptions[0].textContent:L('在线答卷','Online responses','オンライン回答')
 const previous=disposeView
 const observe=new ResizeObserver(()=>{if(stage.isConnected&&geometry?.width!==stage.clientWidth)draw()})
 const outside=e=>{if(!stage.contains(e.target))hide()}
 const leave=()=>{if(!locked)hide()}
 document.addEventListener('pointerdown',outside,true)
 disposeView=()=>{previous();observe.disconnect();document.removeEventListener('pointerdown',outside,true)}
 const delta=i=>i?series.rows[i].total-series.rows[i-1].total:null
 const change=i=>{
  const n=delta(i)
  if(n===null)return '—'
  return n===0?'持平':(n>0?'+':'−')+num(Math.abs(n))+' 份'
 }
 function update(){
  hide()
  const current=$('#trendForm')?.value
  const keys=current?[current]:owned
  if(source){
   source.hidden=!keys.some(k=>session.forms[k].original)
   if(source.hidden)source.value='both'
  }
  series=recoverySeries(trends,keys,source&&!source.hidden?source.value:'online',period,month)
  const {rows,total,monthly}=series
  const peak=rows.reduce((a,b)=>!a||a.total<b.total?b:a,null)
  const unit=monthly?'月':'日'
  info.innerHTML=`<div><span>期间回收</span><b>${num(total)}</b><small>份</small></div><div><span>${unit}均回收</span><b>${rows.length?num(total/rows.length):'—'}</b></div><div><span>${unit}回收峰值</span><b>${total?num(peak.total):'—'}</b>${total?`<small class="trendPeak">${short(peak.date)}</small>`:''}</div>`
  $('#trendDates').textContent=rows.length?(monthly?'按月':'按日')+' · '+series.first.replaceAll('-','.')+' – '+series.last.replaceAll('-','.'):'暂无回收记录'
  $('#trendDetails').disabled=!rows.length
  $('#monthBack').hidden=!month
  $('#monthBack').textContent=month?'‹ '+label(month)+'　返回总览':''
  for(const b of panel.querySelectorAll('[data-period]')){
   b.classList.toggle('active',!month&&period===+b.dataset.period)
   b.setAttribute('aria-pressed',!month&&period===+b.dataset.period)
  }
  for(const b of panel.querySelectorAll('[data-chart]'))b.setAttribute('aria-pressed',mode===b.dataset.chart)
  draw()
  if(!reducedMotion.matches&&stage.animate)stage.animate([{opacity:.55,transform:'translateY(3px)'},{opacity:1,transform:'none'}],{duration:185,easing:'ease-out'})
 }
 function draw(){
  const width=stage.clientWidth,height=stage.clientHeight
  if(!width||!height)return
  const {rows,total,monthly}=series
  const last=rows.length-1
  const focus=selectedIndex,keep=locked
  selectedIndex=-1
  if(!total){
   geometry=null;stage.tabIndex=-1
   stage.setAttribute('aria-label','暂无回收记录')
   stage.innerHTML=`<div class="trendEmpty">${icon('ChartNoAxesColumn',32)}<b>这段时间暂无答卷</b>${period||source&&source.value!=='both'||month||$('#trendForm')?.value?'<button class="link">查看全部来源与日期</button>':'<span>收到答卷后将在这里显示趋势</span>'}</div>`
   const all=stage.querySelector('button')
   if(all)all.onclick=()=>{period=0;if(source)source.value='both';month='';if($('#trendForm'))$('#trendForm').value='';update()}
   return
  }
  const peak=rows.reduce((max,d)=>Math.max(d.total,max),0)
  const base=Math.pow(10,Math.floor(Math.log10(peak/4)))
  const step=Math.max(1,Math.ceil(([1,1.5,2,2.5,3,4,5,6,8,10].find(v=>v*base>=peak/4)||10)*base))
  const max=step*4
  const yLabel=n=>n>=100000?num(n/10000)+'万':num(n)
  const left=Math.max(29,yLabel(max).length*7+12),right=width-(width<410?18:24),bottom=height-29,top=24
  const bar=mode==='bar',inset=bar?(right-left)/rows.length/2:4
  const x=i=>last===0?(left+right)/2:left+inset+(right-left-inset*2)*i/last
  const y=v=>bottom-(bottom-top)*v/max
  const pts=rows.map((d,i)=>[x(i),y(d.total)])
  const space=(right-left)/(last||1),sparse=space>47
  const stride=Math.max(1,Math.ceil((monthly&&rows[0].date.slice(0,4)!==rows[last].date.slice(0,4)?72:51)/space))
  const grid=Array.from({length:5},(_,i)=>`<path d="M${left} ${y(i*step)} H${right}" class="trendGrid" ${i?'stroke-dasharray="3 5"':''}/><text x="${left-10}" y="${y(i*step)+4}" text-anchor="end">${yLabel(i*step)}</text>`).join('')
  const tickLabels=rows.map(({date},i)=>{
   if(i!==last&&(i%stride||i>last-stride))return ''
   const title=monthly&&rows[0].date.slice(0,4)!==rows[last].date.slice(0,4)?date:short(date)
   return `<text x="${Math.max(left,Math.min(width-title.length*3.6,x(i)))}" y="${height-5}" text-anchor="middle">${title}</text>`
  }).join('')
  // Horizontal tangents at peaks keep the interpolation within observed limits.
  const slopes=pts.slice(1).map((p,i)=>p[1]-pts[i][1])
  const tangent=i=>{
   const a=slopes[i-1],b=slopes[i]
   if(i===0)return b
   if(i===last)return a
   return a*b<=0?0:2*a*b/(a+b)
  }
  const d=pts.reduce((path,[px,py],i)=>{
   if(!i)return `M${px} ${py}`
   const [x0,y0]=pts[i-1],dx=(px-x0)/3
   return path+` C${x0+dx},${y0+tangent(i-1)/3} ${px-dx},${py-tangent(i)/3} ${px},${py}`
  },'')
  const bw=Math.max(1,Math.min(42,(right-left)/rows.length*.55))
  const bars=pts.map(([px,py])=>`<rect x="${px-bw/2}" y="${py}" width="${bw}" height="${bottom-py}" rx="${Math.min(5,bw/4)}" fill="url(#barInk)"/>`).join('')
  const line=`<path d="${d} L${x(last)},${bottom} H${x(0)}Z" fill="url(#trendInk)"/><path d="${d}" fill="none" stroke="#3065f4" stroke-width="2.9" stroke-linecap="round" stroke-linejoin="round"/>`
  const dots=pts.map(([px,py],i)=>`${!bar&&(sparse||!last)?`<circle cx="${px}" cy="${py}" r="4" stroke="#3065f4" stroke-width="2.4" fill="white"/>`:''}${sparse?`<text class="trendValue" x="${Math.min(width-4-num(rows[i].total).length*3.8,px)}" y="${py-11}" text-anchor="middle">${num(rows[i].total)}</text>`:''}`).join('')
  stage.tabIndex=0
  stage.setAttribute('aria-label',(monthly?'每月':'每日')+'回收趋势，使用左右方向键查看数据'+(monthly?'，按回车查看当月明细':''))
  stage.innerHTML=`<svg viewBox="0 0 ${width} ${height}" aria-hidden="true">
  <defs><linearGradient id="trendInk" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#5484ff" stop-opacity=".28"/><stop offset="1" stop-color="#5484ff" stop-opacity=".015"/></linearGradient>
  <linearGradient id="barInk" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#3265f2"/><stop offset="1" stop-color="#83b5ff"/></linearGradient></defs>
  ${grid}${tickLabels}${bar?bars:line}${dots}
  <g id="trendCursor" visibility="hidden"><path stroke="#6a91fc" stroke-width="1.3" stroke-dasharray="4 3"/><path stroke="#7da4ee" stroke-opacity=".65" stroke-dasharray="3 4"/>
  <g><circle r="11" fill="#3569f3" opacity=".16"/><circle r="5.5" fill="#3265f2" stroke="#fff" stroke-width="2.4"/></g></g>
  </svg><div class="trendTip" hidden></div>`
  geometry={width,height,left,bottom,top,pts,tip:stage.querySelector('.trendTip'),cursor:stage.querySelector('#trendCursor')}
  if(focus>=0&&focus<=last){show(focus);locked=keep}
 }
 function show(i){
  if(!geometry||i===selectedIndex)return
  const {pts,left,bottom,top,width,tip,cursor}=geometry
  const [x,y]=pts[i],r=series.rows[i]
  selectedIndex=i
  cursor.setAttribute('visibility','visible')
  cursor.children[0].setAttribute('d',`M${x} ${top-6}V${bottom}`)
  cursor.children[1].setAttribute('d',`M${left} ${y}H${x}`)
  cursor.children[2].setAttribute('transform',`translate(${x} ${y})`)
  tip.innerHTML=`<b>${label(r.date)}</b><div><i></i>${combined()?'回收合计':sourceLabel()}<strong>${num(r.total)} 份</strong></div>
   ${combined()?`<div>原始问卷<span>${num(r.original)}</span></div><div>在线新增<span>${num(r.online)}</span></div>`:''}
   ${i?`<div class="tipDiff">较上${series.monthly?'月':'日'}<span>${change(i)}</span></div>`:''}`
  tip.hidden=false
  const w=tip.offsetWidth,h=tip.offsetHeight
  const offset=x+w+16<=width?x+15:x-w-15
  tip.style.left=Math.max(0,Math.min(offset,width-w))+'px'
  tip.style.top=Math.max(0,Math.min(y-h/2,bottom-h))+'px'
  if(width<375&&x<w+14&&x+w+14>width)tip.style.top=(y>bottom*.58?-28:bottom-h+14)+'px'
  $('#trendLive').textContent=label(r.date)+'，'+r.total+' 份，较上一期 '+change(i)
 }
 function hide(){
  locked=false;selectedIndex=-1
  if(!geometry)return
  geometry.cursor.setAttribute('visibility','hidden')
  geometry.tip.hidden=true
 }
 function track(e){
  if(!geometry)return
  const {pts}=geometry,last=pts.length-1
  const rect=stage.getBoundingClientRect()
  const offset=(e.clientX-rect.left)*geometry.width/rect.width-pts[0][0]
  show(last?Math.max(0,Math.min(last,Math.round(offset*last/(pts[last][0]-pts[0][0])))):0)
 }
 stage.onpointermove=e=>{if(e.pointerType!=='mouse'||!locked)track(e)}
 stage.onpointerdown=e=>{if(e.pointerType!=='mouse'&&geometry){track(e);locked=true}}
 stage.onpointerleave=leave
 stage.onpointercancel=hide
 stage.onblur=hide
 stage.onclick=e=>{
  if(!geometry||e.pointerType==='touch'||e.pointerType==='pen'||e.sourceCapabilities?.firesTouchEvents)return
  if(locked){
   const old=selectedIndex
   track(e)
   if(selectedIndex===old)hide()
  }else{track(e);locked=true}
 }
 stage.onkeydown=e=>{
  if(!geometry)return
  const end=series.rows.length-1
  if(e.key==='Escape')return hide()
  if(e.key==='Enter'&&series.monthly&&selectedIndex>=0){e.preventDefault();drill(selectedIndex);return}
  const keys={Home:0,End:end,ArrowLeft:selectedIndex<0?end:Math.max(0,selectedIndex-1),ArrowRight:Math.min(end,selectedIndex+1)}
  if(!Object.hasOwn(keys,e.key))return
  e.preventDefault();locked=true;show(keys[e.key])
 }
 function drill(i){
  month=series.rows[i].date
  if(modal.open)modal.close()
  update()
 }
 $('#trendDetails').onclick=()=>{
  const {rows,total,monthly}=series
  const unit=monthly?'月':'日'
  popup('回收明细',`<div class="trendSheet"><p>${sourceLabel()} · ${num(total)} 份 · 按${unit}汇总</p><div id="trendPage"></div></div>`)
  modal.classList.add('trendDialog')
  const size=8
  function tab(n){
   const start=n*size
   $('#trendPage').innerHTML=`<table><thead><tr><th>日期</th><th>回收量</th><th>较上${unit}</th><th>占比</th></tr></thead><tbody>
   ${rows.slice(start,start+size).map((d,j)=>`<tr><td>${monthly?`<button class="link" data-month="${start+j}" title="查看每日数据">${d.date} ${icon('ChevronRight',14)}</button>`:d.date}</td><td>${num(d.total)}</td><td>${change(start+j)}</td><td>${total?num(100*d.total/total)+'%':'—'}</td></tr>`).join('')}</tbody></table>
   <div class="trendFoot"><small>${monthly?'选择月份查看每日趋势':'共 '+rows.length+' 天'}</small>${rows.length>size?`<div class="btns"><button id="tPrev" aria-label="上一页" ${n?'':'disabled'}>${icon('ChevronLeft',16)}</button>${n+1}/${Math.ceil(rows.length/size)}<button id="tNext" aria-label="下一页" ${start+size<rows.length?'':'disabled'}>${icon('ChevronRight',16)}</button></div>`:''}</div>`
   if($('#tPrev')){$('#tPrev').onclick=()=>tab(n-1);$('#tNext').onclick=()=>tab(n+1)}
   $$('[data-month]').forEach(b=>b.onclick=()=>drill(+b.dataset.month))
  }
  tab(0)
 }
 $('#monthBack').onclick=()=>{month='';update()}
 if(source)source.onchange=update
 if($('#trendForm'))$('#trendForm').onchange=update
 panel.querySelectorAll('[data-period]').forEach(b=>b.onclick=()=>{month='';period=+b.dataset.period;update()})
 panel.querySelectorAll('[data-chart]').forEach(b=>b.onclick=()=>{mode=b.dataset.chart;update()})
 update();observe.observe(stage)
}
function ringBackground(values,colors=palette){
 // Do not send zero-width slices or a single full turn to WebKit's gradient renderer.
 const sum=values.reduce((a,b)=>a+b,0)
 if(!sum)return '#e6ebf5'
 const stops=[]
 let count=0
 values.forEach((v,i)=>{
  if(!v)return
  const color=colors[i%colors.length],start=count
  count+=v
  stops.push(color+' '+start*100/sum+'% '+count*100/sum+'%')
 })
 if(stops.length===1)return colors[values.findIndex(Boolean)%colors.length]
 return 'conic-gradient('+stops.join(',')+')'
}
function ring(values,total,label){
 const fill=ringBackground(values)
 return `<div class="ring" style="background:${fill}"><div><b>${total}</b><span>${label}</span></div></div>`
}
function listForms(keys,shared=false){
 $('#formList').innerHTML=keys.length?`<div class="formRows">${keys.map((k,i)=>{
  const f=session.forms[k]
  return `<article class="formRow">${platform&&view==='forms'?`<input type="checkbox" class="batchPick" aria-label="选择问卷" aria-describedby="form-label-${i}" value="${k}">`:''}<div class="spot" style="--color:${tint(i)}">${icon('FileText',22)}</div><div class="formName"><div><a id="form-label-${i}" href="${reportLink(k)}" data-raw>${titles[k]}</a> ${badge(shared?states[f.request?.state]||'已授权':statusOf(f))}</div>
  <p>${f.author?'发布者 '+esc(f.author)+'　·　':''}${f.total?f.total+' 题　·　':''}${f.deadline?'截止 '+fmt(f.deadline):'不限期'}</p>${!platform&&f.owner?studioMeta(k):''}</div>
  <div class="rowCount">${f.access?`<b>${f.original+f.online}</b> 份答卷<a href="${reportLink(k,'records')}">查看明细</a>`:''}</div>
  <div class="btns"><a class="btn soft" href="${reportLink(k)}">${icon('ChartColumnBig',16)}${f.access?'统计分析':'申请查看'}</a>
  ${f.owner?`<button title="分享链接及二维码" data-share="${k}">${icon('Share2',16)}分享</button><button class="rowSecondary" title="多语言" data-locale="${k}"><svg width="17" height="17" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/></svg>多语言</button><button class="rowSecondary" title="权限" data-permissions="${k}">${icon('ShieldCheck',16)}权限</button>`:''}
  ${!platform&&f.owner?studioMore(k):platform&&f.owner?`<button class="rowSecondary" data-control="${k}" title="收集设置">${icon('Settings2',17)}设置</button><button data-manage="${k}" aria-label="更多操作">更多</button>`:''}</div></article>`
 }).join('')}</div>`:empty(shared?'暂无共享问卷':'暂无匹配的问卷',shared||platform?'':createBtn)
 if(!platform&&!shared)bindStudioRows()
 // Reuse the same actions in compact cards and in the mobile sheet.
 for(const button of $$('#formList :is([data-manage],[data-organize])')){
  const organize=button.onclick,k=button.dataset.manage||button.dataset.organize
  button.onclick=()=>{
   if(organize){
    organize()
    $('#studioFolders').innerHTML=organize118.names('folder').map(name=>`<option value="${esc(name)}"></option>`).join('')
   }
   else popup('管理问卷',`<h3 data-raw>${titles[k]}</h3><div class="btns">${view==='forms'?`<button data-transfer="${k}">${icon('UserRoundCheck',17)}转交问卷</button>`:''}</div>`)
   const group=modal.querySelector('.btns')
   group.classList.add('formManage')
   const transfer=group.querySelector('[data-transfer]')
   if(transfer)transfer.onclick=()=>transferForm(k)
   const fragment=document.createDocumentFragment()
   for(const action of button.closest('.formRow').querySelectorAll('.rowSecondary')){
    if(!organize||!action.offsetWidth){
     const copy=action.cloneNode(true)
     copy.classList.remove('rowSecondary')
     copy.onclick=()=>action.click()
     fragment.append(copy)
    }
   }
   group.prepend(fragment)
  }
 }
 $$('[data-control]').forEach(b=>b.onclick=()=>control(b.dataset.control))
 $$('[data-share]').forEach(b=>b.onclick=()=>share(b.dataset.share))
 $$('[data-permissions]').forEach(b=>b.onclick=()=>permissionPanel(b.dataset.permissions))
 $$('[data-locale]').forEach(b=>b.onclick=()=>editLocales(b.dataset.locale))
}
function catalog(shared=false){
 const memoryKey='list:'+session.user+':'+location.href
 const keys=shared?kinds.filter(k=>!session.forms[k].owner&&session.forms[k].request):params.has('due')?soonKeys():owned
 work().innerHTML=heading(shared?'与我共享':platform?'全部问卷':'我的问卷',shared?'<button id="requestLink">申请访问</button>':platform?'':createBtn)+`<section class="box"><div class="filters">${searchBox('搜索问卷名称或发布者')}<select id="filter" aria-label="状态">${optionsHTML(['全部状态',...(shared?Object.values(states):['收集中','未开放','已暂停','已过期','已满额',...(platform?['回收站']:[])])].map(v=>[v,v]))}</select>
 <select id="order" aria-label="排序"><option>最新发布</option><option>答卷最多</option></select></div>${platform?batchBar():!shared?studioToolbar():''}<div id="formList"></div></section>`
 let organizer
 function refresh(){
  const x=$('.search input').value.trim().toLowerCase(),s=$('#filter').value
  let items=keys.filter(k=>{const f=session.forms[k];return (organizer?organize118.match(k,x):(f.title+(f.author||'')).toLowerCase().includes(x))&&(s==='全部状态'||s===(shared?states[f.request?.state]:statusOf(f)))})
  if($('#order').selectedIndex)items.sort((a,b)=>(session.forms[b].online+session.forms[b].original)-(session.forms[a].online+session.forms[a].original))
  try{sessionStorage.setItem(memoryKey,JSON.stringify([$('.search input').value,$('#filter').value,$('#order').selectedIndex,$('#studioFolder')?.value,$('#studioTag')?.value]))}catch{}
  const visible=platform||shared?items:studioFilter(items)
  listForms(visible,shared)
  organizer?.rows(visible)
  if(platform)syncBatch()
  const changed=x||s!=='全部状态'||$('#studioFolder')?.value||$('#studioTag')?.value
  if(changed){
   const reset=document.createElement('button')
   reset.className='link resetList'
   reset.textContent=L('清除筛选','Reset filters','絞り込みを解除')
   reset.onclick=()=>{
    $('.search input').value=''
    for(const id of ['#filter','#studioFolder','#studioTag'])if($(id))$(id).selectedIndex=0
    refresh()
    $('.search input').focus()
   }
   $('#formList .emptyBox')?.append(reset)
   if(!reset.isConnected)$('#formList').prepend(reset)
  }
 }
 if(platform)bindBatch()
 else if(!shared){bindStudioToolbar(refresh);organizer=organize118.mount(refresh)}
 try{
  const saved=JSON.parse(sessionStorage.getItem(memoryKey))
  if(Array.isArray(saved)){
   $('.search input').value=saved[0]||''
   for(const [index,id] of [[1,'#filter'],[3,'#studioFolder'],[4,'#studioTag']]){
    const field=$(id)
    if(field&&[...field.options].some(option=>option.value===saved[index]))field.value=saved[index]
   }
   $('#order').selectedIndex=saved[2]===1?1:0
  }
 }catch{}
 if(params.has('due'))$('.filters').insertAdjacentHTML('beforeend',`<a class="link" href="${route('forms')}">3 天内截止 ×</a>`)
 if(params.has('state'))$('#filter').value=params.get('state')
 if(params.has('author'))$('.search input').value=params.get('author')
 if(shared)$('#requestLink').onclick=()=>openLink(true)
 $('.search input').oninput=$('#filter').onchange=$('#order').onchange=refresh;refresh()
}
function control(k){
 const f=session.forms[k]
 popup('收集设置',`<p data-raw>${titles[k]}</p><form id="control"><details class="guardDetails"><summary>问卷权限设置</summary>${guardControls(f)}</details>
 <label>收集状态<select name="paused"><option value="0">开放收集</option><option value="1" ${f.paused?'selected':''}>暂停收集</option></select></label>
 ${scheduleFields(f)}<label>截止时间（北京时间）<input type="datetime-local" name="deadline" value="${f.deadline}" min="2020-01-01T00:00" max="9999-12-31T23:59"></label>
 <button type="button" class="link" id="clear">清除期限</button>
 <label>在线答卷上限（0 表示不限）<input type="number" name="quota" min="0" max="1000000" required value="${f.quota}"></label>
 <button class="primary wide">保存设置</button></form><div class="btns endlinks"><a href="/${k}" target="_blank">打开问卷</a>
 <a href="${reportLink(k,'records')}">答卷明细</a>
 ${!platform&&!preset(k)?`${!f.online?`<a href="/create?edit=${k}">编辑题目</a>`:''}<a href="/create?copy=${k}">复制问卷</a>`:''}</div>`)
 bindGuards($('#control'))
 $('#clear').onclick=()=>$('#control').elements.deadline.value=''
 $('#control').onsubmit=async e=>{
  e.preventDefault()
  const v=Object.fromEntries(new FormData(e.target))
  try{await api('admin/deadline',{kind:k,deadline:v.deadline,quota:+v.quota,paused:v.paused==='1',...readSchedule(e.target),...readGuards(e.target,f)});refreshView()}catch(e){errorText(e)}
 }
}
function approval(){
 work().innerHTML=heading('权限审批','<button id="refresh">'+icon('RefreshCw',16)+'刷新</button>')+`<section class="box"><div class="filters">${searchBox('搜索申请账号或问卷')}<select id="filter" aria-label="审批状态">${optionsHTML(['全部状态',...Object.values(states)].map(v=>[v,v]))}</select></div><div id="queue"></div></section>`
 $('#refresh').onclick=()=>refreshView()
 function show(){
  let list=requests.filter(r=>($('#filter').selectedIndex===0||$('#filter').value===states[r.state])&&(r.name+session.forms[r.kind]?.title).includes($('.search input').value.trim()))
  $('#queue').innerHTML=list.length?list.map(r=>`<div class="request"><div><b data-raw>${esc(r.name)}</b>　${badge(states[r.state])}<p>${titles[r.kind]||'问卷'} · ${levelName(r.level)}<br><span data-raw>${esc(r.reason)}</span></p><span>${r.created}${r.until?'　到期 '+esc(fmt(r.until)):''}${r.note?'　<span data-raw>'+esc(r.note)+'</span>':''}</span></div><div class="btns">${r.state==='pending'?`<button data-id="${r.id}" data-do="rejected">拒绝</button><button class="primary" data-id="${r.id}" data-do="approved">通过</button>`:r.state==='approved'?`<button data-id="${r.id}" data-do="revoked">撤销权限</button>`:''}</div></div>`).join(''):empty('暂无匹配的申请')
  $$('[data-do]').forEach(b=>b.onclick=async()=>{
   decideRequest(+b.dataset.id,b.dataset.do)
  })
 }
 $('.search input').oninput=$('#filter').onchange=show;show()
}
words({
 '重置用户密码':'Reset user password','管理员当前密码':'Current admin password','用户新密码':'New user password','再次输入新密码':'Confirm new password','确认重置密码':'Reset password',
 '所有设备将退出登录，账号状态保持不变。请通过安全渠道告知用户新密码。':'All sessions will end. The account status stays unchanged. Share the new password securely.',
 '请核对管理员密码':'Check your admin password','新密码须为 8 至 128 位，不能全为空格':'Use 8–128 characters, not just spaces','两次输入的新密码不一致':'New passwords do not match',
 '请勿使用管理员密码作为用户密码':'Choose a password different from the admin password','账号或密码已变更，请刷新用户列表':'Account or password changed. Refresh the user list.','新密码不能与原密码相同':'Choose a password different from the previous one',
 '重置用户密码验证失败':'Admin verification failed during reset','管理员已重置你的密码，请在账号安全中修改密码。':'An admin reset your password. Change it in Account security.'
})
jaWords({
 '重置用户密码':'ユーザーのパスワードを再設定','管理员当前密码':'管理者の現在のパスワード','用户新密码':'ユーザーの新しいパスワード','再次输入新密码':'新しいパスワード（確認）','确认重置密码':'パスワードを再設定',
 '所有设备将退出登录，账号状态保持不变。请通过安全渠道告知用户新密码。':'すべての端末からログアウトされます。アカウントの状態は変わりません。安全な方法で新しいパスワードを伝えてください。',
 '请核对管理员密码':'管理者パスワードをご確認ください','新密码须为 8 至 128 位，不能全为空格':'空白のみを除く8～128文字で入力してください','两次输入的新密码不一致':'新しいパスワードが一致しません',
 '请勿使用管理员密码作为用户密码':'管理者とは異なるパスワードを指定してください','账号或密码已变更，请刷新用户列表':'アカウントまたはパスワードが変更されました。一覧を更新してください。','新密码不能与原密码相同':'以前とは異なるパスワードを指定してください',
 '重置用户密码验证失败':'再設定時の管理者認証に失敗','管理员已重置你的密码，请在账号安全中修改密码。':'管理者がパスワードを再設定しました。アカウントのセキュリティで変更してください。'
})
function resetUserPassword(u){
 opDialog('重置用户密码',`<div class="spread"><b data-raw>${esc(u.name)}${u.loginHint?' · '+esc(u.loginHint):''}</b>${badge(u.disabled?'已停用':'正常')}</div>
 <p>所有设备将退出登录，账号状态保持不变。请通过安全渠道告知用户新密码。</p>
 ${passwordInput('adminPassword','管理员当前密码')}${passwordInput('password','用户新密码',true)}${passwordInput('confirm','再次输入新密码',true)}`,async v=>{
  if(v.password!==v.confirm)throw new Error('两次输入的新密码不一致')
  if(v.password===v.adminPassword)throw new Error('请勿使用管理员密码作为用户密码')
  await api('user-password',{name:u.name,resetTag:u.resetTag,...v})
  if(!modal.open||!form.isConnected)return false
 },'确认重置密码')
 const form=$('#opDialog')
 modal.addEventListener('close',()=>form.reset(),{once:true})
 form.elements.adminPassword.focus()
}
function userList(users){
 const blocked=users.filter(u=>u.disabled).length
 work().innerHTML=heading('用户管理',`<a href="${route('policy')}" class="btn">${icon('Settings2',16)}注册策略</a>`)+`<section class="box"><div class="filters">${searchBox('搜索用户名、账号或手机号')}<select aria-label="用户状态" id="uState"><option>全部账号 · ${users.length}</option><option>正常 · ${users.length-blocked}</option><option>已停用 · ${blocked}</option></select><select aria-label="用户排序" id="uSort"><option>最近注册</option><option>最近登录</option><option>发布最多</option><option>答卷最多</option></select></div><div id="users"></div></section>`
 let pageIndex=0,match='',lookup=0
 const input=$('.search input')
 const stored=history.state?.userList
 if(stored){
  $('#uState').selectedIndex=stored.filter
  $('#uSort').selectedIndex=stored.sort
  pageIndex=stored.page
 }
 function show(){
  const query=input.value.trim().toLowerCase()
  const filter=$('#uState').selectedIndex,sort=$('#uSort').selectedIndex
  const list=users.filter(u=>(u.name===match||u.name.toLowerCase().includes(query)||u.loginHint?.toLowerCase().includes(query))&&(!filter||filter===u.disabled+1))
  if(sort)list.sort((a,b)=>sort===1?(b.lastLogin||'').localeCompare(a.lastLogin||''):sort===2?b.forms-a.forms:b.responses-a.responses)
  pageIndex=Math.min(pageIndex,Math.max(0,Math.ceil(list.length/20)-1))
  // Preserve page and sort on back, without persisting account search text.
  history.replaceState({...history.state,userList:{filter,sort,page:query?0:pageIndex}},'')
  const part=list.slice(pageIndex*20,pageIndex*20+20)
  $('#users').innerHTML=list.length?`<div class="usrLine usrHead"><span>用户 / 登录账号</span><span>账号状态</span><span>问卷 / 答卷</span><span>最近登录 / 注册时间</span><span>管理操作</span></div>`+part.map((u,i)=>`<div class="usrLine"><div class="usrTitle"><strong>${esc(u.name.slice(0,1).toUpperCase())}</strong><div><b data-raw>${esc(u.name)}</b><small class="userLogin"><span>账号</span> <bdi data-raw>${esc(u.loginHint||u.name)}</bdi></small></div></div><div>${badge(u.disabled?'已停用':'正常')}<small class="usrSub">${u.devices} 个有效会话</small></div><div>${u.forms} 份问卷　${u.responses} 份答卷</div><time>${esc(u.lastLogin||'暂无登录记录')}<small class="usrSub">注册　${esc(u.registered||'暂无记录')}</small></time><div class="btns"><button class="link" data-lookup="${i}">详情</button><button class="link" data-reset-user="${i}">重置密码</button><button class="link" data-toggle="${i}">${u.disabled?'恢复':'停用'}</button></div></div>`).join('')+`<div class="spread pagerOps"><small>共 ${list.length} 个账号</small><div class="btns"><button id="uPrev" ${pageIndex?'':'disabled'}>上一页</button><button id="uNext" ${(pageIndex+1)*20>=list.length?'disabled':''}>下一页</button></div></div>`:empty('暂无匹配的用户')
  $$('[data-reset-user]').forEach(b=>b.onclick=()=>resetUserPassword(part[b.dataset.resetUser]))
  if($('#uPrev'))$('#uPrev').onclick=()=>{pageIndex--;show()}
  if($('#uNext'))$('#uNext').onclick=()=>{pageIndex++;show()}
  $$('[data-lookup]').forEach(b=>b.onclick=()=>{
   const u=part[b.dataset.lookup]
   popup('用户详情',`<h3>${esc(u.name)}　${badge(u.disabled?'已停用':'正常')}</h3>${u.loginHint?'<p>登录账号　<b data-raw>'+esc(u.loginHint)+'</b></p>':''}<p>${u.devices} 个有效会话 · 最近登录　${esc(u.lastLogin||'暂无记录')}</p><div class="btns"><a class="btn soft" href="${route('journal')}&actor=${encodeURIComponent(u.name)}">相关操作</a><button id="resetUser">重置密码</button><button id="endLogin" ${u.devices?'':'disabled'}>退出全部设备</button></div><h3>名下问卷 · ${u.forms}</h3>`+(owned.filter(k=>session.forms[k].author===u.name).map(k=>`<a class="opLine" href="${reportLink(k)}"><span data-raw>${titles[k]}</span>${badge(statusOf(session.forms[k]))}${icon('ChevronRight',15)}</a>`).join('')||empty('暂未发布问卷')))
   $('#resetUser').onclick=()=>resetUserPassword(u)
   modal.classList.add('userDrawer')
   $('#endLogin').onclick=()=>opDialog('退出全部设备',`<p>将结束「${esc(u.name)}」在所有设备的登录会话。该用户可以重新登录。</p>`,()=>api('user-state',{name:u.name,logoutOnly:true}))
  })
  $$('[data-toggle]').forEach(b=>b.onclick=()=>{
   const u=part[b.dataset.toggle]
   opDialog((u.disabled?'恢复':'停用')+'用户账号',`<p>确认${u.disabled?'恢复':'停用'}账号「${esc(u.name)}」？已发布的问卷保持当前收集状态。</p><label>操作原因<input name="note" maxlength="120" required></label>`,v=>api('user-state',{name:u.name,disabled:!u.disabled,...v}))
  })
 }
 $('#uState').onchange=$('#uSort').onchange=()=>{pageIndex=0;show()}
 input.oninput=async()=>{
  const account=input.value.trim(),id=++lookup
  match='';pageIndex=0
  if(/^[0-9]{11}$/.test(account)){
   try{
    const found=await api('user-lookup',{account})
    if(id!==lookup||!input.isConnected)return
    match=found.name
   }catch(e){if(id!==lookup||!input.isConnected)return;errorText(e)}
  }
  show()
 }
 show()
}
function account(){
 work().innerHTML=heading('账号安全','<button id="accountPrefs">外观与语言</button>')+`<section class="box accountBox"><h3><span data-raw>${esc(session.user)}</span>　${badge(platform?'平台管理员':'普通用户')}</h3>
 ${session.loginHint?'<p>登录账号　<b data-raw>'+esc(session.loginHint)+'</b></p>':''}
 <p>修改密码后，其他设备将退出登录。请妥善保管新密码。</p>
 <form id="passwd"><label>原密码<input type="password" name="old" autocomplete="current-password" required></label><label>新密码<input type="password" name="password" minlength="8" maxlength="128" autocomplete="new-password" required></label><label>确认新密码<input type="password" name="repeat" required autocomplete="new-password"></label><button class="primary">修改密码</button></form></section>`
 if(!platform){
  $('.accountBox').insertAdjacentHTML('afterend',`<section class="box accountBox"><h3>修改用户名</h3>
   <p>${session.loginHint?'修改用户名不影响手机号登录。问卷、答卷和权限会保留。':'问卷、答卷和权限会保留。其他设备将退出登录，请用新用户名登录。'}</p>
   <form id="rename"><label>新用户名<input name="name" required minlength="2" maxlength="32" placeholder="2–32 位中文、字母、数字或 . - _" autocomplete="username"></label>
   <label>当前密码<input type="password" name="password" required autocomplete="current-password"></label>
   <button class="primary">保存新用户名</button></form></section>`)
  $('#rename').onsubmit=async event=>{
   event.preventDefault()
   const form=event.target,old=session.user
   form.querySelector('button').disabled=true
   try{
    const {name}=await api('rename',Object.fromEntries(new FormData(form)))
    try{
     const prefix='cloud-builder-'+old+':'
     for(const key of Object.keys(localStorage).filter(k=>k.startsWith(prefix))){
      localStorage.setItem('cloud-builder-'+name+':'+key.slice(prefix.length),localStorage.getItem(key))
      localStorage.removeItem(key)
     }
    }catch{}
    await refreshView();toast('用户名已修改')
   }catch(e){errorText(e)}
   finally{form.querySelector('button').disabled=false}
  }
 }
 $('#accountPrefs').onclick=openPreferences
 $('#passwd').onsubmit=async e=>{
  e.preventDefault();const v=Object.fromEntries(new FormData(e.target))
  if(v.password!==v.repeat)return toast('两次密码输入不一致')
  try{await api('password',v);e.target.reset();toast('已修改密码')}catch(e){errorText(e)}
 }
}
words({'登录账号':'Sign-in ID','修改用户名不影响手机号登录。问卷、答卷和权限会保留。':'Changing your username keeps your phone sign-in, surveys, responses and permissions.'})
jaWords({'登录账号':'ログインID','修改用户名不影响手机号登录。问卷、答卷和权限会保留。':'ユーザー名を変更しても、携帯番号でログインできます。アンケート、回答、権限は保持されます。'})
