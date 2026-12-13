// Public identity and the administrator's website settings.
let site,logo
const brand=(name)=>`<a class="brand" ${name==='云问卷'?'':'data-raw'} href="/" title="${esc(name)}"><img src="${session?.ops?.branded?'/api/logo':'/logo.svg'}" alt=""><b>${esc(name)}</b></a>`
function updatePortalTitle(heading){
 const headingByPage={features:'产品功能',templates:'模板中心',results:'调查结果',about:'帮助中心',privacy:'隐私说明'}
 const cn=heading||headingByPage[page]
 const translate=text=>document.documentElement.lang==='zh-CN'?text:translateText(text)
 const name=site.name==='云问卷'?translate(site.name):site.name
 const tagline=site.tagline==='在线问卷与数据分析平台'?translate(site.tagline):site.tagline
 document.title=cn?translate(cn)+' · '+name:name+' · '+tagline
}
function setIdentity(info){
 $('link[rel=icon]').href=session?.ops?.branded?'/api/logo':'/logo.svg'
 site=info
 logo=brand(site.name)
 $('meta[name="description"]').content=site.description
 updatePortalTitle()
}
function publicOrigin(){
 return site.domain?'https://'+site.domain:location.origin
}
function legalLine(info){
 const policeId=info.police.replace(/\D/g,'')
 return `<div class="legalLine"><span>© ${new Date().getFullYear()} <span ${info.company||info.name!=='云问卷'?'data-raw':''}>${esc(info.company||info.name)}</span></span>
 ${info.icp?`<a data-raw target="_blank" rel="noopener noreferrer" href="https://beian.miit.gov.cn/">${esc(info.icp)}</a>`:''}
 ${info.police?`<a data-raw target="_blank" rel="noopener noreferrer" href="https://beian.mps.gov.cn/#/query/webSearch?code=${policeId}">${icon('ShieldCheck',15)}${esc(info.police)}</a>`:''}</div>`
}
function contacts(info){
 return [info.email?`<a href="mailto:${esc(info.email)}">${icon('Mail',16)}${esc(info.email)}</a>`:'',
  info.phone?`<a href="tel:${info.phone.replace(/[^\d+]/g,'')}">${icon('Smartphone',16)}${esc(info.phone)}</a>`:''].join('')
}
function publicFooter(full=false){
 const support=contacts(site)
 $('footer').innerHTML=`<div class="wrap">
 ${full?`<div class="footGrid">
 <div>${logo}<p ${site.tagline==='在线问卷与数据分析平台'?'':'data-raw'}>${esc(site.tagline)}</p>${site.domain?`<a data-raw href="${publicOrigin()}" target="_blank" rel="noopener noreferrer">${esc(site.domain)}</a>`:''}${support}</div>
 <div><b>产品服务</b><a href="/features">产品功能</a><a href="/#applications">应用场景</a><a href="/templates">模板中心</a><a href="/create">创建问卷</a></div>
 <div><b>问卷模板</b>${scenes.map(([t],i)=>`<a href="/templates?category=${i+1}">${t}</a>`).join('')}</div>
 <div><b>个人工作台</b><a href="/mine?view=forms">我的问卷</a><a href="/mine?view=shared">与我共享</a><a href="/mine?view=approval">权限审批</a><a href="/mine?view=account">账号设置</a></div>
 <div><b>帮助与支持</b><a href="/about">帮助中心</a><a href="/results">调查结果</a><a href="/privacy">隐私说明</a><a href="/about?guide=4">版本更新</a></div>
 </div>`:`<div class="compactLinks"><a href="/" ${site.name==='云问卷'?'':'data-raw'}>${esc(site.name)}</a><a href="/about">帮助中心</a><a href="/privacy">隐私说明</a></div>`}
 ${legalLine(site)}</div>`
}
function privacyPage(){
 updatePortalTitle('隐私说明')
 main.innerHTML=`<div class="narrow"><section class="panel article"><h1>隐私说明</h1>
 <p><span ${site.company||site.name!=='云问卷'?'data-raw':''}>${esc(site.company||site.name)}</span>提供问卷创建、收集和分析服务。填写前请了解问卷发布者说明的调查用途。</p>
 <h3>提交问卷会记录什么？</h3><p>提交时会保存作答内容、IP 地址、开始时间、提交时间和填写时长，供发布者核验回收情况。请避免填写与调查无关的个人信息。</p>
 <h3>谁可以查看答卷？</h3><p>发布者和平台管理员可以查看问卷及答卷详情。其他人可通过获批的权限、团队项目或统计分享链接查看授权内容。发布者可单独授权查看 IP，请勿转发受限链接。</p>
 <h3>账号和草稿如何保存？</h3><p>编辑草稿自动同步到账号，离线时可能在本机留存恢复副本。允许续填时，浏览器默认暂存未提交的回答 24 小时，签名和附件除外。免登录限填或修改时，本站在浏览器中保存随机 Cookie，最长一年。共用浏览器的其他人可能查看或修改原答卷，请避免在公用设备填写敏感内容。清除 Cookie 后可能无法找回原答卷。使用账号识别时，会关联登录账号以核对次数和修改权限，报表不显示填写账号。渠道链接会记录打开、开始和提交情况。</p>
 <h3>如何反馈数据问题？</h3><p>请联系问卷发布者，提供问卷链接和大致提交时间，方便核对。${contacts(site)?'<span>也可以通过下方联系方式向平台反馈。</span>':''}</p>
 <div class="contactList">${contacts(site)}</div><a class="primary" href="/about">帮助中心 ${icon('ArrowRight',16)}</a></section></div>`
}
function websiteSettings(){
 const field=(name,label,max,placeholder='',hint='')=>{
  const required=['name','tagline','description'].includes(name)
  return `<label class="settingField ${name==='description'?'wideField':''}"><span>${label}${required?'<em> *</em>':''}</span>
  <input name="${name}" value="${esc(site[name])}" maxlength="${max}" placeholder="${placeholder}" ${required?'required':''} ${name==='email'?'type="email"':''}>
  ${hint?`<small>${hint}</small>`:''}</label>`
 }
 work().innerHTML=heading('网站设置',`<a href="/" target="_blank" rel="noopener" class="btn">${icon('ArrowUpRight',16)}查看官网</a>`)+`
 <form id="siteSettings"><div class="settingGrid"><div class="settingPanels">
 <section class="box"><h3>${icon('Monitor',19)}网站信息</h3><div class="settingFields">
 ${field('name','网站名称',20)}${field('tagline','网站简介',40)}
 ${field('description','网页描述',160,'用于网页摘要')}
 ${field('domain','网站域名',150,'www.example.com','保存后，分享链接和二维码将使用此域名及 HTTPS。留空则使用当前访问地址。')}
 ${field('company','主办单位或版权方',80,'填写完整名称','留空时使用网站名称。')}</div></section>
 <section class="box"><h3>${icon('Palette',19)}品牌页面</h3><div class="settingFields">
 ${field('loginTitle','登录页标题',40)}${field('loginIntro','登录页说明',90)}
 ${field('surveyBrand','问卷页署名',48)}${field('accent','品牌色',7,'#2459CF')}
 ${field('doneTitle','提交成功标题',36)}${field('doneNote','提交成功说明',120)}
 </div><div id="brandPreview119" data-raw></div></section>
 <section class="box"><h3>${icon('ShieldCheck',19)}备案信息</h3><div class="settingFields">
 ${field('icp','ICP备案号',48,'请输入完整的备案号','页脚链接至工信部备案查询。')}
 ${field('police','公安联网备案号',60,'请输入完整的公安备案号','页脚按备案号中的数字生成查询链接。')}</div></section>
 <section class="box"><h3>${icon('Mail',19)}公开联系方式</h3><div class="settingFields">
 ${field('email','联系邮箱',100,'用于接收用户反馈')}
 ${field('phone','联系电话',32,'可填写客服电话')}</div></section>
 </div><div class="settingSide"><section class="box"><h3>${icon('Eye',19)}页脚预览</h3>
 <div id="sitePreview" data-raw></div><p>保存后对所有访客公开。选填项留空时不会展示。</p>
 <div role="alert" id="siteError"></div><button class="primary wide" type="submit">${icon('Save',17)}保存网站设置</button><button class="link wide" type="reset">撤销未保存的修改</button></section>
 </div></div></form>`
 const form=$('#siteSettings'),submit=form.querySelector('[type=submit]'),error=$('#siteError')
 const getValues=()=>Object.fromEntries(new FormData(form))
 function preview(){
  const info=getValues()
  experience119.preview(info)
  $('#sitePreview').innerHTML=`${brand(info.name)}<p>${esc(info.tagline)}</p><div class="previewHost">${esc(info.domain)}</div>
   <div class="contactList">${contacts(info)}</div>${legalLine(info)}`
 }
 preview();form.oninput=preview
 form.onreset=()=>{error.textContent='';setTimeout(()=>{if(form.isConnected)preview()},0)}
 form.onsubmit=async event=>{
  event.preventDefault()
  submit.disabled=true;error.textContent=''
  try{
   const saved=await api('site',getValues())
   if(!form.isConnected)return
   session.site=saved;setIdentity(saved)
   document.title='网站设置 · '+site.name
   $('.logoRow .brand').outerHTML=logo
   for(const [key,value] of Object.entries(saved)){
    const input=form.elements.namedItem(key)
    input.value=input.defaultValue=value
   }
   preview();toast('网站信息已保存')
  }catch(e){error.textContent=e.message}
  finally{submit.disabled=false}
 }
}


