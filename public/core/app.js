'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)]
const main=$('main'), modal=$('dialog')
let page=location.pathname.slice(1)
let titles={},kinds=[]
const icon=(name,n=18)=>`<svg width="${n}" height="${n}" class="icon" aria-hidden="true"><use href="/icons.svg#${name}"/></svg>`
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
let params=new URLSearchParams(location.search)
let session, offset=0, timer, toastTimer, selected=params.get('q')||''
const preset=k=>['tourist','operator'].includes(k)
const wanted=/^(tourist|operator|q[a-f0-9]{16})$/.test(page)?page:selected
const sessionPath='session?q='+encodeURIComponent(wanted)
const clock=()=>Date.now()+offset
const timeOf=d=>d?new Date(d+':00+08:00').getTime():Infinity
const expired=d=>clock()>=timeOf(d)
const fmt=d=>d?d.replace('T',' '):'不限期'
const deadline=k=>session.forms[k].deadline
function toast(s){
 const dialog=$('dialog[open]'),global=$('body > .toast')
 clearTimeout(toastTimer)
 global.classList.remove('on')
 $('#dialogNotice')?.remove()
 // A body-level message is inert behind a modal's backdrop.
 const t=dialog?global.cloneNode(false):global
 if(dialog){t.id='dialogNotice';dialog.append(t)}
 t.textContent=s;t.classList.add('on')
 toastTimer=setTimeout(()=>dialog?t.remove():t.classList.remove('on'),3000)
}
// Do not leave a previous action's message across the next control or QR code.
function dismissNotice(){
 const notice=$('.toast.on')
 if(!notice||notice.querySelector('.retry112'))return
 if(notice.id==='dialogNotice')notice.remove()
 else notice.classList.remove('on')
}
document.addEventListener('pointerdown',dismissNotice,true)
document.addEventListener('keydown',dismissNotice,true)
async function api(url,data,signal){
 const r=await fetch(apiRoot+url,data?{signal,method:'POST',headers:{'Content-Type':'application/json','X-Survey':'1'},body:JSON.stringify(data)}:{signal})
 const v=await r.json()
 if(r.status===401&&v.loginRequired&&url.startsWith('form/'))return signIn111()
 if(r.status===401&&v.passcode&&url.startsWith('form/'))return unlockSurvey111(url,signal)
 if(!r.ok)throw Object.assign(new Error(v.error),{status:r.status,factorRequired:v.factorRequired===true})
 return v
}
function popup(title,content){
 modal.className='';modal.innerHTML=`<div class="spread"><h2>${title}</h2><button class="plain" aria-label="关闭" id="close">${icon('X',21)}</button></div>${content}<p class="error" role="alert"></p>`
 $('#close').onclick=()=>modal.close()
 if(!modal.open)modal.showModal()
}
modal.onclick=e=>{
 if(e.target!==modal)return
 const rect=modal.getBoundingClientRect()
 if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)modal.close()
}
async function copyLink(path){
 const link=publicOrigin()+path
 try{await navigator.clipboard.writeText(link);toast('链接已复制')}catch{popup('复制链接',`<input value="${esc(link)}" readonly>`);$('dialog input').select()}
}

const platform=page==='admin',apiRoot=platform?'/api/platform/':'/api/'
let view=params.get('view')||(page==='create'?'create':page==='results'?'results':'overview')
const route=(target,id='')=>(platform?'/admin':'/mine')+'?view='+target+(id?'&q='+id:'')
const types={picture:'图片选择',slider:'滑块题',signature:'签名题',file:'附件题',rank:'排序题',one:'单选题',multi:'多选题',dropdown:'下拉选择',yesno:'判断题',text:'单行填空',long:'多行填空',number:'数字题',date:'日期题',email:'邮箱',rating:'星级评分',nps:'推荐度',matrix:'矩阵量表',pair:'数值对比',cash:'组合题'}
const optionsHTML=(list,active)=>list.map(([v,label])=>`<option value="${esc(v)}" ${String(active)===String(v)?'selected':''}>${esc(label)}</option>`).join('')
const statusOf=f=>f.trashed?'回收站':expired(f.deadline)?'已过期':f.paused?'已暂停':f.full?'已满额':f.opensAt&&!expired(f.opensAt)?'未开放':'收集中'
const errorText=e=>{const el=$('dialog[open] .error');if(el)el.textContent=e.message;else toast(e.message)}
const local=location.hostname==='127.0.0.1'||location.hostname==='localhost'
function useSession(state){
 session=state;window.usePreferences?.(state);setIdentity(state.site);offset=Date.parse(session.now)-Date.now()
 kinds=Object.keys(session.forms)
 titles=Object.fromEntries(kinds.map(k=>[k,esc(session.forms[k].title)]))
}
async function logout(){
 await api('logout',{})
 location.replace(platform?'/admin':'/')
}
function publicHeader(reuse=false){
 if(!isForm)document.body.classList.add('publicSite')
 if(reuse){
  $$('header nav a').forEach(a=>a.classList.toggle('active',a.getAttribute('href')==='/'+page))
  return
 }
 const nav=[['','首页'],['features','产品功能'],['templates','模板中心'],['results','调查结果'],['about','帮助中心']]
 $('header').innerHTML=`<div class="wrap top">${logo}<nav>${nav.map(([id,text])=>`<a href="/${id}" class="${page===id?'active':''}">${text}</a>`).join('')}</nav>
 <div class="account">${session.user?`<a class="primary" href="/mine">进入工作台 ${icon('ArrowRight',16)}</a><button class="plain" id="logout" title="退出登录">${icon('LogOut')}</button>`:`<button class="primary" id="sign">登录 / 注册</button>`}</div></div>`
 if(!isForm){
  const menu=document.createElement('button')
  menu.id='siteMenu112';menu.className='plain'
  menu.setAttribute('aria-label',L('导航菜单','Navigation','メニュー'))
  menu.setAttribute('aria-haspopup','dialog')
  menu.innerHTML=icon('Menu',21)
  $('.top').prepend(menu)
  menu.onclick=()=>{
   popup(L('导航菜单','Navigation','メニュー'),'<nav>'+$('.top nav').innerHTML+'</nav>')
   modal.className='siteDrawer112'
   if(session.user){
    modal.querySelector('nav').insertAdjacentHTML('beforeend','<button class="plain">'+L('退出登录','Sign out','ログアウト')+'</button>')
    modal.querySelector('nav button').onclick=logout
   }
   modal.querySelectorAll('a').forEach(a=>{
    if(a.classList.contains('active'))a.setAttribute('aria-current','page')
    a.addEventListener('click',()=>modal.close())
   })
  }
  if(session.ops.notice)$('header').insertAdjacentHTML('beforeend','<div class="noticeStrip" data-raw>'+esc(session.ops.notice)+'</div>')
 }
 if($('#sign'))$('#sign').onclick=()=>login()
 if($('#logout'))$('#logout').onclick=logout
}
function share(k){return shareSurvey(k)}
const templates=[
 ['客户满意度调查','服务评价','您对本次服务的整体感受如何？','非常满意|满意|一般|不满意','您最看重哪些方面？','服务态度|响应速度|专业能力|价格','您还有哪些建议？','ClipboardCheck'],
 ['活动报名表','信息收集','您希望参加哪个场次？','上午场|下午场','您对哪些环节感兴趣？','主题分享|互动交流|实操体验','您的报名昵称','CalendarDays'],
 ['产品需求调研','市场调研','您使用此类产品的频率是？','每天|每周|偶尔|从未使用','您最重视哪些因素？','功能|设计|价格|售后','您希望新增什么功能？','ChartColumnBig'],
 ['课程反馈问卷','教育培训','您觉得课程难度如何？','偏难|适中|偏易','您喜欢哪些教学方式？','案例讲解|课堂讨论|动手练习','您对课程有哪些建议？','BookOpen']
,['员工体验调查','团队管理','您对当前工作环境的评价是？','非常满意|满意|一般|不满意','最希望改善哪些方面？','沟通协作|福利待遇|成长机会|办公设施','您对团队有什么建议？','UsersRound'],
['校园社团招新','信息收集','您目前的年级是？','大一|大二|大三|大四|其他','您感兴趣的方向？','策划|运营|设计|宣传','请简单介绍自己','School'],
['品牌认知调研','市场调研','您了解我们的品牌吗？','经常使用|听说过|第一次听说','您通过哪些渠道获取产品信息？','朋友推荐|社交平台|线下门店|电商平台','请写下您的第一印象','Sparkles'],
['培训需求调查','教育培训','您倾向的授课形式？','线上|线下|混合','您希望参加哪些专题？','沟通|专业技能|项目管理|职业规划','希望解决的具体问题是什么？','NotebookPen']
,['线上讲座预约','活动预约','您希望参加哪场讲座？','工作日晚场|周末上午场|周末下午场','希望收到哪些资料？','演讲提纲|延伸阅读|活动回放','请留下用于识别报名的昵称','CalendarCheck'],
['消费偏好调查','市场调研','您通常在哪里了解新品？','社交媒体|线下门店|电商平台|其他','哪些因素影响购买决定？','品质|价格|设计|口碑','您还希望看到哪些产品？','ChartPie'],
['志愿者报名表','志愿服务','您可以参与的时间是？','工作日|周末|均可','您愿意参与哪些工作？','活动引导|物资整理|现场服务|宣传记录','请简要介绍您的相关经验','Heart'],
['售后服务评价','服务评价','您的问题解决了吗？','完全解决|部分解决|尚未解决','哪些环节值得改进？','响应速度|服务态度|解决方案|后续回访','请留下其他建议','Smile'],
['团队活动投票','团队投票','你最想参加哪项活动？','桌游派对|趣味运动会|手工体验|主题聚餐','哪些时间方便参加？','周五晚|周六上午|周日下午','还有什么想尝试的活动？','Users'],
['活动主题评选','方案评选','请选择你最喜欢的主题','艺术与设计|科技与生活|自然与环保','你看重哪些评选标准？','创意|参与度|实用性|可持续性','你还有什么创意？','Palette'],
['读书会选书投票','兴趣社群','下期最想读哪个类别？','文学|社科|历史|科普','你希望如何交流？','主题导读|小组讨论|读书笔记|自由分享','推荐一本书给大家吧','BookOpen'],
['作品人气投票','作品评选','请选择最喜欢的作品','作品一|作品二|作品三','你喜欢作品的哪些方面？','构思|配色|表达|细节','请写下一句点评','Star']
]
function openLink(result=false){
 popup(result?'打开问卷结果':'填写问卷',`<p>粘贴发布者分享的本站问卷链接，即可${result?'申请访问结果':'开始填写'}。</p><form id="jump"><input placeholder="请输入问卷链接" name="url" required><button class="primary wide">打开问卷${icon('ArrowRight')}</button></form>`)
 $('#jump').onsubmit=e=>{
  e.preventDefault()
  try{
   const url=new URL(e.target.elements.url.value.trim(),location.origin)
   const id=url.pathname==='/results'?url.searchParams.get('q'):url.pathname.slice(1)
   if(!/^(tourist|operator|q[a-f0-9]{16})$/.test(id))throw Error()
   location.href=result?'/results?q='+id:'/'+id
  }catch{$('dialog .error').textContent='请核对问卷链接'}
 }
}


