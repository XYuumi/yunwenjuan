'use strict'
const runningVersion=document.querySelector('meta[name=application-version]').content
const consoleRoutes={metrics:()=>center118.metrics(),releases:()=>releaseManager(),trash:studioTrashView,favorites:()=>studioFavorites(),inbox:inboxPage,health:healthPage,policy:policyPage,journal:journalPage,cases:casePage}
function studioTrashView(){studioTrash()}
const opsDate=(days=0)=>new Date(clock()+28800000+days*86400000).toISOString().slice(0,10)
const soonKeys=()=>owned.filter(k=>{const f=session.forms[k];return !f.paused&&!expired(f.deadline)&&timeOf(f.deadline)<clock()+3*86400000})
function augmentShell(){
 const o=session.ops
 const unread=o.unread+(session.teamUnread||0)
 for(const [id,count] of [['inbox',unread],['teams',session.teamUnread],['cases',o.openCases]]){
  const a=$('.sideLinks [data-view='+id+']')
  if(!a)continue
  a.querySelector('b')?.remove()
  if(count)a.insertAdjacentHTML('beforeend',`<b>${count}</b>`)
 }
 $('.bell').innerHTML=icon('Bell',20)+(unread?'<i></i>':'')
 if(!$('#findOps')){
  $('.deskbar .account').insertAdjacentHTML('afterbegin',`<button class="plain" aria-label="快速查找" id="findOps">${icon('Search',17)}<span>搜索问卷或菜单</span><kbd>Ctrl K</kbd></button>`)
  $('#findOps').onclick=quickFind
  $('.sideBottom').insertAdjacentHTML('beforeend',`<div class="systemMark"><i></i> 云问卷 <span>v${runningVersion}</span></div>`)
  $('header').insertAdjacentHTML('beforeend',`<div class="touchNav">${(platform?[['overview','LayoutDashboard','概览'],['forms','Files','问卷'],['approval','ShieldCheck','审批'],['inbox','Bell','消息']]:[['forms','Files','问卷'],['create','CirclePlus','新建'],['inbox','Bell','消息'],['account','CircleUserRound','我的']]).map(([v,ic,n])=>`<a data-item="${v}" href="${v==='create'?'/create':route(v)}">${icon(ic,20)}${n}</a>`).join('')}</div>`)
 }
 $$('.touchNav a').forEach(a=>a.classList.toggle('on',a.dataset.item===view))
 document.body.dataset.view=view
}
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!modal.open&&matchMedia('(max-width:1000px)').matches&&document.body.matches('.desk.toggled')){
  document.body.classList.remove('toggled')
  $('#menu').focus()
 }
 if($('#appearancePanel'))return
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&$('#findOps')&&!modal.open){e.preventDefault();quickFind()}
})
function quickFind(){
 const links=$$('.sideLinks a').map(a=>[a.href,a.textContent.replace(/\d+$/,''),'菜单']).concat(owned.map(k=>[reportLink(k),session.forms[k].title,'统计']))
 popup('快速查找',`<input id="quickSearch" type="search" placeholder="输入问卷名称或菜单关键词" autofocus><div id="hits"></div>`)
 const update=()=>$('#hits').innerHTML=links.filter(([,n])=>n.toLowerCase().includes($('#quickSearch').value.trim().toLowerCase())).slice(0,16).map(([url,n,t])=>`<a class="opLine" href="${esc(url)}"><span ${t==='统计'?'data-raw':''}>${esc(n)}</span><small>${t} ›</small></a>`).join('')||empty('没有匹配内容')
 const input=$('#quickSearch')
 let current=-1
 function choose(index){
  const links=Array.from($('#hits').querySelectorAll('a'))
  current=links.length?(index+links.length)%links.length:-1
  links.forEach((link,i)=>link.classList.toggle('chosen',i===current))
  links[current]?.scrollIntoView({block:'nearest'})
 }
 input.oninput=()=>{update();choose(0)}
 input.onkeydown=e=>{
  if(e.isComposing)return
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){
   e.preventDefault();choose(current+(e.key==='ArrowDown'?1:-1))
  }else if(e.key==='Enter'){
   e.preventDefault();$('#hits .chosen')?.click()
  }
 }
 input.oninput();input.focus()
}
const opLink=(view,ic,label,value,suffix='')=>`<a class="opLine" href="${route(view)+suffix}">${icon(ic,17)}<span ${suffix==='&due=1'&&view==='forms'&&label!=='3 天内截止'?'data-raw':''}>${label}</span><b>${value}</b>${icon('ChevronRight',15)}</a>`
function journalRows(rows){
 return rows.map(r=>`<div class="opEvent"><i></i><div><b>${esc(r.event)}</b><small>${esc(r.actor)}${r.target?' · '+(titles[r.target]||esc(r.target)):''}${r.detail?' · <span data-raw>'+esc(r.detail)+'</span>':''}</small></div><time>${esc(r.created.slice(5,16))}</time></div>`).join('')||empty('暂无操作记录')
}
function dashboard(trends){
 const o=session.ops,F=session.forms,add=fn=>owned.reduce((a,k)=>a+(fn(k)||0),0)
 const online=add(k=>F[k].online),original=add(k=>F[k].original)
 const day=opsDate(),today=add(k=>trends[k]?.online[day]),active=add(k=>+(statusOf(F[k])==='收集中'))
 const created=add(k=>+(F[k].created.slice(0,10)===day))
 const draft=session.studio?.drafts?.[0]
 const kpis=[
 ['Files','问卷总数',owned.length,'今日发布 '+created+' 份','forms','#3266f5'],
 ['ClipboardCheck','累计答卷',online+original,original?'原始 '+original+'　在线 '+online:L('在线答卷','Online responses','オンライン回答'),'records','#0fa68b'],
 ['TrendingUp','今日在线回收',today,'昨日 '+add(k=>trends[k]?.online[opsDate(-1)])+' 份','results','#8855d8'],
 platform?['UsersRound','注册用户',o.users,'普通用户账号','users','#e79124']:['ShieldCheck','待审批申请',pending,'查看访问申请','approval','#e79124']]
 const top=owned.slice().sort((a,b)=>F[b].online+F[b].original-F[a].online-F[a].original).slice(0,5)
 work().innerHTML=`<div class="dashTop"><div><h1>${platform?'运营概览':'你好，'+esc(session.user)}</h1><span>${esc(site.company||site.name)}<em></em>${day}　星期${'日一二三四五六'[new Date(day).getUTCDay()]}</span></div><div class="btns"><button id="dashReload" title="刷新数据">${icon('RefreshCw',16)}刷新</button>${platform?`<a class="primary" href="${route('forms')}">${icon('Files',17)}管理问卷</a>`:createBtn}</div></div>
 ${o.notice?`<div class="opsNotice" data-raw>${icon('BellRing',16)}${esc(o.notice)}</div>`:''}
 <div class="dashMetrics">${kpis.map(([ic,n,v,h,t,c])=>`<a href="${route(t)}" style="--accent:${c}"><div><span>${n}</span><strong>${v.toLocaleString('zh-CN')}</strong><small>${h}</small></div><i>${icon(ic,22)}</i></a>`).join('')}</div>
 <div class="dashGrid">
 <section class="box graphPanel">
 <div class="trendHeader"><h3>答卷回收趋势</h3><div class="period" role="group" aria-label="按日期筛选"><button data-period="7">近 7 天</button><button data-period="30">近 30 天</button><button data-period="0">全部</button></div></div>
 <div class="trendControls"><div id="trendSummary"></div><div class="trendActions">${owned.length>1?`<select id="trendForm" aria-label="筛选问卷"><option value="">全部问卷</option>${editorRawOptions(owned.map(k=>[k,F[k].title]))}</select>`:''}${original?'<select id="range" aria-label="趋势来源"><option value="both">全部来源</option><option value="online">在线新增</option><option value="original">原始问卷</option></select>':''}<div role="group" aria-label="图表类型"><button data-chart="line" aria-label="折线图" title="折线图">${icon('ChartLine',17)}</button><button data-chart="bar" aria-label="柱状图" title="柱状图">${icon('ChartColumnBig',17)}</button></div></div></div>
 <div id="trendStage" role="group"></div><span id="trendLive" aria-live="polite"></span>
 <div class="trendFoot"><span id="trendDates"></span><button class="link" id="monthBack" hidden></button><button class="link" id="trendDetails">${icon('Table2',15)}查看明细</button></div>
 </section>
 <section class="box quickOps"><div class="spread"><h3>${platform?'运营待办':'我的待办'}</h3><a class="link" href="${route('inbox')}">消息中心 ${icon('ChevronRight',14)}</a></div>
 ${opLink('approval','ShieldCheck','待审批申请',pending)}
 ${platform?opLink('cases','MessageSquare','待处理反馈',o.openCases):opLink('forms','NotebookPen','云端草稿',session.studio.drafts.length)}
 ${opLink('forms','CalendarClock','3 天内截止',soonKeys().length,'&due=1')}
 ${opLink('forms','Activity','正在收集',active,'&state=收集中')}
 <div class="opsShortcuts">${(platform?[['users','UsersRound','用户管理'],['journal','FileClock','操作日志'],['health','Gauge','系统维护']]:[['favorites','Star','模板收藏'],['shared','Share2','与我共享'],['records','ClipboardList','答卷明细']]).map(([t,ic,n])=>`<a href="${route(t)}">${icon(ic,21)}${n}</a>`).join('')}</div></section>
 <section class="box"><div class="spread"><h3>问卷回收排行</h3><a href="${route('forms')}" class="link">全部问卷 ${icon('ChevronRight',15)}</a></div>
 <div class="ranking">${top.map((k,i)=>{const f=F[k],n=f.online+f.original;return `<a href="${reportLink(k)}"><i>${i+1}</i><div><b data-raw>${titles[k]}</b><span><i style="width:${100*n/Math.max(1,F[top[0]].original+F[top[0]].online)}%"></i></span></div>${badge(statusOf(f))}<strong>${n}</strong></a>`}).join('')||empty('暂无问卷',platform?'':createBtn)}</div></section>
 <section class="box">${platform?`<div class="spread"><h3>最近操作</h3><a class="link" href="${route('journal')}">查看全部 ${icon('ChevronRight',15)}</a></div>${journalRows(o.recent)}`:`<h3>继续编辑</h3>${draft?`<a class="opLine" href="${esc(draft.href)}">${icon('FilePenLine')}<span data-raw>${esc(draft.title)}</span>${icon('ChevronRight')}</a>`:empty('暂无未发布的草稿',createBtn)}<button class="link" id="askHelp">建议与反馈</button>`}</section></div>`
 $('#dashReload').onclick=refreshView
 if($('#askHelp'))$('#askHelp').onclick=()=>sendFeedback()
 recoveryDashboard(trends)
}
function opDialog(title,fields,action,label='确认'){
 popup(title,`<form id="opDialog">${fields}<button class="primary wide" type="submit">${label}</button></form>`)
 $('#opDialog').onsubmit=async e=>{
  e.preventDefault()
  const btn=e.target.querySelector('[type=submit]')
  btn.disabled=true
  try{
   const update=await action(Object.fromEntries(new FormData(e.target)))
   if(update!==false){modal.close();await refreshView();toast('操作已完成')}
  }catch(e){errorText(e)}
  finally{btn.disabled=false}
 }
}
function batchBar(){return `<div class="bulk"><label><input type="checkbox" id="pickAll">全选当前列表</label><span id="pickCount"></span><button data-pause="1">${icon('Pause',15)}暂停</button><button data-pause="0">${icon('Play',15)}恢复</button></div>`}
function syncBatch(){
 const keys=$$('.batchPick:checked')
 $('#pickCount').textContent='已选 '+keys.length+' 份'
 $('#pickAll').checked=keys.length>0&&keys.length===$$('.batchPick').length
 $$('[data-pause]').forEach(b=>b.disabled=!keys.length)
}
function bindBatch(){
 $('#formList').onchange=syncBatch
 $('#pickAll').onchange=e=>{$$('.batchPick').forEach(b=>b.checked=e.target.checked);syncBatch()}
 $$('[data-pause]').forEach(b=>b.onclick=()=>{
  const keys=$$('.batchPick:checked').map(i=>i.value),pause=b.dataset.pause==='1'
  opDialog((pause?'暂停':'恢复')+'收集 · '+keys.length+' 份',`<div class="batchNames" data-raw>${keys.map(k=>titles[k]).join('<br>')}</div><p>将通知发布者。到期、满额和回收站限制依然有效。</p><label>操作原因<input name="note" required maxlength="120"></label>`,v=>api('batch',{keys,pause,...v}))
 })
}
function transferForm(k){
 const previous=session.forms[k].author
 opDialog('转交问卷',`<p><span data-raw>${titles[k]}</span><br>当前发布者　${esc(previous)}</p><p>问卷及全部答卷会转交新发布者。原发布者失去管理权，现有授权和待审批申请将一并撤销。</p><label>新发布者的账号<input name="name" required maxlength="32"></label><label>转交原因<input name="note" required maxlength="120"></label>`,v=>api('transfer',{keys:[k],previous,...v}),'确认转交')
}
function decideRequest(id,state){
 const r=requests.find(r=>r.id===id)
 opDialog(({approved:'批准查看申请',rejected:'拒绝申请',revoked:'撤销权限'})[state],`<p>${esc(r.name)} · ${levelName(r.level)}<br><span data-raw>${titles[r.kind]}</span></p>${state==='approved'?'<label>有效期至（北京时间，留空为长期）<input type="datetime-local" name="until"></label>':''}<label>给申请人的说明<input name="note" maxlength="150"></label>`,v=>api('admin/decide',{id,state,...v}))
}
async function inboxPage(){
 const [rows,teams]=await Promise.all([api('inbox'),platform?null:api('teams',{action:'list'})])
 if(view!=='inbox')return
 work().innerHTML=heading('消息中心',(platform?'':'<button id="subscribe118">报告订阅</button>')+'<button id="onlyUnread" aria-pressed="false">只看未读</button><button id="readAll">全部标为已读</button>')+center118.inboxTools()+'<div class="inbox118">'+teamWorkspace.inbox(teams)+`<section class="box">${soonKeys().map(k=>'<div class="inboxSoon118">'+opLink('forms','CalendarClock',titles[k],fmt(deadline(k)),'&due=1')+'</div>').join('')}${rows.map(r=>`<a class="opLine" data-inbox-id="${r.id}" data-seen="${r.seen}" href="${r.title==='检测到新的登录环境，请核对登录设备'?route('account'):r.title.startsWith('收到新的')&&platform?route('cases'):r.title.endsWith('申请查看问卷结果')?route('approval'):r.kind&&session.forms[r.kind]?reportLink(r.kind):route('overview')}">${icon(r.seen?'Mail':'BellRing')}<span>${esc(r.title)}<small>${titles[r.kind]||''}　${r.created}</small></span>${r.seen?'':badge('未读')}</a>`).join('')}</section></div>`
 center118.inbox(rows,teams)
 for(const a of $$('[data-inbox-id]'))a.onclick=async e=>{
  if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button||a.dataset.seen==='1')return
  e.preventDefault();e.stopPropagation()
  try{await (a.hasAttribute('data-team-notice')?api('teams',{action:'read',id:+a.dataset.inboxId}):api('inbox',{id:+a.dataset.inboxId}));if(a.isConnected)navigate(a.getAttribute('href'))}
  catch(err){toast(err.message)}
 }
 $('#readAll').onclick=async()=>{await Promise.all([api('inbox',{}),platform?null:api('teams',{action:'read'})]);refreshView()}
}
async function casePage(){
 const rows=await api('cases')
 if(view!=='cases')return
 work().innerHTML=heading('反馈与举报')+`<section class="box"><div class="filters">${searchBox('搜索内容、用户或问卷')}<select id="caseType"><option>全部反馈</option><option>待处理</option><option>已处理</option></select></div><div id="caseRows"></div></section>`
 function draw(){
  const query=$('.search input').value,mode=$('#caseType').selectedIndex
  $('#caseRows').innerHTML=rows.filter(r=>(!mode||mode===(r.reply?2:1))&&(r.topic+r.summary+r.name+(session.forms[r.kind]?.title||'')).includes(query)).map(r=>`<div class="request"><div><b>${esc(r.topic)}</b>　${badge(r.reply?'已处理':'待处理')}<p data-raw>${esc(r.summary)}</p><small>${esc(r.name||'访客')} · ${r.created}　${titles[r.kind]||''}</small>${r.reply?'<p>处理结果　<span data-raw>'+esc(r.reply)+'</span></p>':''}</div><div class="btns">${r.kind?`<button data-control="${r.kind}">收集设置</button>`:''}${!r.reply?`<button data-case="${r.id}" class="primary">处理反馈</button>`:''}</div></div>`).join('')||empty('暂无相关反馈')
  $$('[data-case]').forEach(b=>b.onclick=()=>opDialog('处理反馈','<label>处理结果（已登录的提交者会收到回复）<textarea name="note" rows="4" maxlength="300" required></textarea></label>',v=>api('cases',{id:+b.dataset.case,...v})))
  $$('[data-control]').forEach(b=>b.onclick=()=>control(b.dataset.control))
 }
 $('.search input').oninput=$('#caseType').onchange=draw;draw()
}
async function journalPage(){
 work().innerHTML=heading('操作日志')+`<section class="box"><form id="logSearch" class="filters">${searchBox('操作人、操作类型或问卷编号')}<input id="logActor" placeholder="操作人" aria-label="操作人" maxlength="120"><select id="logEvent" aria-label="操作类型"><option value="">全部操作</option></select>
 <label>开始日期<input type="date" id="logDay"></label><label>结束日期<input type="date" id="logEnd"></label>
 <button class="primary">查询</button><button type="reset">重置</button><button id="logCsv" type="button">导出 CSV</button></form><div id="events"></div></section>`
 $('#logActor').value=params.get('actor')||''
 const filters=()=>({q:$('#logSearch input').value,actor:$('#logActor').value,event:$('#logEvent').value,day:$('#logDay').value,endDay:$('#logEnd').value})
 $('#logCsv').onclick=async e=>{
  const button=e.currentTarget
  button.disabled=true
  try{
   const d=await api('journal',{...filters(),export:true})
   if(button.isConnected)saveBlob(new Blob(['\uFEFF',d.csv],{type:'text/csv;charset=utf-8'}),'journal.csv')
  }catch(err){if(button.isConnected)errorText(err)}
  finally{button.disabled=false}
 }
 const node=$('#events')
 let serial=0
 async function draw(page){
  const n=++serial
  const data=await api('journal',{page,...filters()})
  if(serial!==n||!node.isConnected)return
  const event=$('#logEvent')
  if(data.events&&event.options.length===1)event.innerHTML=optionsHTML([['','全部操作'],...data.events.map(v=>[v,v])],'')
  node.innerHTML=journalRows(data.rows)+`<div class="spread pagerOps"><small>共 ${data.count} 条 · 第 ${page} 页</small><div class="btns"><button id="logPrev" ${page<=1?'disabled':''}>上一页</button><button id="logNext" ${page*20>=data.count?'disabled':''}>下一页</button></div></div>`
  $('#logPrev').onclick=()=>draw(page-1).catch(errorText);$('#logNext').onclick=()=>draw(page+1).catch(errorText)
 }
 $('#logSearch').onsubmit=e=>{e.preventDefault();draw(1).catch(errorText)}
 // A native reset button can run microtasks before the browser clears the fields.
 $('#logSearch').onreset=()=>setTimeout(()=>{if(node.isConnected)draw(1).catch(errorText)},0)
 await draw(1)
}
async function healthPage(){
 const d=await api('health')
 if(view!=='health')return
 const mb=n=>(n/1048576).toFixed(2)+' MB'
 const rows=items=>items.map(([k,v])=>`<div class="opLine"><span>${k}</span><b>${v}</b></div>`).join('')
 const enabled=v=>v?badge('正常'):'未配置'
 work().innerHTML=heading('系统维护','<button id="reloadOps">重新检查</button>')+`<div class="opsSplit"><section class="box"><h3>服务状态</h3>${rows([['应用版本',runningVersion],['数据库一致性',d.check==='ok'?badge('正常'):'需检查'],['数据库大小',mb(d.size)],['HTTPS 安全 Cookie',enabled(d.secure)],['证书到期日（发布时核对）',esc(d.cert||'未接入')],['微信分享配置',d.wx?'已配置，需真机验证':'未配置'],['SMTP 邮件配置',d.mail?'已配置':'未配置']])}<p>证书续签由宝塔管理。外部服务凭据只在服务器配置。</p></section><section class="box"><div class="spread"><h3>数据库快照</h3><button class="soft" id="backupNow">${icon('Save',16)}新建快照</button></div><p>在服务器私有目录生成并校验数据库副本，不含原始工作簿。最多保留 20 份，达到上限后需先归档。</p>${rows(d.snapshots.map(f=>[f.created,mb(f.size)]))||empty('尚无手动快照')}</section><section class="box"><h3>${L('近 7 天待核验提交','Submissions to review · 7 days','過去7日間の要確認回答')}</h3><p>${L('只统计在线提交。同日同一问卷下，相同 IP 从第二份起计。时长低于 10 秒另行标记。仅提示复核，不自动剔除。','Online responses only. Flags response times under 10 seconds and repeat IPs on the same day for each form. No automatic exclusions.','オンライン回答のみ。同一日・同一アンケートの重複 IP または10秒未満の回答が対象です。自動除外はしません。')}</p>
 ${d.suspects.map(r=>`<a class="suspect111" href="${route('results',r.kind)}"><strong data-raw>${titles[r.kind]||esc(r.kind)}</strong><span>${esc(r.day)} · ${r.n} ${L('份','responses','件')}</span><small>${L('短时','Fast','短時間')} ${r.fast}　${L('同 IP 重复','Repeat IP','同一IP')} ${r.repeated}</small></a>`).join('')||empty(L('暂无待核验记录','Nothing to review','確認項目はありません'))}</section>
 <section class="box"><h3>${L('答卷附件','Attachments','添付ファイル')}</h3>${rows([[L('文件及签名','Files and signatures','ファイルと署名'),d.stored],[L('已用空间','Storage used','使用量'),mb(d.storage)+' / 2 GB']])}<progress max="2147483648" value="${d.storage}"></progress></section>
 <section class="box"><h3>最近发生服务异常的日期</h3>${rows(d.errors.map(r=>[r.day,r.n+' 次']))||'<p>暂无已记录的服务异常</p>'}</section></div>`
 $('#reloadOps').onclick=refreshView
 $('#backupNow').onclick=()=>opDialog('创建数据库快照','<p>快照包含私有业务数据。仅在当前服务器保存，请妥善管理。</p>',()=>api('backup',{}),'开始备份')
}
function policyPage(){
 const o=session.ops
 work().innerHTML=heading('平台策略')+`<div class="opsSplit"><section class="box"><h3>注册与验证</h3><form id="platformPolicy">
 <label>普通用户注册<select name="register"><option value="1">开放注册</option><option value="0" ${o.register?'':'selected'}>关闭注册</option></select></label>
 <label>普通用户登录验证码<select name="always"><option value="0">连续失败 3 次后显示</option><option value="1" ${o.always?'selected':''}>每次登录都显示</option></select></label>
 <p>管理员登录和新用户注册始终需要图片验证码，验证码 120 秒内有效，使用一次即失效。</p>
 <label>站点公告<textarea rows="4" maxlength="160" name="notice" placeholder="显示在官网和工作台，留空关闭">${esc(o.notice)}</textarea></label><button class="primary">保存策略</button></form></section>
 <section class="box"><h3>品牌标识</h3><p>用于官网、工作台和浏览器标签。上传图片会居中裁切为正方形。</p>
 <input type="file" id="chooseBrand" accept="image/jpeg,image/png,image/webp" hidden>
 <button type="button" id="brandDrop" aria-describedby="brandStatus">
  <span class="logoTile"><img class="logoPreview" alt="图标预览" src="${o.branded?'/api/logo':'/logo.svg'}"></span>
  <span class="brandPrompt"><strong>${icon('CloudUpload',19)}${L('选择图片','Choose image','画像を選択')}</strong><span>${L('也可拖放图片到这里','or drop an image here','ここに画像をドロップ')}</span><small>PNG · JPEG · WebP　≤ 5 MB</small></span>
 </button>
 <div id="brandStatus" role="status" hidden></div>
 <div class="btns brandButtons"><button id="saveBrand" disabled class="primary">${icon('Check',16)}应用新图标</button><button id="cancelBrand" class="link" hidden>${L('取消选择','Discard selection','選択を解除')}</button><button id="resetBrand" ${o.branded?'':'hidden'}>${icon('RotateCcw',15)}使用默认图标</button></div>
 <div class="opsHelp">${opLink('site','Building2','网站信息与备案','')+opLink('health','Activity','外部服务配置状态','')}</div></section></div>`
 $('#platformPolicy').onsubmit=async e=>{
  e.preventDefault()
  const v=Object.fromEntries(new FormData(e.target))
  try{await api('policy',{always:v.always==='1',register:v.register==='1',notice:v.notice});await refreshView();toast('策略已生效')}catch(e){errorText(e)}
 }
 const picker=$('#chooseBrand'),drop=$('#brandDrop'),preview=$('.logoPreview'),status=$('#brandStatus')
 const save=$('#saveBrand'),cancel=$('#cancelBrand'),reset=$('#resetBrand')
 let original=preview.src,sequence=0,pending=''
 function selectImage(url='',text=''){
  preview.src=url||original
  pending=url
  status.hidden=!text;status.textContent=text;status.classList.toggle('invalid',!!text&&!url)
  save.disabled=cancel.hidden=!url
  reset.hidden=!o.branded||!!url
 }
 async function prepare(file){
  if(!file||drop.disabled)return
  const n=++sequence
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>5000000)return selectImage('','请使用 5 MB 以内的 PNG、JPEG 或 WebP 图片')
  selectImage()
  let img
  try{
   img=await createImageBitmap(file)
   if(n!==sequence||!drop.isConnected)return
   const s=Math.min(img.width,img.height),c=document.createElement('canvas')
   c.width=c.height=152;c.getContext('2d').drawImage(img,(img.width-s)/2,(img.height-s)/2,s,s,0,0,152,152)
   selectImage(c.toDataURL(),file.name)
  }catch{if(n===sequence)selectImage('','无法读取图片')}
  finally{img?.close()}
 }
 drop.onclick=()=>picker.click()
 picker.onchange=()=>{prepare(picker.files[0]);picker.value=''}
 drop.ondragover=e=>{e.preventDefault();drop.classList.add('over')}
 drop.ondragleave=()=>drop.classList.remove('over')
 drop.ondrop=e=>{e.preventDefault();drop.classList.remove('over');prepare(e.dataTransfer.files[0])}
 cancel.onclick=()=>{selectImage();drop.focus()}
 async function change(url){
  sequence++
  drop.disabled=save.disabled=cancel.disabled=reset.disabled=true
  try{
   await api('branding',{png:url?url.split(',')[1]:''})
   if(!drop.isConnected)return
   o.branded=!!url
   original=url?'/api/logo?v='+Date.now():'/logo.svg'
   logo=brand(site.name)
   $('.logoRow .brand img').src=$('link[rel=icon]').href=original
   selectImage()
   toast(L('品牌标识已更新','Logo updated','ロゴを更新しました'))
  }catch(e){errorText(e)}
  finally{drop.disabled=cancel.disabled=reset.disabled=false;save.disabled=!pending}
 }
 save.onclick=()=>change(pending)
 reset.onclick=()=>{if(confirm(L('恢复默认图标并移除当前图标？','Remove this logo and restore the default?','現在のロゴを削除して初期設定に戻しますか？')))change('')}
}
async function devicePanel(){
 const area=work()
 const anchor=$('#passwd')
 const d=await api('devices')
 if(view!=='account'||!area.isConnected||!anchor?.isConnected)return
 area.insertAdjacentHTML('beforeend',`<section class="box accountBox">
 <div class="spread"><h3>登录设备</h3><button class="link" id="offDevices" ${d.devices.length<=1?'disabled':''}>退出其他设备</button></div>
 <p>从新的浏览器或网络登录时，消息中心会提醒你。</p>
 ${d.devices.map(i=>`<div class="opLine session119">${icon('Monitor')}<span>${esc(i.label||'浏览器')}<small data-raw>${esc(i.created)}</small></span>${i.current?badge('当前设备'):`<button type="button" class="link" data-session="${i.id}">退出此设备</button>`}</div>`).join('')}</section>
 <section class="box accountBox"><div class="spread"><h3>${platform?'管理员二次验证':'二次验证'}</h3>${badge(d.mfa?'已启用':'未启用')}</div>
 <p>${d.mfa?'登录时需要动态口令或一次性恢复码。':'启用后，使用验证器 App 的 6 位动态口令登录。'}</p><button id="factorSetup">${d.mfa?'关闭':'启用'}二次验证</button></section>
 ${platform?'':`<section class="box accountBox"><h3>账号找回</h3><p>${esc(d.email||'尚未绑定邮箱')}</p>${session.ops.mail?'<button id="mailSetup">验证邮箱</button>':'<small>管理员开启邮件服务后可绑定邮箱。</small>'}</section>`}`)
 $('#offDevices').onclick=()=>opDialog('退出其他设备','<p>其他设备需重新登录。</p>',()=>api('devices',{}))
 for(const b of $$('[data-session]'))b.onclick=()=>opDialog('退出此设备',`<p data-raw>${esc(b.previousElementSibling.innerText)}</p>`,()=>api('devices',{device:b.dataset.session}))
 if($('#mailSetup'))$('#mailSetup').onclick=()=>mailForm(false)
 if($('#factorSetup'))$('#factorSetup').onclick=()=>opDialog('二次验证',passwordInput('password','当前密码')+(d.mfa?'<label>动态口令或恢复码<input name="code" required></label>':''),async v=>{
  const form=$('#opDialog')
  const result=await api('factor',{...v,disable:d.mfa})
  if(!form.isConnected||!modal.open)return false
  if(d.mfa)return
  if(result.seed){
   const btn=$('#opDialog button.primary')
   btn.insertAdjacentHTML('beforebegin',`<canvas id="otp119" aria-label="验证器二维码"></canvas><p>扫码或将密钥手动录入验证器，10 分钟内有效。</p><code data-raw class="seed119">${esc(result.seed)}</code><input name="seed" type="hidden" value="${result.seed}"><label>当前动态口令<input name="code" required inputmode="numeric"></label>`)
   modal.addEventListener('close',()=>{if(!modal.open&&form.isConnected)form.remove()},{once:true})
   const issuer=site.name.replace(/:/g,'').slice(0,20)||'Survey'
   const label=encodeURIComponent(issuer)+':'+encodeURIComponent(session.user)
   shareCode($('#otp119'),`otpauth://totp/${label}?secret=${result.seed}&issuer=${encodeURIComponent(issuer)}`)
   form.elements.code.focus()
   btn.textContent='验证并启用';return false
  }
  popup('请离线保存恢复码',`<p>每个恢复码仅能使用一次。关闭弹窗后不再显示。首次登录请等待下一组动态口令。</p><pre data-raw class="recovery119">${result.codes.join('\n')}</pre><button class="primary wide" id="factorDone">已保存</button>`)
  modal.addEventListener('close',()=>{if($('.recovery119'))modal.replaceChildren();refreshView()},{once:true})
  $('#factorDone').onclick=()=>modal.close()
  return false
 })
}