function pageIntro(mark,title,copy,action='',art=''){
 document.body.classList.add('innerSite')
 updatePortalTitle(title)
 return `<section class="pageIntro"><div class="wrap">
 <div><div class="crumb"><a href="/">首页</a>${icon('ChevronRight',14)}${title}</div>
 <h1>${title}</h1><p>${copy}</p>${action}</div>
 <div class="pageArt" aria-hidden="true"><span></span><div>${art||icon(mark,72)}</div><i>${icon('Check',30)}</i><b>${icon('Sparkles',29)}</b></div>
 </div></section>`
}
function featuresPage(){
 const modes=[
 ['ClipboardPenLine','设计问卷','从一份模板开始','选择单选、多选、评分或矩阵等题型。用条件显示控制后续问题，在发布前预览不同的作答路径。','预览问卷模板','/templates',
 `<div class="sampleTop">${icon('ClipboardList')}客户满意度调查</div><div class="demoQuestion">你对本次服务满意吗？</div><div class="choiceLine">${['非常满意','比较满意','一般','不满意'].map((t,i)=>`<label><input type="radio" name="experience" value="${i}" ${i===0?'checked':''}>${t}</label>`).join('')}</div><small>试选一个答案，了解填写体验</small>`],
 ['Send','发布收集','随时掌握收集进度','使用链接或二维码发放问卷，按需设置填写次数、提交后修改和截止时间。','管理我的问卷','/mine?view=forms',
 `<div class="sampleTop">${icon('Settings2')}收集设置</div><div class="optionRows"><span>收集状态<b id="demoStatus">收集中</b></span><span>回收上限<b>不限</b></span><button id="demoPause" class="soft">暂停收集</button></div>`],
 ['ChartColumnBig','统计分析','从每个选项了解反馈','查看各选项的答题人数和比例，按提交日期、答案筛选样本，也可以选择两道题进行交叉分析。','查看调查结果','/results',
 `<div class="sampleTop">${icon('ChartBar')}满意度分布</div><div class="demoBars">${['非常满意','比较满意','一般','不满意'].map((v,i)=>`<div>${v}<span><i style="width:${[62,24,10,4][i]}%"></i></span>${[62,24,10,4][i]}%</div>`).join('')}</div>`],
 ['ShieldCheck','权限协作','按需开放问卷结果','分享结果链接后，申请人登录并说明用途。发布者可以单独批准查看、导出权限，或撤销已授予的访问权限。','查看权限申请','/mine?view=approval',
 `<div class="sampleTop">${icon('LockKeyhole')}访问范围</div><div class="optionRows"><span>未获授权<b>需申请</b></span><span>仅查看<b>浏览统计与答卷</b></span><span>查看并导出<b>下载 Excel</b></span></div>`]
 ]
 main.innerHTML=pageIntro('Boxes','产品功能','设计问卷、分享链接、分析答卷和管理权限，在同一个工作台完成。',`<a class="primary" href="/create">创建问卷 ${icon('ArrowRight',16)}</a>`)+
 `<div class="wrap innerContent"><div class="modeTabs">${modes.map(([ic,t],i)=>`<button data-feature="${i}">${icon(ic,20)}${t}</button>`).join('')}</div><section id="modePanel"></section>
 <div class="nextLinks"><a href="/templates">${icon('BookOpen')}浏览问卷模板 ${icon('ArrowRight',16)}</a><a href="/about">${icon('CircleHelp')}查看操作指南 ${icon('ArrowRight',16)}</a></div></div>`
 function choose(i){
  const [,label,heading,copy,action,url,preview]=modes[i]
  $$('[data-feature]').forEach((b,n)=>b.setAttribute('aria-pressed',n===i))
  const panel=$('#modePanel')
  panel.innerHTML=`<div><small>${label}</small><h2>${heading}</h2><p>${copy}</p><a class="link" href="${url}">${action} ${icon('ArrowRight',16)}</a></div>
   <div class="sampleStage"><div class="samplePaper"><em>功能示例</em>${preview}</div></div>`
  if($('#demoPause'))$('#demoPause').onclick=e=>{
   const paused=e.currentTarget.dataset.paused!=='1'
   e.currentTarget.dataset.paused=paused?'1':'0'
   e.currentTarget.textContent=paused?'恢复收集':'暂停收集'
   $('#demoStatus').textContent=paused?'已暂停':'收集中'
  }
  reveal(panel)
 }
 $$('[data-feature]').forEach((b,i)=>b.onclick=()=>choose(i))
 choose(0)
}
function resultCenter(){
 const f=session.forms[selected]
 if((f?.requestsOff||f?.privateResults)&&!f.access)return accessGate()
 const title=f?titles[selected]:'打开问卷结果'
 const waiting=f?.request?.state==='pending'
 const message=f?(waiting?'发布者正在审核你的申请。审核通过后，再次打开此链接即可查看。':session.user?'查看此问卷需要发布者授权，请说明访问用途。':'请先登录普通用户账号，再向问卷发布者申请查看或导出权限。'):selected?'未找到对应问卷，请核对发布者发送的链接。':'粘贴发布者提供的结果链接或填写链接。'
 main.innerHTML=pageIntro('FileChartColumn','调查结果','按问卷单独授权，只有获批的用户才能查看结果。')+
 `<div class="wrap innerContent"><section class="resultsBox">
 <div class="lookup"><span class="glyph">${icon(f?'LockKeyhole':'Link2',25)}</span><h2 ${f?'data-raw':''}>${title}</h2><p>${message}</p>
 ${f?`<button id="go" class="primary">${waiting?'刷新申请状态':session.user?'申请结果权限':'登录并申请权限'}</button>`:
 `<form id="lookup"><input required aria-label="问卷链接" placeholder="粘贴问卷链接" type="text" name="url"><button class="primary">打开结果 ${icon('ArrowRight',16)}</button></form><div class="error" role="alert"></div>`}
 <div class="lookupLinks"><a href="/mine?view=forms">我的问卷</a><a href="/mine?view=shared">与我共享</a></div></div>
 <div class="accessSteps"><h3>如何查看结果？</h3>${[['打开链接','使用发布者分享的问卷链接。'],['申请权限','登录后选择仅查看或查看并导出。'],['查看分析','审批通过后在“与我共享”中打开。']].map(([t,d],i)=>`<div><b>${i+1}</b><div><strong>${t}</strong><p>${d}</p></div></div>`).join('')}</div></section></div>`
 if(f)$('#go').onclick=waiting?refreshView:()=>apply(selected)
 else $('#lookup').onsubmit=e=>{
  e.preventDefault()
  try{
   const u=new URL(e.target.elements.url.value.trim(),location.origin)
   const id=u.pathname==='/results'?u.searchParams.get('q'):u.pathname.slice(1)
   if(![location.origin,publicOrigin()].includes(u.origin)||!/^(tourist|operator|q[a-f0-9]{16})$/.test(id))throw Error()
   navigate('/results?q='+id)
  }catch{$('.lookup .error').textContent='请粘贴本站有效的问卷链接。'}
 }
}
const guides=[
 ['NotebookPen','创建与编辑',[
 ['如何创建并发布第一份问卷？','登录后选择“创建问卷”，填写标题和说明。添加题目并设置必答项，点击“预览”检查后再发布。','/create','创建问卷'],
 ['怎样从模板开始？','进入模板中心，按用途选择分类，预览后点击“使用模板”。你可以修改题目、选项和主题。','/templates','浏览模板'],
 ['草稿保存在哪里？','联网后草稿会自动保存到账号，可从我的问卷进入草稿箱。离线恢复副本只保留在原设备，清除浏览器数据前请确认已同步。'],
 ['发布后还能修改题目吗？','问卷尚未收到答卷时，可在收集设置中选择“编辑题目”。已有答卷时，请复制问卷后修改，原有答卷保留在原问卷中。']]],
 ['Send','分享与填写',[
 ['怎样下载问卷二维码？','进入“我的问卷”，点击“分享”。在弹窗中选择“保存二维码”，也可复制填写链接。','/mine?view=forms','我的问卷'],
 ['收到链接后需要注册吗？','公开问卷可以免登录填写。若以浏览器识别，请使用同一浏览器重新打开并保留 Cookie。'],
 ['如何控制问卷回收数量？','打开问卷设置，填写在线答卷上限。填 0 表示不限制。达到上限后问卷会停止接收新答卷。'],
 ['提示问卷过期怎么办？','请联系发布者。发布者可在问卷设置中修改或清除截止时间。时间按北京时间计算。']]],
 ['ChartColumnBig','分析与导出',[
 ['如何查看每道题的答题比例？','在统计分析中选择问卷，切换条形图或环形图。可按选项、日期和关键词筛选，或进入交叉分析比较两道题。','/mine?view=results','查看统计'],
 ['如何查看单份答卷？','在工作台进入“答卷明细”，选择问卷，点击某行的“查看详情”。发布者还可以查看已记录的填写时间和 IP。'],
 ['为什么没有导出按钮？','需要发布者或导出权限。已获得查看权限的用户可以在结果页进一步申请导出。可选择下载全部答卷或单独导出筛选结果。']]],
 ['ShieldCheck','账号与权限',[
 ['如何申请查看调查结果？','粘贴问卷链接，登录后填写申请理由，等待发布者审批。','/results','打开调查结果'],
 ['如何撤销访问权限？','发布者在权限审批中找到已通过的申请，点击“撤销权限”。已经下载的文件无法收回。','/mine?view=approval','权限审批'],
 ['如何修改用户名和密码？','打开工作台的账号设置。修改用户名需验证当前密码，修改密码后其他设备会退出登录。','/mine?view=account','账号设置'],
 ['提交问卷会记录哪些信息？','提交后会保存回答、IP、填写时刻和时长。请阅读隐私说明，了解数据的使用范围。','/privacy','隐私说明']]]
]
function helpCenter(){
 main.innerHTML=pageIntro('BookOpenCheck','帮助中心','查找操作步骤，解决问卷创建、收集和数据分析中的问题。',`<label class="guideSearch">${icon('Search')}<input type="search" placeholder="搜索问题，例如「导出」" aria-label="搜索帮助"></label>`)+
 `<div class="wrap innerContent guideLayout"><div><div class="guideNav">${guides.map(([ic,t],i)=>`<button data-guide="${i}">${icon(ic,18)}${t}${icon('ChevronRight',15)}</button>`).join('')}</div>
 ${contacts(site)?`<div class="guideContact"><h3>联系平台</h3><div class="contactList">${contacts(site)}</div></div>`:''}</div>
 <div id="guideText"></div></div>`
 let current=guides[params.get('guide')]&&/^\d$/.test(params.get('guide'))?Number(params.get('guide')):0
 const input=$('.guideSearch input')
 function show(){
  const term=input.value.trim().toLowerCase()
  const rows=term?guides.flatMap(g=>g[2]).filter(q=>q.slice(0,2).flatMap(s=>[s,window.translateText(s)]).join(' ').toLowerCase().includes(term)):guides[current][2]
  $$('[data-guide]').forEach((b,i)=>b.setAttribute('aria-pressed',!term&&i===current))
  if(!term&&current===4)return releaseArchive()
  $('#guideText').innerHTML=`<h2>${term?'搜索结果':guides[current][1]}<small>${rows.length} 个问题</small></h2>
   ${rows.map(([title,copy,url,action],i)=>`<details ${i===0?'open':''}><summary>${title}${icon('ChevronDown',18)}</summary><p>${copy}</p>
   ${url?`<a class="link" href="${url}">${action} ${icon('ArrowRight',14)}</a>`:''}</details>`).join('')||'<p>未找到相关内容，请换个关键词，或选择其他分类。</p>'}`
 }
 input.oninput=show
 $$('[data-guide]').forEach((b,i)=>b.onclick=()=>{current=i;input.value='';history.replaceState(null,'','/about?guide='+i);show();reveal($('#guideText'))})
 show()
}
guides[0][2].push(
['如何使用批量录题？','进入创建问卷页面，打开批量录题，参照示例粘贴从 Word 等文档复制的纯文本。先核对预览中的题型和选项，再追加至当前草稿。','/create','开始创建'],
 ['模板收藏保存在什么位置？','在模板中心点击星标，收藏会保留在当前浏览器。切换设备或清理浏览器数据后需要重新收藏。','/templates?category=5','打开我的收藏'])