const scenes=[
 ['问卷调查','了解需求，收集意见','ClipboardPenLine',[2,6,7,9]],
 ['报名登记','活动报名，信息收集','CalendarCheck',[1,5,8,10]],
 ['满意度测评','评估体验，追踪反馈','Star',[0,3,4,11]],
 ['在线投票','方案评选，团队决策','ChartPie',[12,13,14,15]]
]
function templatePreview(i){
 window.showTemplatePreview(i)
}
function gallery(){
 document.body.classList.add('catalogue')
 const categories=['全部模板',...scenes.map(s=>s[0]),'我的收藏']
 const key='yunwenjuan:template-favorites'
 let saved=[]
 try{
  const stored=JSON.parse(localStorage.getItem(key))
  if(Array.isArray(stored))saved=stored.filter(n=>Number.isInteger(n)&&templates[n])
 }catch{}
 let tab=Number(params.get('category'))
 if(!Number.isInteger(tab)||tab<0||tab>=categories.length)tab=0
 main.innerHTML=pageIntro('LayoutDashboard','模板中心','按用途挑选模板，预览试填后再创建自己的问卷。')+`<section class="wrap library" id="library">
 <div class="spread libHeading"><h2>问卷模板</h2><a class="primary" href="/create">${icon('Plus',17)}新建空白问卷</a></div>
 <div class="libtools"><div class="channels">${categories.map((v,i)=>`<button data-channel="${i}">${v}</button>`).join('')}</div>
 <label>${icon('Search',17)}<input type="search" placeholder="搜索模板" aria-label="搜索模板"></label></div>
 <div id="shelf"></div></section>`
 const input=$('.libtools input')
 input.value=history.state?.templateSearch||''
 function draw(){
  const v=input.value.trim().toLowerCase()
  if(input.value!==(history.state?.templateSearch||''))history.replaceState({...history.state,templateSearch:input.value},'')
  const ids=tab===0?templates.map((_,i)=>i):tab===categories.length-1?saved:scenes[tab-1][3]
  const cards=window.galleryCards(ids,v,saved)
  $('.libHeading h2').textContent=categories[tab]+' · '+cards.length
  $$('[data-channel]').forEach((b,i)=>b.setAttribute('aria-pressed',i===tab))
  $('#shelf').innerHTML=cards.length?cards.join(''):`<p class="noTemplates">${v?'没有匹配的模板，试试其他关键词或分类。':'还没有收藏。点击模板右上角的星标即可保存到当前浏览器。'}</p>`
  $$('[data-preview]').forEach(b=>b.onclick=()=>templatePreview(+b.dataset.preview))
  $$('[data-star]').forEach(b=>b.onclick=()=>{
   const id=+b.dataset.star
   saved=saved.includes(id)?saved.filter(n=>n!==id):[id,...saved]
   try{localStorage.setItem(key,JSON.stringify(saved))}
   catch{toast('浏览器限制了本地存储，收藏仅在当前页面可用')}
   if(tab===categories.length-1)draw()
   else b.setAttribute('aria-pressed',saved.includes(id))
  })
 }
 $('#shelf').redraw=draw
 input.oninput=draw
 $$('[data-channel]').forEach((b,i)=>b.onclick=()=>{
  tab=i;input.value=''
  history.replaceState(null,'',tab?'/templates?category='+i:'/templates')
  draw();reveal($('#shelf'))
 })
 draw()
 const preview=params.get('preview')
 if(preview!==null&&/^\d+$/.test(preview)&&templates[+preview])templatePreview(+preview)
}
function productDemo(){
 return `<div class="product">
 <svg class="winds" viewBox="0 0 640 430" aria-hidden="true"><path d="M0 155C67 40 121 220 314 165S544 96 574 35" stroke="#6c92ff" stroke-width="2" stroke-dasharray="6 7" fill="none"/><g transform="translate(540 6) rotate(-8)"><path d="M0 22 81 0 49 59 31 32Z" fill="#386efe"/><path d="M31 32 81 0 44 38 31 53Z" fill="#1e45bd"/><path d="M0 22 81 0 31 32Z" fill="#729fff"/></g></svg>
 <div class="productFrame"><div class="demoTop"><div><i></i><i></i><i></i></div><b>${icon('ChartColumnBig',16)} 问卷分析</b><span>示例数据</span></div>
 <div class="demoGrid">
 <div class="trendPanel"><div class="spread"><strong>答卷趋势</strong><button id="swapPeriod">近 7 天 ${icon('RefreshCw',12)}</button></div>
 <div class="bigNumber"><b id="demoCount"></b> 份</div>
 <svg viewBox="0 0 400 128" id="curve" role="img" aria-label="示例问卷回收趋势"></svg></div>
 <div class="donutPanel"><strong>满意度分布</strong><div class="demoPie"><b id="satisfied"></b><small>满意率</small></div><div class="demoKeys">${['满意','一般','不满意'].map(x=>`<span>${x}</span>`).join('')}</div>
 </div>
 </div><div class="demoBottom"><span>${icon('ShieldCheck',15)} 权限保护</span><span>${icon('FileSpreadsheet',15)} Excel 导出</span></div>
 </div>
 <div class="miniPoll"><div class="spread"><b>这次体验如何？</b><span>试选一项</span></div><div>${['不满意','一般','满意'].map((v,i)=>`<button type="button" aria-pressed="false" aria-label="${v}" data-feel="${i}"><svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="19" fill="${['#ffab87','#ffda64','#55d6b0'][i]}"/><path d="M13 15v3m14-3v3M13 ${24-i}q7 ${(i-1)*9} 14 0" stroke="#29354a" stroke-width="2.8" stroke-linecap="round" fill="none"/></svg></button>`).join('')}</div></div>
 <div class="cloudCheck">${icon('Check',28)}</div>
 </div>`
}
function startDemo(){
 let week=true,feeling=-1
 function plot(){
  const y=week?[8,12,9,16,13,19,23]:[14,18,13,25,20,34,29,35,32,39,48,41,54,57,69]
  const n=y.reduce((a,b)=>a+b,0)
  let yes=week?82:Math.round(n*.76),neutral=week?12:Math.round(n*.16)
  const total=n+Number(feeling>=0)
  yes+=Number(feeling===2);neutral+=Number(feeling===1)
  y[y.length-1]+=Number(feeling>=0)
  $('#demoCount').textContent=total
  const pct=100*yes/total
  $('#satisfied').textContent=pct.toFixed(1)+'%'
  $('.demoPie').style.background=`conic-gradient(#3b6cff 0 ${pct}%,#21c7ad ${pct}% ${100*(yes+neutral)/total}%,#ffbd54 0)`
  const points=y.map((v,i)=>[9+i*379/(y.length-1),111-v*90/Math.max(...y)])
  const path=points.map(([x,v],i)=>i?`C${(points[i-1][0]+x)/2} ${points[i-1][1]} ${(points[i-1][0]+x)/2} ${v} ${x} ${v}`:`M${x} ${v}`).join(' ')
  $('#curve').innerHTML=`<defs><linearGradient id="aqua" x2="0" y2="1"><stop stop-color="#4274ff" stop-opacity=".38"/><stop offset="1" stop-color="#528fff" stop-opacity=".03"/></linearGradient></defs>${[18,50,82,114].map(v=>`<path d="M9 ${v}H388" stroke="#dce4f7" stroke-dasharray="5 5"/>`).join('')}<path d="${path} V114 H9Z" fill="url(#aqua)"/><path d="${path}" fill="none" stroke="#376bfc" stroke-width="5" stroke-linecap="round"/>${points.map(([x,v],i)=>`<circle cx="${x}" cy="${v}" r="5" fill="white" stroke="#376bfc" stroke-width="3"><title>${y[i]} 份</title></circle>`).join('')}`
 }
 $('#swapPeriod').onclick=e=>{week=!week;e.currentTarget.innerHTML=(week?'近 7 天 ':'近 30 天 ')+icon('RefreshCw',12);plot()}
 $$('[data-feel]').forEach((button,i)=>button.onclick=()=>{
  feeling=i===feeling?-1:i
  $$('[data-feel]').forEach((b,k)=>b.setAttribute('aria-pressed',k===feeling))
  $('.miniPoll span').textContent=feeling<0?'试选一项':'图表已更新'
  plot()
 })
 plot()
}