// Archive dates follow the product roadmap, independently of server deployment dates.
const productHistory=[
 ["1.19.0", "", "新增", "批量编辑、分组分析与账号安全", "支持题组编辑、组合条件、随机顺序和选项配额。新增分组报表、品牌页面与二次验证，优化手机填写与暂存体验。"],
 ["1.18.0", "", "新增", "问卷整理、团队任务与报告订阅", "批量整理问卷，分派团队任务，订阅周报和月报。新增报告排版、问卷主题预设和管理员运营数据。"],
 ["1.17.0", "", "新增", "报告对比、逻辑视图与大屏设置", "并排查看两期报告，试走问卷分支，自定义大屏布局与轮播，在团队动态中定位问卷。"],
 ["1.16.0", "", "新增", "发布检查、答卷复核与数据大屏", "检查题目与跳题路径，按提示复核答卷。新增自动刷新大屏、多语言分享链接和日志筛选导出。"],
 ["1.15.0", "", "新增", "团队模板、问卷设计与收集提醒", "复用项目模板，自定义问卷封面与跳题逻辑。支持收集提醒、地区分组和填写时长分析。"],
 ["1.14.0", "", "新增", "数据看板与定期报告", "自选展示题目，生成周报和月报，按权限导出 PDF。交叉分析支持分组条形图。"],
 ["1.13.0", "", "新增", "团队项目与版本恢复", "邀请成员协作编辑，分别设置查看、发布和导出权限。支持共享筛选、编辑冲突提醒与历史版本恢复。"],
 ['1.12.0','','优化','移动体验与一键导出','改进页面过渡和手机布局，支持一键导出筛选结果、按需附加字段和统计分享预览。'],
 ['1.11.3','','优化','答卷浏览和导出体验优化','切换答卷时保留翻页栏，导出时可选 IP 和时间字段。优化了下拉菜单、页面切换和账号搜索。'],
 ['1.11.2','','优化','统计分享与管理工具','免登录分享问卷统计，分别授权查看答卷、开放题原文、IP 地址和导出数据。管理员可重置用户密码、编辑公告内容和展示时间。优化品牌上传和页脚预览。'],
 ['1.11.1','','优化','自动保存与答卷修改','编辑时自动同步。支持重新打开问卷继续填写，按账号限制提交次数，或修改本人已提交的回答。'],
 ['1.11.0','','编辑器','分页设计和交叉分析','从题库插入题目，分页收集回答。用多条件筛选比较不同群体的选择。'],
 ['1.10.1','','优化','问卷权限与界面优化','按需限制复制、共享和导出，按真实题型预览模板。'],
 ['1.10.0','','优化','多语言问卷与快捷切换','在页眉切换语言和明暗模式，为同一份问卷发布多种译文。'],
 ['1.9.0','','工作台','外观、语言与答卷审阅','保存个人显示偏好，分栏查看答卷和题目。'],
 ['1.7.0','','交互升级','回收趋势支持逐点查看','在趋势图上移动鼠标或在手机上滑动，查看日期、来源和环比变化。切换柱状图，或从明细进入单月的每日趋势。','/mine','打开工作台'],
 ['1.6.1','','修复','减少页面切换时的闪烁','切换菜单时保留侧栏，在内容就绪后更新页面。快速切换时取消上一个页面的请求。'],
 ['1.6.0','','数据分析','按渠道看问卷回收情况','分别查看渠道的打开、开始和提交数量。查看未标记渠道时，较早的答卷保留为未区分来源。'],
 ['1.5.5','','修复','修正开放题的空白展示','空白的其他建议统一显示为“无”。原有建议保留原文，空白项不计入实际作答人数。'],
 ['1.5.4','','优化','手机查看单份答卷','手机上用摘要卡浏览答卷，点开后可连续查看上一份和下一份，无需反复返回列表。'],
 ['1.5.3','','修复','避免重复提交','弱网下提交超时后先确认问卷是否已收到，再决定是否重试，同一次提交只计一份。'],
 ['1.5.2','','优化','按条件导出数据','导出前查看筛选范围和答卷数量，保留全量下载与筛选结果两种选择。'],
 ['1.5.1','','修复','区分多选题的两种占比','条形图按本题作答人数计算各项比例，环形图按选择总人次展示构成。'],
 ['1.5.0','','数据分析','对比不同时段的回答','选择两个日期区间，保留相同的筛选条件，按题查看选项占比变化。','/mine?view=results','进入统计分析'],
 ['1.4.4','','优化','补充答卷复核记录','对需要核对的答卷添加状态和备注。复核不改变答卷原文和有效数量。'],
 ['1.4.3','','修复','切换答案后清理隐藏题','修改前置选项后，跳过的题目不再提交旧答案，填写进度同步更新。'],
 ['1.4.2','','优化','按时间安排问卷收集','设置开放时间、截止时间和回收上限。未开放、已截止与已满额分别显示原因。'],
 ['1.4.1','','修复','保护不同设备上的草稿','同一问卷出现多个编辑版本时，先提示冲突，支持另存副本后继续修改。'],
 ['1.4.0','','工作台','更快找到常用问卷','使用文件夹、标签和置顶整理问卷，按名称搜索，在列表与卡片之间切换。','/mine?view=forms','管理我的问卷'],
 ['1.3.4','','优化','限定结果授权期限','审批时可以设置授权到期时间，按需开放仅查看或查看并导出权限。'],
 ['1.3.3','','修复','保留离开页面前的填写进度','允许续填的问卷可选择在当前设备暂存进度。重新打开问卷后先确认收集状态。'],
 ['1.3.2','','优化','二维码与分享海报','按发放渠道保存二维码和海报，使用手机预览填写页面。'],
 ['1.3.1','','修复','区分试填与正式答卷','通过编辑器预览时检查跳题和显示逻辑，试填结果不进入正式报表。'],
 ['1.3.0','','编辑器','桌面与手机双端预览','在编辑器中管理题目和属性。发布前预览两种屏幕下的排版，检查必答项和跳题路径。','/create','创建问卷'],
 ['1.2.0','','工作台','账号验证与云端草稿','支持图片验证码、账号草稿、渠道二维码、答卷复核和筛选导出。'],
 ['1.0.0','','基础功能','从模板开始创建问卷','选择模板试填或批量录入题目，发布问卷后通过链接收集回答并查看结果。','/templates','浏览模板']
]
function plannedArchive({dates,items,version}){
 const host=$('#archiveBody')
 const notes=new Map(items.filter(r=>r.state==='published').map(r=>[r.version,r]))
 const summaries=new Map(productHistory.map(row=>[row[0],row]))
 const versions=Object.keys(dates).filter(v=>notes.has(v)||summaries.has(v))
 const datestr=v=>dates[v]+' '+(notes.get(v)?.displayTime||'')
 versions.sort((a,b)=>datestr(b).localeCompare(datestr(a))||b.localeCompare(a,'en',{numeric:true}))
 const years=new Set(versions.map(v=>dates[v].slice(0,4)))
 host.innerHTML=`<div class="releaseTop"><h2>产品沿革</h2><div role="group" aria-label="按年份查看">${['全部',...years].map(y=>`<button data-year="${esc(y)}">${esc(y)}</button>`).join('')}</div></div>
 <p class="archiveNote">版本沿革按产品规划日期整理，实际部署时间以站点上线记录为准。</p>
 <div id="releaseList"></div>`
 function filter(y){
  for(const b of host.querySelectorAll('[data-year]'))b.setAttribute('aria-pressed',b.dataset.year===y)
  const visible=versions.filter(v=>y==='全部'||dates[v].startsWith(y))
  $('#releaseList').innerHTML=visible.map(v=>{
   const [,,tag,title,copy,url,action]=summaries.get(v)||[]
   const note=notes.get(v)
   const content=title?`<div><div class="releaseTitle"><b>${title}</b><small data-tag="${tag}">${tag}</small></div>
   <p>${copy}</p>${url?`<a class="link" href="${url}">${action} ${icon('ArrowRight',14)}</a>`:''}</div>`:releaseCopy(note)
   return `<article class="releaseItem ${v===version?'isLatest':''}"><div>${releaseDate(note||{released:dates[v]})}<span>v${esc(v)}</span></div>${content}</article>`
  }).join('')
 }
 for(const b of host.querySelectorAll('[data-year]'))b.onclick=()=>{filter(b.dataset.year);reveal($('#releaseList'))}
 filter('全部')
}
guides.push(['FileClock','版本更新',productHistory.map(([v,date,tag,title,copy,url,action])=>[`v${v} · ${title}`,copy,url,action])])