function home(){
 document.body.classList.add('portal')
 main.innerHTML=`<section class="sky">
 <svg class="skywaves" viewBox="0 0 1600 380" preserveAspectRatio="none" aria-hidden="true"><path d="M0 232 Q245 368 673 235T1600 20V380H0Z" fill="#e5f1ff" opacity=".5"/><path d="M0 143C434 506 967 27 1600 159V380H0Z" fill="#fff" opacity=".38"/><path d="M0 300C890 357 1040 75 1600 53" fill="none" stroke="#fff" stroke-width="2" opacity=".9"/></svg>
 <div class="wrap skyInner"><div class="slogan"><div class="kicker" ${site.tagline==='在线问卷与数据分析平台'?'':'data-raw'}>${icon('Sparkles',16)} ${esc(site.tagline)}</div>
 <h1>在线设计问卷<br><span>实时分析反馈</span></h1>
 <p>从问卷设计、链接分发到统计分析，<br>让团队在同一个工作台完成调研。</p>
 <div class="heroActions"><a class="primary" href="/create">创建问卷 ${icon('ArrowRight',19)}</a><button id="fill">${icon('Link2',19)}填写问卷</button></div>
 </div>${productDemo()}</div></section>
 <div class="wrap shortcut">${scenes.map(([label,sub,ic],i)=>`<button data-scene="${i}"><span class="glyph">${icon(ic,26)}</span><span><b>${label}</b><small>${sub}</small></span>${icon('ChevronRight',17)}</button>`).join('')}</div>
 ${workflowMarkup()}
 ${catalogMarkup()}
 <section class="wrap questions">
 <div class="faqIntro"><div><h2>常见问题</h2><p>从创建问卷到查看结果，快速找到操作方法。</p>
 <a class="link" href="/about">前往帮助中心 ${icon('ArrowRight',16)}</a></div>
 <svg viewBox="0 0 320 134" aria-hidden="true" class="helpArt">
 <defs><linearGradient id="faqBlue" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#75a5ff"/><stop offset="1" stop-color="#315bf5"/></linearGradient></defs>
 <ellipse cx="168" cy="127" rx="133" ry="7" fill="#cddfff"/>
 <path d="M18 97Q74 16 143 78T299 27" fill="none" stroke="#8daeff" stroke-width="1.5" stroke-dasharray="4 5"/>
 <g transform="translate(81 33) rotate(-7 72 46)">
 <rect x="3" y="5" width="153" height="90" rx="14" fill="#b4cdff"/><rect width="153" height="90" rx="14" fill="white" stroke="#adc8ff"/>
 <circle cx="24" cy="24" r="11" fill="#dce9ff"/><path d="M20 24l3 3 6-7" fill="none" stroke="#4d7df4" stroke-width="3"/>
 <path d="M47 24H104M22 52H128M22 68H94" stroke="#cadbfc" stroke-width="8" stroke-linecap="round"/>
 </g><g transform="translate(179 7) rotate(7 48 40)">
 <path d="M18 0h61Q98 0 98 19v32Q98 70 79 70H44L24 86 25 70H18Q0 70 0 51V19Q0 0 18 0" fill="url(#faqBlue)"/>
 <path d="M37 25c1-14 24-14 24 0 0 10-12 9-12 18" fill="none" stroke="white" stroke-width="7" stroke-linecap="round"/><circle cx="49" cy="55" r="4" fill="white"/>
 </g><g transform="translate(50 70) rotate(-9)"><rect width="58" height="41" rx="13" fill="#1ac5ac"/>
 <path d="M17 21h.2M29 21h.2M41 21h.2" stroke="#fff" stroke-width="6" stroke-linecap="round"/></g>
 <path d="M66 13l3 10 10 3-10 3-3 10-3-10-10-3 10-3Z" fill="#ffc250"/><circle cx="285" cy="94" r="5" fill="#81a7ff"/>
 </svg></div>
 <div class="faqList">${[
 ['如何使用模板创建问卷？','在模板区选择预览，可以先试填。点击“使用模板”并登录后，就能改标题、增删题目和更换主题。发布后，在“我的问卷”中复制填写链接。'],
 ['收到问卷链接后，需要注册才能填写吗？','使用浏览器识别的问卷无需登录。若发布者按账号限制填写、指定了填写人或要求跨设备识别，请先登录。'],
 ['发布后还能修改题目吗？','收到第一份答卷前，可以在问卷设置里编辑题目。已有答卷时，请复制问卷后编辑。你也可以随时暂停收集、调整截止时间和回收上限。'],
 ['问卷到期后可以重新开放吗？','可以。发布者进入“我的问卷”，打开收集设置，修改或清除截止时间。如果问卷已暂停或达到回收上限，还需恢复收集或调整上限。'],
 ['如何查看数据或导出 Excel？','发布者可以从工作台进入统计分析和答卷明细。其他人需打开结果链接，登录后按用途申请查看或导出权限。']].map(([q,a])=>`<details><summary>${q}${icon('Plus',18)}</summary><p>${a}</p></details>`).join('')}</div></section>
 <section class="wrap closing"><div><h2>准备好第一道问题了吗？</h2><p>从空白问卷开始，或从 ${templates.length} 份模板中挑选。</p></div><a href="/create" class="primary">开始创建 ${icon('ArrowRight',18)}</a></section>`
 $('#fill').onclick=()=>openLink()
 $$('[data-scene]').forEach((b,i)=>b.onclick=()=>navigate('/templates?category='+(i+1)))
 bindWorkflow()
 bindCatalog()
 startDemo()
 if(['#features','#library','#applications'].includes(location.hash))$(location.hash)?.scrollIntoView()
}
// Prepare the next view before changing the visible page.
const isForm=/^(tourist|operator|q[a-f0-9]{16})$/.test(page)
const motionQuery=matchMedia('(prefers-reduced-motion: reduce)'),reducedMotion={get matches(){return motionQuery.matches||document.documentElement.dataset.motion==='reduce'}}
let navigation,disposeView=()=>{}
const scrollPositions=new Map()
const transitions=new WeakMap()
function reveal(element,compact=false){
 if(!element)return
 transitions.get(element)?.cancel()
 if(reducedMotion.matches||!element.animate)return
 const anim=element.animate(compact?[{opacity:.89},{opacity:1}]:
  [{opacity:.84,transform:'translateY(4px)'},{opacity:1,transform:'none'}],
  {duration:compact?115:180,easing:'cubic-bezier(.2,.74,.22,1)'})
 transitions.set(element,anim)
}
async function prepare(url,signal){
 const path=url.pathname.slice(1),query=url.searchParams
 const key=query.get('q')||''
 const get=(endpoint,body)=>api(endpoint,body,signal)
 const state=await get('session?q='+encodeURIComponent(key))
 const next={path,query,key,state,view:query.get('view')||(path==='create'?'create':path==='results'?'results':'overview')}
 next.desk=platform||['mine','create'].includes(path)||path==='results'&&!!state.user&&!!state.forms[key]?.access
 if(!next.desk||!state.user)return next
 const forms=state.forms
 const loadData=()=>{
  switch(next.view){
   case 'teams':return platform?undefined:get('teams',{action:'list'})
   case 'users':return platform?get('users'):undefined
   case 'overview':return get('trends')
   case 'create':{
    const id=query.get('edit')||query.get('copy')
    if(!platform&&id&&forms[id]?.owner&&!preset(id))return get('definition',{kind:id})
    return
   }
   case 'records':
   case 'results':{
    const keys=Object.keys(forms)
    next.key=key||keys.find(k=>forms[k].access)||keys[0]||''
    next.source=preset(next.key)&&query.get('source')==='original'?'original':'online'
    const form=forms[next.key]
    if(next.source==='original'&&form?.access&&form.migrated&&!form.original){
     next.source='online'
     query.set('source','online')
    }
    if(forms[next.key]?.access)return get('result/'+next.key+'/'+next.source)
   }
  }
 }
 const [requests,data]=await Promise.all([get('admin/requests'),loadData()])
 return {...next,requests,data}
}
function display(next){
 const samePublic=site?.name===next.state.site.name&&document.body.classList.contains('publicSite')&&session?.user===next.state.user
 const sameDesk=site?.name===next.state.site.name&&next.desk&&document.body.classList.contains('desk')&&session?.user===next.state.user
 disposeView();disposeView=()=>{}
 if(modal.open)modal.close()
 modal.replaceChildren()
 page=next.path;params=next.query;selected=next.key;view=next.view
 useSession(next.state)
 if(!sameDesk){
  document.body.className=''
 }
 if(next.desk){
  if(!session.user)return login()
  return workspace(next,sameDesk)
 }
 publicHeader(samePublic)
 publicFooter(true)
 if(page==='features')return featuresPage()
 if(page==='privacy')return privacyPage()
 if(page==='templates')return gallery()
 if(page==='about')return helpCenter()
 if(page==='results'&&location.hash.startsWith('#stats='))return sharedStatistics(location.hash.slice(7))
 if(page==='results')return resultCenter()
 home()
}
async function navigate(href,mode='push'){
 const url=new URL(href,location.href)
 navigation?.abort()
 const controller=navigation=new AbortController()
 const {signal}=controller
 main.setAttribute('aria-busy','true')
 const slow=setTimeout(()=>{
  if(!signal.aborted){
   document.body.classList.add('loadingView')
   if(initial&&main.querySelector('.loading'))main.querySelector('.loading').classList.add('loading119')
  }
 },180)
 const initial=!session
 let ready=false
 try{
  await window.flushSurveyDraft?.()
  if(signal.aborted)return
  const next=await prepare(url,signal)
  if(signal.aborted)return
  if(!initial&&mode!=='pop')scrollPositions.set(location.href,window.scrollY)
  if(mode==='push'&&url.href!==location.href)history.pushState(null,'',url)
  else if(url.href!==location.href)history.replaceState(history.state,'',url)
  ready=true
  const outgoing=work()?.firstElementChild
  display(next)
  if(!initial){
   if(mode!=='refresh'&&!url.hash)window.scrollTo(0,mode==='pop'?(scrollPositions.get(url.href)||0):0)
   if(!modal.open){
    const target=work()||main
    if(outgoing&&target.firstElementChild===outgoing){
     const observer=new MutationObserver(()=>{observer.disconnect();if(target.isConnected)reveal(target)})
     observer.observe(target,{childList:true})
     const dispose=disposeView
     disposeView=()=>{observer.disconnect();dispose()}
    }else reveal(target,mode==='refresh')
    main.focus({preventScroll:true})
   }
  }
 }catch(error){
  if(signal.aborted)return
  if(!initial&&[401,403].includes(error.status))return location.replace(url.href)
  if(!ready&&!initial&&(mode==='refresh'||mode==='push'&&location.href!==url.href)){
   toast(L('页面加载失败','Unable to load the page','ページの読み込みに失敗しました'))
   const notice=$('.toast.on')
   const retry=document.createElement('button')
   retry.className='retry112';retry.textContent=L('重试','Retry','再試行')
   retry.onclick=()=>{notice.classList.remove('on');navigate(href,mode)}
   notice.append(retry)
   clearTimeout(toastTimer);toastTimer=setTimeout(()=>notice.classList.remove('on'),8000)
   return
  }
  console.error(error)
  message('CircleAlert','暂时无法加载',esc(error.message),'重新加载',()=>location.reload())
 }finally{
  clearTimeout(slow)
  if(navigation===controller){
   navigation=null
   main.removeAttribute('aria-busy')
   document.body.classList.remove('loadingView')
  }
 }
}
const refreshView=()=>navigate(location.href,'refresh')
function bindNavigation(){
 history.scrollRestoration='manual'
 document.addEventListener('click',e=>{
  const link=e.target.closest('a[href]')
  if(!link||e.defaultPrevented||e.button!==0||e.ctrlKey||e.altKey||e.shiftKey||e.metaKey||link.target||link.hasAttribute('download'))return
  const url=new URL(link.href)
  if(url.origin!==location.origin||url.hash&&!['#features','#library','#applications'].includes(url.hash))return
  if(url.hash&&page===''){
   e.preventDefault()
   navigation?.abort()
   if(location.hash!==url.hash)history.pushState(null,'',url)
   $(url.hash)?.scrollIntoView({behavior:reducedMotion.matches?'instant':'smooth'})
   return
  }
  if(platform?url.pathname!=='/admin':!['/','/features','/templates','/about','/privacy','/results','/mine','/create'].includes(url.pathname))return
  e.preventDefault()
  if(matchMedia('(max-width:1000px)').matches)document.body.classList.remove('toggled')
  if(!navigation&&url.href===location.href&&!modal.open){window.scrollTo(0,0);return}
  navigate(url)
 })
 window.addEventListener('popstate',()=>{
  if(page===''&&location.pathname==='/'&&!navigation){
   if(['#features','#library','#applications'].includes(location.hash))$(location.hash)?.scrollIntoView()
   else window.scrollTo(0,0)
   return
  }
  navigate(location.href,'pop')
 })
}
async function init(){
 if(!isForm){
  bindNavigation()
  return navigate(location.href,'initial')
 }
 useSession(await api(sessionPath))
 publicHeader()
 document.body.classList.add("respond119")
 publicFooter()
 if(kinds.includes(page))return form()
 message('CircleAlert','问卷不存在','请确认您打开的链接是否正确。')
}
window.addEventListener('DOMContentLoaded',()=>init().catch(e=>{console.error(e);message('CircleAlert','暂时无法加载',esc(e.message),'重新加载',()=>location.reload())}))
window.addEventListener('pageshow',e=>{if(e.persisted&&!isForm)location.reload()})

// A self-contained, client-only walkthrough. No editing or response APIs are called.
const workflowSteps=[
 ['NotebookPen','编辑问卷','用模板起步，也可以从文档粘贴题目，按需设置题型和显示条件。',[
  ['ClipboardList','粘贴题目，批量录入'],['Shapes','搭配 17 种题型'],['ListFilter','按回答显示后续问题']
 ],'/create','开始设计'],
 ['Send','发放收集','通过链接和二维码邀请填写，设置回收上限和截止时间，随时调整收集状态。',[
  ['QrCode','分享链接和二维码'],['CalendarClock','设置截止时间与回收上限'],['Pause','暂停或恢复收集']
 ],'/mine?view=forms','管理问卷'],
 ['ChartPie','数据报表','按选项查看人数和占比，比较不同群体的回答，按权限分享和导出结果。',[
  ['ChartColumnBig','切换图表，查看选项占比'],['Table2','按人群交叉分析'],['ShieldCheck','管理查看与 Excel 导出权限']
 ],'/results','查看调查结果']
]
function workflowMarkup(){
 return `<section class="wf" id="features" aria-labelledby="wfTitle"><div class="wrap">
 <h2 id="wfTitle">三个步骤，完成一份问卷调查</h2>
 <div class="wf-tabs" role="tablist" aria-label="问卷调查流程">${workflowSteps.map(([ic,t],i)=>`<button type="button" role="tab" id="wfTab${i}" aria-controls="wfPanel">${icon(ic,21)}${t}</button>`).join('')}</div>
 <div id="wfPanel" role="tabpanel"><div class="wf-copy"></div>
 <div class="wf-visual"><div class="wf-window"><div class="wf-bar"><i></i><strong></strong><small>交互示例</small></div>
 <div class="wf-preview" id="wfDemo"></div></div></div></div>
 </div></section>`
}
function bindWorkflow(){
 const root=$('#features.wf')
 if(!root)return
 const tabs=[...root.querySelectorAll('[role=tab]')],panel=root.querySelector('#wfPanel')
 const copy=panel.querySelector('.wf-copy'),stage=panel.querySelector('.wf-preview'),caption=panel.querySelector('.wf-bar strong')
 const seen=new Map(),selected=[0,0,0]
 let preview
 const samplePath='/templates?preview=0'
 const sampleTitle='客户满意度调查'
 const choices=['非常满意','满意','一般','不满意']
 const field=(title,options,name,kind='radio')=>`<fieldset><legend>${title}</legend><div class="wf-answers">${options.map((t,i)=>`<label><input type="${kind}" name="${name}" value="${i}"><span>${t}</span></label>`).join('')}</div></fieldset>`
 const text='1. 您对本次服务满意吗？\nA. 非常满意\nB. 满意\nC. 一般\nD. 不满意\n\n2. 您还有哪些建议？'
 const englishText='1. How satisfied were you?\nA. Very satisfied\nB. Satisfied\nC. Neutral\nD. Dissatisfied\n\n2. Any suggestions?'
 function edit(){
  preview.innerHTML=`<div class="wf-columns">
   <div class="wf-inputPane">
    <div class="wf-heading"><b>${icon('ClipboardList',16)}批量录入</b><button type="button" class="wf-reset" aria-label="重置" title="重置">${icon('RefreshCw',15)}</button></div>
    <div class="wf-editor"><textarea aria-label="示例题目，可编辑" maxlength="360" spellcheck="false"></textarea><small data-raw></small></div>
   </div>
   <div class="wf-outputPane">
    <div class="wf-heading"><b>${icon('Eye',16)}填写预览</b><span class="wf-indicator" aria-hidden="true"></span></div>
    <div class="wf-live" role="region" aria-label="填写预览"></div>
   </div>
  </div>`
  const editor=preview.querySelector('textarea'),live=preview.querySelector('.wf-live')
  const reset=preview.querySelector('.wf-reset'),counter=preview.querySelector('.wf-editor small')
  function render(keepAnswers=true){
   const previous=keepAnswers?[...live.querySelectorAll('input')]:[]
   const rows=editor.value.trim().split(/\n\s*\n/).filter(Boolean)
   const top=live.scrollTop
   counter.textContent=editor.value.length+' / '+editor.maxLength
   live.innerHTML=rows.map((row,i)=>{
    const [prompt,...list]=row.split('\n').map(s=>esc(s.trim()))
    const number=prompt.match(/^(\d{1,3})[.、．)）]\s*/)
    const q=number?`<span class="wf-num">${number[1]}</span>${prompt.slice(number[0].length)}`:prompt
    return list.length?`<div data-raw>${field(q,list.map(s=>s.replace(/^[A-Z][.、．)）]\s*/i,'')),'wfReply'+i)}</div>`:`<label class="wf-text"><span data-raw>${q}</span><input type="text" name="wfReply${i}" maxlength="360" placeholder="请填写" autocomplete="off"></label>`
   }).join('')||'<p class="wf-empty">每题用空行分隔，选项各占一行。</p>'
   live.querySelectorAll('input').forEach(input=>{
    const last=previous.find(el=>el.name===input.name&&el.type===input.type&&(input.type==='text'||input.value===el.value))
    if(!last)return
    if(input.type==='text')input.value=last.value
    else input.checked=last.checked
   })
   live.scrollTop=keepAnswers?top:0
  }
  editor.oninput=()=>{editor.dataset.edited='1';render()}
  editor.syncSample=(preserve=true)=>{
   editor.value=L(text,englishText,'1. 今回のサービスに満足しましたか？\nA. とても満足\nB. 満足\nC. 普通\nD. 不満\n\n2. ご意見をお聞かせください。')
   render(preserve)
  }
  reset.onclick=()=>{delete editor.dataset.edited;editor.syncSample(false);editor.focus({preventScroll:true})}
  editor.syncSample()
 }
 function typesPreview(){
  preview.innerHTML=`<div class="wf-sheet"><b>${sampleTitle}</b>${field('1. 您对本次服务满意吗？',choices,'wfSingle')}${field('2. 您最看重哪些方面？',['响应速度','服务态度','解决能力','服务价格'],'wfMulti','checkbox')}<a class="link" href="${samplePath}">预览完整模板 ${icon('ArrowRight',16)}</a></div>`
 }
 function conditions(){
  preview.innerHTML=`<div class="wf-sheet"><b>条件显示</b>${field('您最近是否使用过在线客服？',['使用过','未使用过'],'wfBranch')}<div class="wf-next" aria-live="polite">选择一项，查看接下来的问题。</div></div>`
  const next=preview.querySelector('.wf-next')
  preview.querySelectorAll('input').forEach((el,i)=>el.onchange=()=>next.innerHTML=i?field('您更常用哪种服务渠道？',['电话','线下网点','其他'],'wfMethod'):field('在线客服解决了您的问题吗？',['已解决','部分解决','未解决'],'wfSolved'))
 }
 function sharePreview(){
  preview.innerHTML=`<div class="wf-share"><div><b>${sampleTitle}</b><p>扫码查看模板，了解手机作答体验。</p><a href="${samplePath}" class="link">查看模板 ${icon('ArrowUpRight',16)}</a></div><canvas aria-label="客户满意度调查模板二维码"></canvas></div><div class="wf-url"><span>${esc(publicOrigin()+samplePath)}</span><button>${icon('Copy',15)}复制链接</button></div>`
  const qr=new LocalQR(-1,0)
  qr.addData(publicOrigin()+samplePath);qr.make()
  const canvas=preview.querySelector('canvas'),n=qr.getModuleCount(),s=8
  canvas.width=canvas.height=(n+8)*s
  const ctx=canvas.getContext('2d')
  ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle='#102a53'
  for(let i=0;i<n;i++)for(let j=0;j<n;j++)if(qr.isDark(i,j))ctx.fillRect((j+4)*s,(i+4)*s,s,s)
  preview.querySelector('button').onclick=()=>copyLink(samplePath)
 }
 function settings(){
  preview.innerHTML=`<div class="wf-sheet wf-settings"><b>${sampleTitle} · 收集设置</b><label>截止时间（北京时间）<input type="datetime-local"></label><label>收集上限（份）<input type="number" min="0" value="200"></label><small>留空表示不限期，收集上限填 0 表示不限量。</small></div>`
 }
 function pause(){
  preview.innerHTML=`<div class="wf-sheet"><b>${sampleTitle}</b><div class="wf-state" aria-live="polite"></div><button class="soft"></button></div>`
  let active=true
  const button=preview.querySelector('button')
  function show(){
   preview.querySelector('.wf-state').innerHTML=active?`${icon('CircleCheck',26)}正在收集答卷`:`${icon('Pause',26)}已暂停，暂时无法提交`
   button.textContent=active?'暂停收集':'恢复收集'
  }
  button.onclick=()=>{active=!active;show()};show()
 }
 function reportPreview(cross=false){
  preview.innerHTML=`<div class="wf-report"><div><b>服务满意度</b><select aria-label="${cross?'选择人群':'图表类型'}">${(cross?['全部用户','首次使用','多次使用']:['环形图','条形图']).map(n=>`<option value="${esc(n)}">${n}</option>`).join('')}</select></div><div class="wf-chart"></div><small>示例数据 · 每项显示人数及占比</small></div>`
  const filter=preview.querySelector('select'),chart=preview.querySelector('.wf-chart')
  function plot(){
   const vals=cross?[[58,26,12,4],[24,10,4,2],[34,16,8,2]][filter.selectedIndex]:[58,26,12,4]
   const total=vals.reduce((a,b)=>a+b),colors=['#3270f4','#19c4aa','#ffbd4d','#97a8c8']
   const bars=!cross&&filter.selectedIndex===1
   let start=0
   const pie=vals.map((n,i)=>{let prev=start;start+=100*n/total;return `${colors[i]} ${prev}% ${start}%`}).join(',')
   chart.innerHTML=`${bars?'':`<div class="wf-donut" style="background:conic-gradient(${pie})"><div><strong>${total}</strong>份答卷</div></div>`}<div class="wf-key">${vals.map((n,i)=>`<div style="--series:${colors[i]}"><i></i>${choices[i]}${bars?`<span><em style="width:${100*n/total}%"></em></span>`:''}<strong>${n} 人</strong><small>${+(100*n/total).toFixed(1)}%</small></div>`).join('')}</div>`
  }
  filter.onchange=plot;plot()
 }
 function permissions(){
  preview.innerHTML=`<div class="wf-sheet"><b>结果访问权限</b>${field('选择授权范围',['仅查看','查看并导出'],'wfRights')}<div class="wf-next" aria-live="polite"></div></div>`
  preview.querySelectorAll('input').forEach((el,i)=>el.onchange=()=>preview.querySelector('.wf-next').textContent=i?'可查看统计和答卷明细，也可下载 Excel 文件。':'可查看统计和答卷明细，无法下载 Excel 文件。')
  preview.querySelector('input').click()
 }
 const demos=[[edit,typesPreview,conditions],[sharePreview,settings,pause],[()=>reportPreview(),()=>reportPreview(true),permissions]]
 function step(n){
  const [,label,desc,items,href,action]=workflowSteps[n]
  tabs.forEach((el,i)=>{el.tabIndex=i===n?0:-1;el.setAttribute('aria-selected',i===n)})
  panel.setAttribute('aria-labelledby',tabs[n].id)
  copy.innerHTML=`<div class="wf-count">0${n+1}<small> / 03</small></div><h3>${label}</h3><p>${desc}</p><div class="wf-options">${items.map(([ic,title])=>`<button>${icon(ic,19)}${title}${icon('ChevronRight',15)}</button>`).join('')}</div><a class="link" href="${href}">${action} ${icon('ArrowRight',16)}</a>`
  const buttons=copy.querySelectorAll('button')
  function choose(i){
   selected[n]=i
   buttons.forEach((el,j)=>el.setAttribute('aria-pressed',i===j))
   caption.textContent=items[i][1]
   const key=n+'-'+i
   // Keep trial answers when switching examples. Hidden panels stay in the
   // translation tree but are excluded from keyboard and screen reader navigation.
   for(const [id,node] of seen)node.hidden=id!==key
   preview=seen.get(key)
   if(!preview){
    preview=document.createElement('div')
    preview.className='wf-view'
    preview.dataset.demo=key
    stage.append(preview)
    seen.set(key,preview)
    demos[n][i]()
   }
   reveal(preview)
  }
  buttons.forEach((button,i)=>{
   button.setAttribute('aria-controls','wfDemo')
   button.onclick=()=>choose(i)
   button.onkeydown=e=>{
    const next={ArrowDown:(i+1)%buttons.length,ArrowRight:(i+1)%buttons.length,ArrowUp:(i+buttons.length-1)%buttons.length,ArrowLeft:(i+buttons.length-1)%buttons.length,Home:0,End:buttons.length-1}[e.key]
    if(next===undefined)return
    e.preventDefault();choose(next);buttons[next].focus()
   }
  })
  choose(selected[n])
 }
 tabs.forEach((tab,i)=>{
  tab.onclick=()=>step(i)
  tab.onkeydown=e=>{
   const n={ArrowLeft:(i+2)%3,ArrowRight:(i+1)%3,Home:0,End:2}[e.key]
   if(n===undefined)return
   e.preventDefault();step(n);tabs[n].focus()
  }
 })
 step(0)
}

// New templates are appended so older links and locally saved drafts keep their IDs.
templates.push(
 ['新品试用反馈','产品研究','试用后，您有多大意愿继续使用？','一定会|可能会|不确定|可能不会|不会','哪些体验影响了您的决定？','核心功能|上手难度|运行稳定性|价格|其他','请描述您最希望改进的一处体验。','Boxes'],
 ['购物渠道调查','消费研究','您最近一次购物使用了哪种渠道？','线下门店|品牌官网|综合电商|直播间|其他','选择这一渠道时，您主要考虑什么？','商品种类|送达时间|售后保障|折扣力度|支付便捷性','什么情况下您会尝试其他渠道？','ChartLine'],
 ['大学生阅读习惯调查','学术研究','过去一周，您有几天进行了课外阅读？','没有|1 至 2 天|3 至 4 天|5 至 7 天','您常通过哪些途径获得读物？','图书馆|书店|电子阅读平台|朋友借阅|其他','哪些因素会影响您的阅读安排？','BookOpen'],
 ['在线学习需求调查','教育培训','您偏好的单节课程时长是？','15 分钟以内|16 至 30 分钟|31 至 45 分钟|45 分钟以上','哪些课后支持对您有帮助？','答疑讨论|录播回看|配套练习|学习资料|其他','希望课程重点讲解哪些内容？','Monitor'],
 ['校园空间使用调查','校园调研','您最常在哪里进行课外学习？','图书馆|空教室|宿舍|校外场所|其他','选择学习地点时会考虑哪些条件？','安静程度|插座数量|开放时间|座位舒适度|交通便利性','请分享一条改善校园学习空间的建议。','School'],
 ['课外实践意向调查','校园调研','您每周能为实践活动安排多少时间？','不足 1 小时|1 至 3 小时|4 至 6 小时|6 小时以上','您想参加哪些类型的实践？','社区调研|参观访学|志愿服务|实习体验|创新竞赛','您希望通过实践获得哪些收获？','Compass'],
 ['门店购物体验评价','服务评价','您对本次到店体验是否满意？','非常满意|满意|一般|不满意|非常不满意','您希望门店优先改善哪些环节？','商品陈列|结账效率|导购服务|店内环境|暂无建议','请描述一个让您印象深刻的细节。','Building2'],
 ['在线客服满意度调查','服务评价','本次咨询是否解决了您的问题？','完全解决|部分解决|仍未解决|等待跟进','您认为客服在哪些方面表现较好？','响应及时|表述清楚|态度友好|方案可行|其他','我们还能提供哪些帮助？','MessageSquare'],
 ['配送服务回访','服务评价','商品是否在约定时间送达？','提前送达|准时送达|延迟送达|没有约定时间','您在意哪些配送细节？','包裹完好|送达通知|交接方式|配送速度|服务态度','请补充这次配送体验中的问题或建议。','Clock'],
 ['新员工入职反馈','团队管理','目前您对岗位职责的了解程度如何？','十分清楚|比较清楚|大致了解|仍不清楚','您还需要哪些支持？','办公系统介绍|岗位培训|导师指导|团队交流|其他','您希望优化入职流程中的哪个环节？','UserPlus'],
 ['会议效率评估','团队管理','本次会议是否达成了预期目标？','完全达成|基本达成|部分达成|未达成|不清楚目标','哪些方面值得优化？','材料准备|会议时长|议题安排|讨论方式|会后跟进','下一次会议可以做出什么改变？','Timer'],
 ['部门协作满意度调查','团队管理','您如何评价近期跨部门协作的效率？','很高|较高|一般|偏低|很低','哪些因素对协作影响较大？','需求清晰度|任务分工|反馈速度|信息同步|流程规范','请分享一个值得推广的协作做法。','UsersRound'],
 ['行业交流会报名','会议报名','您计划如何参会？','现场参加|线上观看|暂未确定','您希望参与哪些环节？','主题演讲|圆桌讨论|案例分享|自由交流','请填写参会时使用的称呼。','CalendarDays'],
 ['校园开放日预约','活动预约','您希望参加哪个时段的参观？','上午第一场|上午第二场|下午第一场|下午第二场','您想参观哪些场所？','教学楼|实验室|图书馆|体育场馆|生活园区','您还希望了解哪些校园信息？','School'],
 ['手作体验课报名','活动报名','您想参加哪类体验课？','陶艺|扎染|木作|插花','哪些时间您方便参加？','周三晚上|周六上午|周六下午|周日上午','请填写报名昵称。','Palette'],
 ['项目小组招募','团队招募','您最想承担哪项工作？','需求调研|方案设计|开发实施|测试验收|组织协调','您熟悉哪些协作方式？','线上讨论|文档共创|现场研讨|原型演示|其他','请简要介绍您的经验和期望。','Layers'],
 ['读书会成员登记','社群登记','您希望多久参加一次读书会？','每周|每两周|每月|不固定','您感兴趣的阅读主题有哪些？','文学|历史|自然科学|艺术|社会科学','请留下社群昵称，并推荐一本好书。','BookMarked'],
 ['校园赛事工作人员招募','活动招募','您希望负责哪个岗位？','签到接待|场地布置|秩序引导|摄影记录|后勤保障','哪些阶段您可以参与？','赛前筹备|比赛当天上午|比赛当天下午|赛后整理','请介绍与岗位相关的经验。','UserRoundCheck'],
 ['周末运动项目投票','活动投票','请选择您最想参加的项目。','羽毛球|乒乓球|篮球|健步走','哪些时段适合您？','周六上午|周六下午|周日上午|周日下午','是否有其他项目推荐？','Activity'],
 ['分享会选题投票','团队投票','您最想听哪个主题？','业务案例|工具技巧|成长经验|行业观察','您偏好哪些交流方式？','现场演示|圆桌讨论|问答互动|小组练习','请写下想向分享者提出的问题。','BookOpenCheck'],
 ['社群活动时间投票','社群投票','请选择最方便的活动日期。','周五|周六|周日','您可以参加哪些时间段？','上午|下午|晚上','如有特殊时间需求，请在这里说明。','CalendarRange'],
 ['海报设计评选','设计评选','您最喜欢哪款海报？','方案一|方案二|方案三','哪些元素最吸引您？','视觉构图|色彩搭配|文案内容|创意表达','您建议如何完善这款海报？','Palette'],
 ['产品命名投票','方案评选','您认为哪个名称最合适？','候选名称一|候选名称二|候选名称三','您看重名称的哪些特点？','便于记忆|读音顺口|贴合产品|辨识度高|寓意丰富','欢迎写下其他备选名称。','Text'],
 ['创意提案评选','方案评选','您最支持哪个提案？','提案一|提案二|提案三','您主要考虑了哪些因素？','创新程度|可行性|用户价值|实施成本|长期发展','您希望提案增加哪些内容？','Sparkles']
)
scenes[0][3].push(16,17,18,19,20,21)
scenes[1][3].push(28,29,30,31,32,33)
scenes[2][3].push(22,23,24,25,26,27)
scenes[3][3].push(34,35,36,37,38,39)

const catalogTopics=[
 ['客户满意度','Smile','回访门店、客服和配送体验，找出最需要改善的服务环节。',3,[0,11,22,23,24]],
 ['市场研究','ChartLine','了解消费习惯与品牌认知，让用户反馈参与新品决策。',1,[2,6,9,16,17]],
 ['活动报名','CalendarCheck','提前收集场次选择和参与意向，方便安排活动日程。',2,[1,8,28,29,30]],
 ['教育调研','BookOpenCheck','调查学习需求、阅读习惯和实践意向，规划教学内容。',1,[7,18,19,20,21]],
 ['员工与培训','UsersRound','从入职培训到跨部门协作，倾听团队成员的真实感受。',3,[4,25,26,27,3]],
 ['创意评选','Palette','比较作品和备选方案，既看票数，也了解选择的理由。',4,[13,15,37,38,39]],
 ['社团招募','UserPlus','按兴趣、经验和时间安排，为社团或项目组招募成员。',2,[5,10,31,32,33]],
 ['团队投票','ListChecks','一起决定活动内容、分享主题与聚会时间。',4,[12,14,34,35,36]]
]

function catalogArt(i){
 const paths=[
  '<circle cx="220" cy="100" r="63"/><path d="M190 87v-9m60 9v-9m-61 33q31 40 62 0"/>',
  '<path d="M90 105l34-26 32 8 43-42 39 13 57-38M90 141l34-28 32 6 43-34 39 10 57-40"/><circle cx="199" cy="45" r="8"/>',
  '<rect x="143" y="36" width="137" height="115" rx="13"/><path d="M143 66h137m-104-47v32m70-32v32m-72 44h75m-75 24h40"/>',
  '<path d="M103 56l111-41 113 41-113 44zM137 71v41q75 45 156 0V71M305 68v50"/>',
  '<circle cx="213" cy="65" r="31"/><circle cx="288" cy="76" r="23"/><path d="M144 150a69 50 0 0 1 138 0M262 115q52-20 70 32"/>',
  '<path d="M158 59l36-36h71l37 36-74 85zM158 59h144M194 23l34 121 37-121"/>',
  '<circle cx="205" cy="88" r="61"/><circle cx="205" cy="88" r="41"/><path d="M187 88h36M205 70v36M119 122l-51 30m188-96 41-24"/>',
  '<rect x="149" y="37" width="116" height="96" rx="15"/><path d="M181 83l27 26 72-79M99 104h20M84 83h35M57 62h62"/>'
 ]
 return `<svg viewBox="0 0 300 144" aria-hidden="true" focusable="false"><g fill="none" stroke="currentColor" stroke-width="5" stroke-linejoin="round" stroke-linecap="round" transform="rotate(-12 210 86)">${paths[i]}</g></svg>`
}
function catalogMarkup(){
 return `<section class="yc-apps" id="applications" aria-labelledby="ycAppTitle"><div class="wrap">
  <h2 id="ycAppTitle">应用场景</h2><p>按业务场景选择模板，预览后即可编辑</p>
  <div class="yc-grid">${catalogTopics.map(([name,ic,copy],i)=>`
   <a class="yc-use" href="#library" data-yc-topic="${i}" aria-label="查看${name}模板">
    ${icon(ic,31)}<h3>${name}</h3><p>${copy}</p>${catalogArt(i)}${icon('ArrowRight',25)}
   </a>`).join('')}</div>
 </div></section>
 <section class="wrap yc-library" id="library" aria-labelledby="ycTemplateTitle">
  <h2 id="ycTemplateTitle">问卷模板</h2><p>选择标题试填，从合适的模板开始创建问卷</p>
  <div class="yc-rail">
   <button type="button" class="yc-step" data-yc-shift="-1" aria-label="上一组模板" aria-controls="ycStrip">${icon('ChevronLeft',21)}</button>
   <div class="yc-strip" id="ycStrip">${catalogTopics.map(([name,ic,copy,category,ids],i)=>`
    <article class="yc-column" tabindex="-1">
     <h3>${name}</h3>
     ${ids.map(id=>`<button type="button" data-yc-preview="${id}" title="${esc(templates[id][0])}">${esc(templates[id][0])}</button>`).join('')}
     <a href="/templates?category=${category}">更多${scenes[category-1][0]} ${icon('ArrowRight',15)}</a>
    </article>`).join('')}</div>
   <button type="button" class="yc-step" data-yc-shift="1" aria-label="下一组模板" aria-controls="ycStrip">${icon('ChevronRight',21)}</button>
  </div>
  <a href="/templates" class="primary">浏览全部模板 ${icon('ArrowRight',17)}</a>
 </section>`
}
function bindCatalog(){
 const strip=$('#ycStrip'),columns=[...strip.children]
 const behavior=()=>reducedMotion.matches?'instant':'smooth'
 function position(i){
  strip.scrollTo({left:columns[i].offsetLeft-columns[0].offsetLeft,behavior:behavior()})
 }
 $$('[data-yc-topic]').forEach(link=>link.onclick=e=>{
  if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return
  e.preventDefault()
  const i=Number(link.dataset.ycTopic)
  columns.forEach((column,j)=>column.classList.toggle('yc-selected',j===i))
  columns[i].focus({preventScroll:true})
  position(i)
  $('#library').scrollIntoView({behavior:behavior()})
 })
 $$('[data-yc-shift]').forEach(b=>b.onclick=()=>{
  columns.forEach(column=>column.classList.remove('yc-selected'))
  const stride=columns[1].offsetLeft-columns[0].offsetLeft
  const step=Math.max(1,Math.round(strip.clientWidth/stride))
  const last=columns.length-step
  const current=Math.round(strip.scrollLeft/stride)
  const forward=Number(b.dataset.ycShift)>0
  position(forward?(current>=last?0:Math.min(last,current+step)):(current<=0?last:Math.max(0,current-step)))
 })
 $$('[data-yc-preview]').forEach(b=>b.onclick=()=>templatePreview(+b.dataset.ycPreview))
}
