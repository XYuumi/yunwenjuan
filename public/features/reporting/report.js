window.words({
 '发布者已关闭权限申请':'The publisher has closed access requests.',
 '发布者已关闭导出申请':'The publisher has disabled export requests.',
 '已限制复制':'Copying restricted',
 '发布者已限制复制、拖动和打印问卷结果。':'The publisher has restricted copying, dragging and printing survey results.'
})
window.jaWords({
 '发布者已关闭权限申请':'公開者がアクセス申請の受付を停止しています。',
 '发布者已关闭导出申请':'公開者が出力権限の申請受付を停止しています。',
 '已限制复制':'コピー制限中',
 '发布者已限制复制、拖动和打印问卷结果。':'公開者により、アンケート結果のコピー、ドラッグ、印刷が制限されています。'
})
const reportManager=f=>!!(session.admin||f.owner)
const reportExportEnabled=f=>f.access==='export'&&(reportManager(f)||(!f.exportOff&&!f.noCopy))
const reportRequestClosed=f=>!!(f?.requestsOff||f?.privateResults)
const exportRequestClosed=f=>reportRequestClosed(f)||f.exportOff||f.noCopy

// A browser-side deterrent for shared reports. Authorization stays on the server.
function protectReport(signal,root=work()){
 const body=document.body
 root.classList.add('guardedReport')
 body.classList.add('guardedResults')
 const protectedNode=node=>node&&(root.contains(node)||(modal.open&&(modal.classList.contains('insPhone')||modal.classList.contains('statDetail'))&&modal.contains(node)))
 const editable=el=>el?.closest?.('input,textarea,[contenteditable=true]')
 const activeSelection=()=>{
  const selection=window.getSelection()
  if(!selection||selection.isCollapsed)return false
  if(protectedNode(selection.anchorNode)||protectedNode(selection.focusNode))return true
  return selection.rangeCount&&selection.getRangeAt(0).intersectsNode(root)
 }
 const listen=(type,handler)=>document.addEventListener(type,handler,{signal,capture:true})
 for(const type of ['copy','cut','dragstart','selectstart','contextmenu']){
  listen(type,e=>{
   if(editable(e.target)||((type==='copy'||type==='cut')&&editable(document.activeElement)))return
   if(protectedNode(e.target)||(['copy','cut','dragstart'].includes(type)&&activeSelection()))e.preventDefault()
  })
 }
 listen('keydown',e=>{
  if(!(e.ctrlKey||e.metaKey)||e.isComposing)return
  const key=e.key.toLowerCase()
  if(key==='p'){e.preventDefault();toast('发布者已限制复制、拖动和打印问卷结果。');return}
  if(editable(e.target)||editable(document.activeElement))return
  if((key==='c'||key==='x')&&(protectedNode(e.target)||activeSelection()))e.preventDefault()
 })
 signal.addEventListener('abort',()=>{
  root.classList.remove('guardedReport')
  body.classList.remove('guardedResults')
 },{once:true})
}
function reportOptions(list,active){
 return list.map(([v,label,translate])=>`<option ${v!==''&&!translate?'data-raw':''} value="${esc(v)}" ${String(active)===String(v)?'selected':''}>${esc(label)}</option>`).join('')
}
function apply(k){
 const f=session.forms[k]
 if(reportRequestClosed(f))return toast('发布者已关闭权限申请')
 if(!session.user)return login()
 const view=f.access==='view'
 if(view&&exportRequestClosed(f))return toast('发布者已关闭导出申请')
 popup('申请访问权限',`<p data-raw>${titles[k]}</p><form id="apply"><label>申请权限<select name="level">${view?'':'<option value="view">仅查看</option>'}${exportRequestClosed(f)?'':'<option value="export">查看并导出 Excel</option>'}</select></label><label>申请理由<textarea name="reason" minlength="2" maxlength="240" placeholder="请说明身份及用途，方便发布者审核" required></textarea></label><button class="primary wide">提交申请</button></form>`)
 $('#apply').onsubmit=async e=>{e.preventDefault()
  try{await api('apply/'+k,Object.fromEntries(new FormData(e.target)));refreshView()}catch(e){errorText(e)}
 }
}
function accessGate(){
 const f=session.forms[selected]
 if(!f)return message('ChartColumnBig','调查结果','请输入发布者分享的链接，申请查看问卷结果。','输入问卷链接',()=>openLink(true))
 if(reportRequestClosed(f))return message('LockKeyhole','发布者已关闭权限申请','<span data-raw>'+(titles[selected]??esc(f.title))+'</span>','刷新状态',()=>refreshView())
 const pending=f.request?.state==='pending'
 message(pending?'Hourglass':'LockKeyhole',pending?'权限申请审核中':'需要访问权限','<span data-raw>'+titles[selected]+'</span><br>'+(f.request?'申请状态 · '+states[f.request.state]:'仅限获授权的用户查看此问卷结果。'),pending?'刷新状态':session.user?'申请权限':'登录并申请权限',pending?()=>refreshView():()=>apply(selected))
}
const ratio=(n,d)=>d?(100*n/d).toFixed(2)+'%':'—'
const average=values=>values.length?(values.reduce((a,b)=>a+Number(b),0)/values.length).toFixed(2):'—'
const populated=v=>v!==null&&v!==undefined&&v!==''&&(!Array.isArray(v)||v.length)
const scaleLabels=['非常不同意','不同意','一般','同意','非常同意']
const qsOf=schema=>schema.steps.flatMap(g=>g.questions)
const choices=q=>q.kind==='rating'?[1,2,3,4,5]:q.kind==='nps'?Array.from({length:11},(_,n)=>n):[...(q.options||[]),...(q.offseason||[])]
function includesValue(v,option){
 return (Array.isArray(v)?v:[v]).some(x=>populated(x)&&String(x)===String(option))
}
function normalize(key,answers){
 if(!preset(key))return answers
 return answers.map(a=>{
  const row={...a}
  if(key==='tourist'&&['长三角地区','珠三角地区'].includes(a[9]))row[9]+=a[9]==='长三角地区'?'（上海、江苏、浙江）':'（广东等）'
  if(key==='operator'){
   if(a[1]==='其他乡镇')row[1]='巴拉格宗、塔城等其他乡镇'
   if(a[2]==='中小型酒店')row[2]='中小型酒店（40间客房以下）'
  }
  return row
 })
}
function displayValue(q,v){
 if(!populated(v))return '—'
 if(q.kind==='rank')return v.map((s,i)=>`<div>${i+1}. ${esc(s)}</div>`).join('')
 if(q.kind==='cash')return '现金流为负　'+esc(v[0])+'　·　整月停业　'+esc(v[1])
 if(q.kind==='matrix')return q.factors.map((name,i)=>`<div class="spread"><span>${esc(name)}</span><b>${v[i]} 分</b></div>`).join('')
 if(q.kind==='pair')return `旺季 ${v[0]} ${q.unit}　·　淡季 ${v[1]} ${q.unit}`
 return esc(Array.isArray(v)?v.join('；'):v)+(q.unit||'')
}
function distributionAxis(){
 const label=L('占比分布','Distribution','割合の分布')
 return `<span class="shareAxis"><span title="${esc(label)}">${esc(label)}</span>${[25,50,75,100].map(n=>`<small aria-hidden="true" style="left:${n}%">${n}%</small>`).join('')}</span>`
}
function breakdown(options,values,mode='bar',multi=false,base=null){
 const counts=options.map(v=>values.filter(x=>includesValue(x,v)).length)
 const sum=counts.reduce((a,b)=>a+b,0),den=base??values.length
 const pie=mode==='pie'&&sum
 const bars=options.map((name,i)=>{
  const n=counts[i],pct=ratio(n,den)
  return `<div class="barrow"><span data-raw><i style="background:${tint(i)}"></i>${esc(name)}</span>${!pie?`<div class="track"><i style="width:${den?n/den*100:0}%;background:${tint(i)}"></i></div>`:''}<b>${n} 人</b><strong>${pct}</strong>${multi?`<b>${ratio(n,sum)}</b>`:''}</div>`
 }).join('')
 return `<div class="breakdown ${pie?'withPie':''} ${multi?'many':''}">${pie?ring(counts,multi?sum:den,multi?'选择人次':'回答人数'):''}<div><div class="barrow legendHead"><span>选项</span>${pie?'':distributionAxis()}<b>人数</b><strong>${multi?'人数比':'占比'}</strong>${multi?'<b>人次比</b>':''}</div>${bars}</div></div>`
}
function numeric(values,unit){
 if(!values.length)return '<p>暂无数据</p>'
 const sorted=values.map(Number).sort((a,b)=>a-b),len=sorted.length
 const stats=[['平均值',average(values)],['中位数',(sorted[(len-1)>>1]+sorted[len>>1])/2],['最小值',sorted[0]],['最大值',sorted.at(-1)]]
 return `<div class="numberSummary">${stats.map(([k,v])=>`<div>${k}<b>${v} <span>${esc(unit||'')}</span></b></div>`).join('')}</div><details><summary>数值分布</summary>${breakdown([...new Set(sorted)],values)}</details>`
}
function matrixStats(q,values,mode){
 const opts=[1,2,3,4,5]
 return `<p class="hint">1 至 5 分依次表示非常不同意至非常同意，同意率按 4 或 5 分计算。</p>${q.factors.map((name,i)=>{
  const vals=values.map(v=>v[i])
  const nums=opts.map(o=>vals.filter(v=>v===o).length)
  return `<section class="factor"><div class="spread"><b data-raw>${esc(name)}</b><small>均分 ${average(vals)}　同意率 ${ratio(nums[3]+nums[4],vals.length)}</small></div>
  ${mode==='pie'?breakdown(opts,vals,'pie'):`<div class="stack">${nums.map((n,x)=>`<i title="${scaleLabels[x]} · ${n} 人" style="width:${ratio(n,vals.length)};background:${['#f29778','#ffd58c','#c9d6ec','#77b3ff','#356af4'][x]}"></i>`).join('')}</div>
  <div class="scores">${nums.map((n,x)=>`<span>${x+1} 分　${n} 人 <small>${ratio(n,vals.length)}</small></span>`).join('')}</div>`}</section>`
 }).join('')}`
}
function isSuggestion(q,k=selected){
 return q.kind==='long'&&preset(k)||['text','long'].includes(q.kind)&&q.title.trim()==='其他建议'
}
function suggestionText(v){return String(v??'').trim()?String(v):'无'}
function questionStats(q,rows,mode,history){
 const vals=rows.map(r=>r[q.id]).filter(populated)
 const missing=history&&q.kind==='long'
 let info=missing?'空白建议统一显示为“无”':`作答 ${vals.length} 人　·　未答或跳过 ${rows.length-vals.length} 人`
 let chart=''
 if(!vals.length)chart=`<p>${isSuggestion(q)?'无':'暂无回答'}</p>`
 else if(q.kind==='pair')chart=['旺季','淡季'].map((s,i)=>`<h4>${s}</h4>${numeric(vals.map(v=>v[i]),q.unit)}`).join('')
 else if(q.kind==='rank')chart=analysis111.ranking(q,vals,mode)
 else if(q.kind==='file'||q.kind==='signature')chart='<p class="hint">附件与签名仅在有权限的答卷详情中提供。</p>'
 else if(q.kind==='number'||q.kind==='slider'){
  chart=numeric(vals,q.unit)
  if(selected==='operator'&&q.id==='3')chart+=breakdown(['10间以下','10—20间','21—40间','40间以上'],vals.map(v=>v<10?'10间以下':v<=20?'10—20间':v<=40?'21—40间':'40间以上'),mode)
  if(selected==='operator'&&q.id==='4')chart+=breakdown(['3年未满','3—5年','6年以上'],vals.map(v=>v<3?'3年未满':v<=5?'3—5年':'6年以上'),mode)
 }
 else if(q.kind==='matrix')chart=matrixStats(q,vals,mode)
 else if(q.kind==='cash')chart=['淡季现金流为负','近三年淡季整月停业'].map((s,i)=>`<h4>${s}</h4>${breakdown(i?['是','否']:q.options,vals.map(v=>v[i]),mode)}`).join('')
 else if(q.offseason)chart=[q.options,q.offseason].map((opts,i)=>{
  const sub=vals.filter(v=>opts.includes(v))
  return `<h4>${i?'淡季':'旺季'} · ${sub.length} 人</h4>${breakdown(opts,sub,mode)}`
 }).join('')
 else if(choices(q).length){
  const multi=q.kind==='multi',den=vals.length
  if(multi)info+=`　·　共 ${vals.reduce((s,a)=>s+a.length,0)} 次选择。人数比按本题作答人数计算，合计可超过 100%。人次比按总选择次数计算${mode==='pie'?'，环图显示人次比':''}。`
  if(q.kind==='rating'||q.kind==='nps')info+='　·　均分 '+average(vals)
  if(q.kind==='nps')info+='　·　NPS '+((vals.filter(v=>v>=9).length-vals.filter(v=>v<=6).length)/vals.length*100).toFixed(1)
  chart=breakdown(choices(q),vals,mode,multi,den)
  if(q.kind==='picture'&&Array.isArray(q.images))chart='<div class="anPics">'+q.images.map((url,i)=>/^data:image\/(png|jpeg);base64,/i.test(url)?`<figure><img loading="lazy" src="${esc(url)}" alt=""><figcaption data-raw>${esc(q.options[i])}</figcaption></figure>`:'').join('')+'</div>'+chart
 }else chart=`<div class="freeText">${vals.map(v=>`<p data-raw>${esc(v)}</p>`).join('')}</div>`
 return `<section class="box qStat" id="stat${q.id}"><div class="questionHead"><em>Q${q.id}</em><h3 data-raw>${esc(q.title)}</h3><small>${q.unit?'数值单选':q.kind==='cash'?'单选':types[q.kind]}</small></div><p class="hint">${info}</p>${chart}</section>`
}



const reviewStates={follow:'待跟进',ok:'已核实',flagged:'标记异常'}
function reviewSignals(data,questions){
 const groups=new Map(),ips=new Map()
 const keys=data.answers.map((a,i)=>{
  const ip=data.details[i]?.[0]
  if(ip)ips.set(ip,(ips.get(ip)||0)+1)
  const values=questions.map(q=>{
   const v=a[q.id]
   return q.kind==='multi'&&Array.isArray(v)?[...v].sort():v
  })
  if(values.filter(populated).length<3)return ''
  const key=JSON.stringify(values)
  groups.set(key,(groups.get(key)||0)+1)
  return key
 })
 const signals=keys.map((key,i)=>{
  const d=data.details[i],issues=[],limit=Math.min(60,Math.max(5,2*questions.length))
  if(d?.[3]!=null){
   if(d[3]<limit)issues.push('用时不足 '+limit+' 秒')
   if(d[3]>3600)issues.push('用时超过 1 小时')
  }
  if(key&&groups.get(key)>1)issues.push('相同作答 '+groups.get(key)+' 份')
  if(d?.[0]&&ips.get(d[0])>1)issues.push('同一 IP '+ips.get(d[0])+' 份')
  return issues
 })
 monitor116.detect(data,questions,signals)
 return signals
}
function saveBlob(blob,name){
 const link=document.createElement('a')
 link.download=name;link.href=URL.createObjectURL(blob);link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),15000)
}
function fieldPicker(ip,template,suggestions=false){
 const choices=[...(ip?[['ip','提交 IP']]:[]),['started','开始时间'],...(template?[['submitted','提交时间']]:[]),['duration','填写时长（秒）']]
 if(suggestions)choices.push(['suggestions',L('其他建议原文','Written suggestions','その他のご意見（原文）')])
 return `<fieldset class="exportFields"><legend>${L('附加信息（选填）','Optional fields','追加項目（任意）')}</legend>${choices.map(([v,t])=>`<label><input type="checkbox" name="exportField" value="${v}">${t}</label>`).join('')}</fieldset>`
}
const checkedFields=()=>$$('dialog [name=exportField]:checked').map(c=>c.value)
function exportControls(){
 const title=L('自定义导出','Customize export','出力設定')
 return `<div class="exportSplit112"><button class="primary" id="download">${icon('Download',17)}<span></span></button><button class="primary" id="exportOptions" title="${esc(title)}" aria-label="${esc(title)}" aria-haspopup="dialog">${icon('ChevronDown',17)}</button></div>`
}
// Only the displayed data source can be exported. Filtering never adds a second full-data option.
function reportExport(key,group,f,total,endpoint,flush){
 const quick=$('#download'),options=$('#exportOptions'),label=quick.querySelector('span')
 const life=new AbortController(),manager=reportManager(f)
 const count=n=>L(n+' 份',n+' responses',n+' 件')
 const full=group==='online'?L('全部在线答卷','All online responses','すべてのオンライン回答'):L('全部原始答卷','All original responses','元の回答すべて')
 const loading=L('正在生成…','Preparing…','作成中…')
 let rows=[],scope='',busy=false
 function sync(){
  const partial=rows.length<total
  quick.disabled=options.disabled=busy||!rows.length
  options.hidden=!manager&&!partial
  quick.setAttribute('aria-busy',String(busy))
  label.textContent=busy?loading:partial?`${L('导出','Export','出力')}${scope}（${count(rows.length)}）`:L('导出 Excel','Export Excel','Excel 出力')
  quick.title=partial?label.textContent:full+' · '+count(total)
 }
 async function download(indices,fields=[],confirm=null){
  if(busy||!reportExportEnabled(f)||!indices.length||!quick.isConnected)return
  const matched=indices.length<total
  const request=matched||fields.length?{method:'POST',headers:{'Content-Type':'application/json','X-Survey':'1'},body:JSON.stringify({fields,serials:matched?indices.map(i=>i+1):undefined})}:{}
  busy=true;sync()
  const controls=confirm?$$('dialog input,dialog #confirmDownload'):[]
  controls.forEach(el=>el.disabled=true)
  if(confirm){
   confirm.setAttribute('aria-busy','true')
   confirm.querySelector('span').textContent=loading
   $('dialog .error').textContent=''
  }
  try{
   const r=await fetch(apiRoot+(matched?endpoint+'export':'export/'+key+'/'+group),{...request,signal:life.signal})
   if(!r.ok)throw new Error((await r.json()).error)
   const file=await r.blob()
   if(life.signal.aborted||!quick.isConnected)return
   const name=r.headers.get('Content-Disposition')?.split("''")[1]
   saveBlob(file,name?decodeURIComponent(name):'survey.xlsx')
   if(confirm?.isConnected&&modal.open)modal.close()
   if(/MicroMessenger/i.test(navigator.userAgent))toast(L('如未开始下载，请在浏览器中打开。','If the download does not start, open in a browser.','ダウンロードできない場合はブラウザで開いてください。'))
  }catch(e){
   if(life.signal.aborted)return
   const message=e instanceof TypeError?L('下载失败，请重试','Download failed. Retry.','ダウンロードに失敗しました。再試行してください。'):e.message
   if(confirm?.isConnected&&modal.open)$('dialog .error').textContent=message
   else toast(message)
  }finally{
   busy=false;sync()
   controls.forEach(el=>el.disabled=false)
   confirm?.removeAttribute('aria-busy')
  }
 }
 quick.onclick=()=>{flush();download(rows)}
 options.onclick=()=>{
  flush()
  if(busy||!rows.length)return
  const selected=rows,partial=selected.length<total
  const ranges=partial?`<div class="insExport"><label><input type="radio" name="exportSource" value="matched" checked><span>${scope}</span><strong>${count(selected.length)}</strong></label><label><input type="radio" name="exportSource" value="${group}"><span>${full}</span><strong>${count(total)}</strong></label></div>`:`<div class="exportScope112">${full}<strong>${count(total)}</strong></div>`
  popup(L('自定义导出','Customize export','出力設定'),ranges+(manager?fieldPicker(true,preset(key),group==='online'&&f.migrated):'')+`<p class="hint" id="exportHint112" aria-live="polite"></p><button id="confirmDownload" class="primary wide">${icon('Download',16)}<span></span></button>`)
  modal.classList.add('exportDialog112')
  const confirm=$('#confirmDownload'),hint=$('#exportHint112')
  const filtered=()=>partial&&$('dialog [name=exportSource]:checked').value==='matched'
  function preview(){
   const suggestions=$('dialog input[value=suggestions]')
   if(suggestions){
    suggestions.parentElement.hidden=filtered()
    if(filtered())suggestions.checked=false
   }
   const fields=checkedFields()
   hint.textContent=fields.includes('ip')?L('文件包含 IP 地址，请妥善保管。','This file includes IP addresses. Keep it secure.','IP アドレスが含まれます。安全に保管してください。'):
    filtered()?L('仅导出符合筛选条件的答卷，生成独立工作表。','Only matching responses will be exported in a separate sheet.','絞り込んだ回答だけを別のシートに出力します。'):
    suggestions&&!suggestions.checked?L('原表格式不含建议原文，可勾选后追加。','Select written suggestions to add them to the original columns.','ご意見を追加する場合は、該当項目を選択してください。'):
    preset(key)&&!fields.length?L('沿用原 Excel 格式，不含附加列。','Original Excel format without extra columns.','追加列なしで元の Excel 形式を使用します。'):''
   hint.hidden=!hint.textContent
   confirm.querySelector('span').textContent=L('下载 Excel','Download Excel','Excel をダウンロード')+' · '+count(filtered()?selected.length:total)
  }
  $$('dialog input').forEach(el=>el.onchange=preview)
  preview()
  confirm.onclick=async()=>{
   const indices=filtered()||!partial?selected:Array.from({length:total},(_,i)=>i)
   await download(indices,checkedFields().filter(key=>key!=='suggestions'||!filtered()),confirm)
   if(confirm.isConnected&&modal.open)preview()
  }
 }
 return {
  update(ids,tab){
   rows=tab==='channels'?Array.from({length:total},(_,i)=>i):ids
   scope=tab==='compare'?L(' A 组',' group A',' A グループ'):L('筛选结果',' matches',' 絞り込み結果')
   sync()
  },
  dispose(){life.abort()}
 }
}
function channelSummary(rows){
 const total=rows.reduce((a,r)=>[a[0]+r.opens,a[1]+r.starts,a[2]+r.submitted],[0,0,0])
 return `<section class="box insChannels"><h3>渠道转化</h3>
 <p class="hint">按访问会话统计全部渠道，排除试填和已识别的链接预览。未带渠道标记的访问归入未区分。早期没有访问记录的答卷不补算打开与开始次数。</p>
 <div class="insFunnel">${['打开链接','开始填写','成功提交'].map((v,i)=>`<div>${v}<b>${total[i]}</b><span>${i===1?'开始率 '+ratio(total[i],total[0]):i===2?'完成率 '+ratio(total[i],total[1]):'提交转化率 '+ratio(total[2],total[0])}</span></div>`).join('')}</div>
 <div class="insChannelsList">${rows.map(r=>`<article><b${r.id?' data-raw':''}>${esc(r.name||'未区分')}</b>${[['打开',r.opens],['开始',r.starts],['提交',r.submitted],['开始率',ratio(r.starts,r.opens)],['完成率',ratio(r.submitted,r.starts)],['提交转化率',ratio(r.submitted,r.opens)]].map(([l,n])=>`<div><small>${l}</small>${n}</div>`).join('')}<button class="soft" data-answers-for="${esc(r.id||'none')}">查看答卷</button></article>`).join('')}</div>
 <p class="hint">开始率为开始数占打开数的比例，完成率为提交数占开始数的比例，提交转化率为提交数占打开数的比例。</p></section>`
}
function comparePeriods(questions,a,b,labels,original){
 const difference=(x,y,pct)=>{
  if(x==null||y==null)return '—'
  const n=+((y-x)*(pct?100:1)).toFixed(2)
  return (n>0?'+':'')+n+(pct?' 个百分点':'')
 }
 return `<section class="box insPeriods">${labels.map((s,i)=>`<div><b>${i?'B':'A'} 组 · ${(i?b:a).length} 份</b>${esc(s)}</div>`).join('')}<p class="hint">两组使用相同的非日期条件。变化值为 B 减 A，选项占比按该组本题作答人数计算。开放题对比作答率。</p></section>`+questions.map(q=>{
  if(original&&q.kind==='long')return `<section class="box qStat"><div class="questionHead"><em>Q${q.id}</em><h3 data-raw>${esc(q.title)}</h3></div><p class="hint">无</p></section>`
  const sets=[a,b].map(rows=>rows.map(r=>r[q.id]).filter(populated))
  const lines=[]
  function metric(label,pair,pct=true){
   const format=x=>x==null?'—':pct?(100*x).toFixed(2)+'%':x.toFixed(2)
   lines.push(`<div><span${q.kind==='matrix'||choices(q).length?' data-raw':''}>${esc(label)}</span><span>${format(pair[0])}</span><span>${format(pair[1])}</span><b>${difference(...pair,pct)}</b></div>`)
  }
  function means(name,pos){metric(name,sets.map(v=>v.length?Number(average(v.map(x=>pos==null?x:x[pos]))):null),false)}
  if(q.kind==='matrix')q.factors.forEach((v,i)=>means(v,i))
  else if(q.kind==='pair')['旺季均值','淡季均值'].forEach(means)
  else if(q.kind==='cash') [q.options,['是','否']].forEach((opts,i)=>opts.forEach(o=>metric((i?'整月停业 · ':'现金流为负 · ')+o,sets.map(v=>v.length?v.filter(x=>x[i]===o).length/v.length:null))))
  else if(q.kind==='number'||q.kind==='slider')means('均值')
  else if(q.kind==='rank')q.options.forEach(o=>metric('#1 · '+o,sets.map(v=>v.length?v.filter(x=>x[0]===o).length/v.length:null)))
  else if(choices(q).length)choices(q).forEach(o=>metric(o,sets.map(v=>v.length?v.filter(x=>includesValue(x,o)).length/v.length:null)))
  else metric('作答率',sets.map((v,i)=>(i?b:a).length?v.length/(i?b:a).length:null))
  return `<section class="box qStat"><div class="questionHead"><em>Q${q.id}</em><h3 data-raw>${esc(q.title)}</h3></div>
   <div class="insCompare"><div><span>统计项</span><span>A · ${sets[0].length} 人</span><span>B · ${sets[1].length} 人</span><span>变化</span></div>${lines.join('')}</div></section>`
 }).join('')
}

async function downloadPlot(endpoint,q,rows,mode){
 await api(endpoint+'chart',{})
 const values=rows.map(a=>a[q.id]).filter(populated).map(v=>q.kind==='rank'?v[0]:v),options=choices(q)
 const counts=options.map(o=>values.filter(v=>includesValue(v,o)).length)
 const total=counts.reduce((n,v)=>n+v,0),multi=q.kind==='multi'
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
 const font=(n,weight=400)=>ctx.font=weight+' '+n+'px "Microsoft YaHei",sans-serif'
 function wrap(text,width,size){
  font(size,600)
  const parts=['']
  for(const c of String(text)){
   if(c==='\n'||ctx.measureText(parts.at(-1)+c).width>width)parts.push('')
   if(c!=='\n')parts[parts.length-1]+=c
  }
  return parts
 }
 const title=wrap('Q'+q.id+'  '+q.title,968,27),labels=options.map(o=>wrap(o,530,19))
 const pie=mode==='pie'&&total,head=134+title.length*39+(pie?256:0)
 canvas.width=1584;canvas.height=Math.ceil((head+labels.reduce((n,list)=>n+35+26*list.length,0)+42)*1.5)
 if(canvas.height>16000)throw new Error('图表过长，请使用打印报告保存为 PDF')
 ctx.scale(1.5,1.5)
 function rect(x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(x,y,w,h)}
 function text(s,x,y,size=18,c='#20334d',weight=400,align='left'){
  font(size,weight);ctx.fillStyle=c;ctx.textAlign=align;ctx.fillText(s,x,y)
 }
 rect(0,0,1056,canvas.height,'white');rect(0,0,1056,8,'#3067f5')
 title.forEach((s,i)=>text(s,44,57+i*39,27,'#102c59',600))
 text(L(`作答 ${values.length} 人   /   筛选样本 ${rows.length} 份${multi?'   /   选择 '+total+' 人次':''}`,`Answered ${values.length}   /   Sample ${rows.length}${multi?'   /   Selections '+total:''}`,`回答者 ${values.length} 人   /   対象 ${rows.length} 件${multi?'   /   延べ選択数 '+total+' 件':''}`),44,head-(pie?324:68),18,'#506588')
 if(pie){
  let start=-Math.PI/2
  counts.forEach((n,i)=>{
   const end=start+n/total*Math.PI*2
   ctx.beginPath();ctx.arc(528,head-178,93,start,end)
   ctx.lineWidth=39;ctx.strokeStyle=tint(i);ctx.stroke();start=end
  })
  text(total,528,head-175,30,'#163065',600,'center')
  text(multi?L('选择人次','Selections','延べ選択数'):L('作答人数','Respondents','回答者数'),528,head-148,16,'#506588',400,'center')
 }
 rect(42,head-41,972,46,'#f2f6fd')
 text(L('选项','Option','選択肢'),62,head-11);text(L('人数','Count','人数'),674,head-11,17,'#506588',400,'right')
 text(L('人数占比','Respondents %','回答者比'),831,head-11,17,'#506588',400,'right')
 if(multi)text(L('人次占比','Selections %','選択数比'),989,head-11,17,'#506588',400,'right')
 let y=head+35
 labels.forEach((lines,i)=>{
  rect(62,y-12,11,11,tint(i));lines.forEach((s,j)=>text(s,87,y+j*26,19))
  text(counts[i],674,y,19,'#253a60',600,'right')
  text(ratio(counts[i],values.length),831,y,19,'#253a60',600,'right')
  if(multi)text(ratio(counts[i],total),989,y,19,'#253a60',600,'right')
  y+=26*lines.length
  if(!pie){rect(62,y-8,927,7,'#edf1f9');rect(62,y-8,927*counts[i]/values.length,7,tint(i))}
  y+=35
 })
 canvas.toBlob(blob=>blob?saveBlob(blob,'Q'+q.id+'-'+(pie?L('环形图','donut','ドーナツグラフ'):L('条形图','bar','棒グラフ'))+'.png'):toast('图表生成失败'))
}

function records(k,data,indices,{signals,endpoint,state}){
 const {headers,rows,details,schema,answers,meta}=data
 const questions=qsOf(schema),history=!!meta,privileged=session.forms[k].owner
 const revisions=analysis111.revisions(data,privileged)
 const {reviews={},channels=[],channelIds=[]}=data.insights||{}
 const id=i=>preset(k)?rows[i][k==='operator'?1:30]:'R-'+String(i+1).padStart(3,'0')
 const time=i=>details[i]?.[2]||rows[i][k==='operator'?2:1]
 const duration=i=>details[i]?.[3]==null?'未记录':details[i][3]+' 秒'
 const status=i=>reviews[i+1]?.at(-1)?.state
 const reviewBadge=i=>privileged?`<span class="insStatus ${status(i)||(signals[i]?.length?'follow':'')}">${reviewStates[status(i)]||(signals[i]?.length?'建议复核':'未标记')}</span>`:''
 const screen=matchMedia('(max-width:780px)'),life=new AbortController()
 let ticket=0,shown=null
 const order=state.reverse?[...indices].reverse():[...indices]
 const pages=Math.ceil(order.length/15)
 if(!order.includes(state.selected)){state.selected=null;state.listTop=state.detailTop=0}
 let page=Math.max(0,Math.floor(order.indexOf(state.selected)/15))
 $('#reportBody').innerHTML=`<section class="box insBrowse">
 <div class="spread recTools"><h3>答卷明细 <small>${indices.length} 份</small></h3><div class="btns">
 <button id="sort">${icon('ArrowUpDown',15)}<span></span></button><button id="full"></button></div></div>
 ${privileged?'<p class="hint">用时过短或超过 1 小时、同一 IP 或至少三题作答完全相同的答卷会提示复核。共用网络也会出现相同 IP，请结合详情判断。</p>':''}
 <div class="insSplit">
 <div class="insQueue">
 <div id="insList" aria-label="答卷列表"></div>
 <div class="spread pager"><span>每页 15 份</span><div><button id="previous" aria-label="上一页">${icon('ChevronLeft',16)}</button><span id="insPage"></span><button id="forward" aria-label="下一页">${icon('ChevronRight',16)}</button></div></div>
 </div>
 <section id="insPane" aria-label="答卷详情"></section>
 </div></section>`
 const pane=$('#insPane'),list=$('#insList')
 const active=()=>!life.signal.aborted&&pane.isConnected
 function renderList(){
  const slice=order.slice(page*15,page*15+15)
  const full=state.full&&!screen.matches
  $('.insSplit').classList.toggle('insFull',full)
  $('#sort span').textContent=state.reverse?'倒序':'正序'
  $('#full').textContent=full?'简要列表':'完整表格'
  $('#insPage').textContent=(page+1)+' / '+pages
  $('#previous').disabled=!page;$('#forward').disabled=page+1>=pages
  if(full){
   const heads=headers.concat(preset(k)?['其他建议']:[])
   list.innerHTML=`<table class="insDesktopRows"><thead><tr><th>详情</th>${heads.map(h=>`<th data-raw>${esc(h)}</th>`).join('')}</tr></thead><tbody>${slice.map(i=>{
    const cells=preset(k)?rows[i].concat(data.extra[i]):rows[i]
    return `<tr data-record="${i}"><td><button class="link">查看详情</button>${revisions.badge(i)}</td>${cells.map((v,j)=>{
     const blank=!String(v??'').trim()&&(preset(k)?j===headers.length:j>=2&&questions[j-2]&&isSuggestion(questions[j-2],k))
     return blank?'<td>无</td>':`<td data-raw>${esc(v)}</td>`
    }).join('')}</tr>`
   }).join('')}</tbody></table>`
  }else{
   list.innerHTML=`<div class="insMobileRows">${slice.map(i=>`<button data-record="${i}"><span><b data-raw>${esc(id(i))}</b>${revisions.badge(i)}${reviewBadge(i)}</span>
    <small>${esc(time(i))}</small><span>${privileged?`<span>${esc(duration(i))}</span>`:history?'原始问卷':'在线提交'}<strong>查看详情 ›</strong></span></button>`).join('')}</div>`
  }
  list.querySelectorAll('[data-record]').forEach(el=>el.onclick=()=>open(+el.dataset.record))
  selectRow()
 }
 function selectRow(scroll=false,focus=false){
  list.querySelectorAll('[data-record]').forEach(row=>{
   const current=+row.dataset.record===state.selected
   row.setAttribute('aria-current',String(current))
   if(!current)return
   const btn=row.matches('button')?row:row.querySelector('button')
   if(focus)btn.focus({preventScroll:true})
   if(scroll&&!screen.matches){
    const a=list.getBoundingClientRect(),b=row.getBoundingClientRect()
    if(b.top<a.top)list.scrollTop+=b.top-a.top
    else if(b.bottom>a.bottom)list.scrollTop+=b.bottom-a.bottom
   }
  })
 }
 function reviewMarkup(i){
  if(!privileged)return ''
  const entries=reviews[i+1]||[]
  return `<section class="insReview"><div class="spread"><h3>答卷复核</h3>${reviewBadge(i)}</div>
   <p>${signals[i].length?signals[i].map(t=>`<span>${esc(t)}</span>`).join(' · '):'暂无自动复核提示'}<br>复核标记不会删除答卷或改变有效份数。</p>
   <details ${entries.length?'':'open'}><summary>处理记录 (${entries.length}) · 添加记录</summary>
   ${entries.map(r=>`<div><b>${reviewStates[r.state]}</b> <span data-raw>${esc(r.author)}　${esc(r.created)}</span><br><span data-raw>${esc(r.comment)}</span></div>`).join('')}
   <form id="insReviewForm"><select name="state" aria-label="复核状态">${optionsHTML(Object.entries(reviewStates),status(i))}</select><input name="comment" maxlength="240" placeholder="添加备注（可选）" aria-label="复核备注"><button class="primary">保存记录</button></form>
   </details></section>`
 }
 function answerMarkup(q,v,i){
  if(isSuggestion(q,k)&&!String(v??'').trim())return '无'
  if(!populated(v))return '未答或跳过'
  if(q.kind==='file'||q.kind==='signature')return analysis111.attachment(k,q,v,i+1,privileged)
  return `<div data-raw>${displayValue(q,v)}</div>`
 }
 function detail(i){
  const d=details[i],a=answers[i],pos=order.indexOf(i)
  const fields=[['问卷编号',id(i),true],['来源',history?'原始问卷':L('在线答卷','Online responses','オンライン回答')],['提交时间',time(i)],...(privileged?[['开始时间',d?.[1]||'未记录'],['填写时长',duration(i)],['提交 IP',d?.[0]||'未记录']]:[])]
  if(privileged&&!history)fields.push(['提交渠道',channels.find(c=>c.id===channelIds[i])?.name||'未区分',!!channelIds[i]])
  return `<div class="insResponse">
    ${revisions.panel(i)}
   <div class="detailMeta">${fields.map(([label,v,raw])=>`<div><span>${label}</span><b${raw?' data-raw':''}>${esc(v)}</b></div>`).join('')}</div>
   ${privileged&&history?'<p class="hint">原表仅含提交日期。IP 和精确时间由管理员补充，空缺项表示尚未导入。</p>':''}
   ${reviewMarkup(i)}<div class="qa">${questions.map(q=>`<div><h4 data-raw>Q${q.id}　${esc(q.title)}</h4><div>${answerMarkup(q,a[q.id],i)}</div></div>`).join('')}
   ${a.legacy?`<p>旧版补充信息　<span data-raw>${esc(a.legacy)}</span></p>`:''}</div></div>
   <div class="spread detailNav"><button id="prevAnswer" ${pos===0?'disabled':''}>上一份</button><span aria-live="polite">${pos+1} / ${order.length}</span><button id="nextAnswer" ${pos===order.length-1?'disabled':''}>下一份</button></div>`
 }
 function bindReview(host,i){
  const form=host.querySelector('#insReviewForm')
  if(!form)return
  if(state.notes.has(i)){
   const draft=state.notes.get(i)
   form.elements.comment.value=draft.comment;form.elements.state.value=draft.state
   form.closest('details').open=true
  }
  form.oninput=()=>state.notes.set(i,Object.fromEntries(new FormData(form)))
  form.onsubmit=async e=>{
   e.preventDefault()
   const btn=form.querySelector('button')
   btn.disabled=true
   try{
    const result=await api(endpoint+'review',{serial:i+1,...Object.fromEntries(new FormData(form))})
    ;(reviews[i+1]??=[]).push(result)
    state.notes.delete(i)
    if(!active())return
    const badge=list.querySelector(`[data-record="${i}"] .insStatus`)
    if(badge)badge.outerHTML=reviewBadge(i)
    if(form.isConnected){
     const scroller=host===modal?host:host.querySelector('.insResponse'),top=scroller.scrollTop
     form.closest('.insReview').outerHTML=reviewMarkup(i)
     bindReview(host,i);scroller.scrollTop=top
    }
    toast('已保存复核记录')
   }catch(e){toast(e.message)}finally{btn.disabled=false}
  }
 }
 function display(i,top=0){
  shown=i
  const host=screen.matches?modal:pane
  const onPhone=host===modal
  const update=onPhone?modal.open&&modal.classList.contains('insPhone'):!!pane.querySelector('.insResponse')
  if(update){
   const fragment=document.createElement('template')
   fragment.innerHTML=detail(i)
   host.querySelector('.insResponse').replaceWith(fragment.content.querySelector('.insResponse'))
   for(const btn of host.querySelectorAll('.detailNav button'))btn.disabled=fragment.content.querySelector('#'+btn.id).disabled
   host.querySelector('.detailNav span').textContent=fragment.content.querySelector('.detailNav span').textContent
  }else if(onPhone){
   pane.replaceChildren()
   popup('答卷详情',(document.body.classList.contains('guardedResults')?'<div class="guardNotice">已限制复制</div>':'')+detail(i))
   modal.className='detailDialog insPhone'
  }else{
   pane.innerHTML=`<div class="insDetailHead"><h3>答卷详情</h3><small>↑ ↓ 切换答卷</small></div>${detail(i)}`
  }
  if(onPhone)modal.scrollTop=top
  else pane.querySelector('.insResponse').scrollTop=top
  reveal(host.querySelector('.insResponse'),true)
  host.querySelector('#prevAnswer').onclick=()=>move(-1)
  host.querySelector('#nextAnswer').onclick=()=>move(1)
  bindReview(host,i)
 }
 async function open(i,focus=false,top=0){
  const pos=order.indexOf(i)
  if(pos<0)return
  const request=++ticket
  state.selected=i
  if(Math.floor(pos/15)!==page){
   page=Math.floor(pos/15);renderList();list.scrollTop=0
  }
  selectRow(true,focus)
  if(!screen.matches){pane.setAttribute('aria-busy','true');const content=pane.querySelector('.insResponse');if(content)content.inert=true}
  try{if(privileged)await api('inspect',{kind:k},life.signal)}
  catch(e){
   if(active()&&request===ticket){pane.removeAttribute('aria-busy');pane.replaceChildren();if(modal.open&&modal.classList.contains('insPhone'))modal.close();toast(e.message)}
   return
  }
  if(!active()||request!==ticket)return
  pane.removeAttribute('aria-busy')
  display(i,top)
 }
 function move(step){
  const target=order[order.indexOf(state.selected)+step]
  if(target!=null)open(target,!screen.matches)
 }
 function turn(next){
  const i=order[next*15]
  if(i==null)return
  if(screen.matches){page=next;state.selected=i;renderList();list.scrollIntoView({block:'start'})}
  else open(i,true)
 }
 $('#previous').onclick=()=>turn(page-1);$('#forward').onclick=()=>turn(page+1)
 $('#full').onclick=()=>{state.full=!state.full;renderList();selectRow(true)}
 $('#sort').onclick=()=>{state.reverse=!state.reverse;order.reverse();page=0;renderList();turn(0)}
 document.addEventListener('keydown',e=>{
  if(!active()||e.defaultPrevented||e.altKey||e.metaKey||e.ctrlKey||e.shiftKey||e.isComposing)return
  if(e.target.closest('input,select,textarea,[contenteditable=true]'))return
  if(modal.open?!modal.classList.contains('insPhone'):screen.matches)return
  const delta={ArrowUp:-1,ArrowDown:1,k:-1,j:1}[e.key]
  if(!delta)return
  e.preventDefault();move(delta)
 },{signal:life.signal})
 modal.addEventListener('close',()=>{
  if(!modal.classList.contains('insPhone')||modal.open||!active())return
  modal.replaceChildren()
  if(!screen.matches)return
  ticket++;shown=null;selectRow(false,true)
 },{signal:life.signal})
 screen.addEventListener('change',()=>{
  if(!active())return
  ticket++;pane.removeAttribute('aria-busy')
  const wasOpen=modal.open&&modal.classList.contains('insPhone')
  const top=wasOpen?modal.scrollTop:pane.querySelector('.insResponse')?.scrollTop||0
  if(wasOpen)modal.close()
  renderList()
  if(!screen.matches){
   if(wasOpen&&shown!=null)display(shown,top)
   else open(state.selected??order[page*15])
  }else pane.replaceChildren()
 },{signal:life.signal})
 state.cleanup=()=>{
  state.listTop=list.scrollTop;state.detailTop=pane.querySelector('.insResponse')?.scrollTop||0
  life.abort()
  if(modal.classList.contains('insPhone')){modal.close();modal.replaceChildren()}
  state.cleanup=null
 }
 renderList()
 list.scrollTop=state.listTop||0
 if(!screen.matches)open(state.selected??order[page*15],false,state.detailTop||0)
}
function report(detail,{data,source:group}){
 if(!session.forms[selected])return accessGate()
 const f=session.forms[selected],key=selected
 if(!f.access||(f.privateResults&&!reportManager(f)))return accessGate()
 let tab=detail?'records':params.get('tab')||'stats',mode='bar'
 let answers,questions,ids,choiceQuestions
 const guarded=f.noCopy&&!reportManager(f)
 const canExport=reportExportEnabled(f)
 const headingText=detail?'答卷明细':'统计分析'
 work().innerHTML=heading(headingText,`${f.owner&&!session.admin?`<button id="alertOpen">${icon('Bell',16)}收集提醒</button>`:''}<button id="reload" title="刷新">${icon('RefreshCw',16)}</button>${reportManager(f)?`<button class="soft" id="shareReport">${icon('Share2',16)}分享统计</button>`:''}${canExport?exportControls():exportRequestClosed(f)?'':`<button id="upgrade" ${f.request?.state==='pending'?'disabled':''}>${f.request?.state==='pending'?'导出权限审核中':'申请导出权限'}</button>`}`)+`<div class="box reportHeader"><div class="spread reportTools">
 <select id="surveySelect" aria-label="选择问卷">${reportOptions(kinds.map(k=>[k,session.forms[k].title]),key)}</select>
 ${preset(key)&&f.original?`<div class="pills"><button data-source="online">在线新增</button><button data-source="original">原始问卷</button></div>`:`<span class="reportSource112">${L('在线答卷','Online responses','オンライン回答')}</span>`}</div><div id="totals"></div></div>
 <div class="tabs">${[['stats','逐题统计'],...(group==='online'&&reportManager(f)?[['board','数据看板'],['audience','样本分析']]:[]),...(group==='online'&&f.owner?[['quality','答卷复核']]:[]),['cross','交叉分析'],['compare','日期对比'],['records','答卷明细'],...(f.owner?[['channels','渠道转化']]:[])].map(([id,name])=>`<button data-tab="${id}">${name}</button>`).join('')}</div>
 <div id="criteria"></div><div id="reportBody"></div>`
 if($('#alertOpen'))$('#alertOpen').onclick=e=>projects115.alerts(key,e.currentTarget)
 $('#reload').onclick=()=>refreshView()
 if($('#shareReport'))$('#shareReport').onclick=()=>statsSharing(key,group)
 if($('#upgrade'))$('#upgrade').onclick=()=>apply(key)
 $('#surveySelect').onchange=e=>{const id=e.target.value;e.target.value=key;navigate(reportLink(id,tab))}
 $$('.reportTools [data-source]').forEach(b=>{
  const active=b.dataset.source===group
  b.classList.toggle('selected',active)
  b.setAttribute('aria-pressed',String(active))
  if(!active)b.onclick=()=>navigate((detail?route('records',key):reportLink(key,tab))+'&source='+b.dataset.source)
 })
 answers=normalize(key,data.answers);questions=qsOf(data.schema)
 choiceQuestions=questions.filter(q=>choices(q).length&&q.kind!=='cash')
 const m=data.meta,volume=m||data.batchMeta
 $('#totals').innerHTML=volume?`<div class="reportNumbers">${[['发放',volume[0]],['回收',volume[1]],['有效',volume[2]],['回收率',ratio(volume[1],volume[0])],['有效回收率',ratio(volume[2],volume[0])]].map(([name,v])=>`<div>${name}<b>${v}</b></div>`).join('')}</div>`:`<p class="hint">在线收集 ${answers.length} 份。</p>`
 if(data.batchMeta&&answers.length>f.migrated)$('#totals').insertAdjacentHTML('beforeend',`<small>以上为首批调查数据，后续新增 ${answers.length-f.migrated} 份。</small>`)
 if(platform&&session.admin&&volume){
  const batch=data.details.slice(0,volume[2])
  const n=batch.filter(d=>d[0]).length,t=batch.filter(d=>d[2]).length
  $('#totals').insertAdjacentHTML('beforeend',`<div class="historyTools spread"><span>已补充 IP ${n} 份 · 精确提交时间 ${t} 份</span><button class="soft" id="importHistory">批量导入 IP 与时间</button></div>`)
  $('#importHistory').onclick=()=>historyImport(key,data)
  if(params.get('import')==='1'){
   history.replaceState(null,'',route('records',key))
   historyImport(key,data)
  }
  const imported=sessionStorage.getItem('importCount')
  if(imported){toast('已更新 '+imported+' 份历史答卷');sessionStorage.removeItem('importCount')}
 }

 const {presets=[],reviews={},channelIds=[],channels=[]}=data.insights||{}
 const endpoint='insights/'+key+'/'+group+'/'
 const signals=f.owner?reviewSignals(data,questions):[]
 const dates=data.rows.map(r=>String(r[key==='operator'?2:1]).slice(0,10))
 const allDates=[...new Set(dates)].sort()
 const docs=data.rows.map((r,i)=>[...r,...(data.details[i]||[]),data.extra[i]].join(' ').toLowerCase())
 const fields=['keyword','groupBy','pick','from','until','channel','review','duration','compareFrom','compareTo']
 if(['board','audience'].includes(tab)&&(group!=='online'||!reportManager(f)))tab='stats'
 if(tab==='quality'&&(group!=='online'||!f.owner))tab='stats'
 if(tab==='channels'&&!channels.length)tab='stats'
 const dateControls=(a,b,label)=>`<div class="dateBox"><input type="date" id="${a}" aria-label="${label}起始日期">至<input type="date" id="${b}" aria-label="${label}截止日期"></div>`
 $('#criteria').innerHTML=`<div class="box insFilter">
 <div class="filters reportFilters">${searchBox('搜索编号、回答或日期')}<select id="groupBy" aria-label="筛选题目">${reportOptions([['','按题目筛选'],...choiceQuestions.map(q=>[q.id,'Q'+q.id+' '+q.title+(q.kind==='rank'?' · #1':'')])])}</select><select id="pick" aria-label="选项" hidden></select>
 ${channels.length?`<select id="channel" aria-label="渠道">${reportOptions([['','全部渠道'],...channels.map(c=>[c.id||'none',c.name,!c.id])])}</select>`:''}
 ${f.owner?`<select id="review" aria-label="复核状态">${optionsHTML([['','全部复核状态'],['auto','有复核提示 ('+signals.filter(x=>x.length).length+')'],['todo','有提示且未处理'],...monitor116.filters,...Object.entries(reviewStates),['untouched','未标记']])}</select>`:''}
 ${group==='online'&&reportManager(f)?`<select id="duration" aria-label="填写时长">${optionsHTML([['','全部时长'],...projects115.buckets])}</select>`:''}
 <div class="insRange"><b id="labelA">提交日期</b>${dateControls('from','until','提交')}</div>
 <div class="insRange" id="periodB"><b>B 组</b>${dateControls('compareFrom','compareTo','对比')}</div></div>
 <div class="filters insActions"><select id="presets" aria-label="已保存方案"></select><button id="saveFilter">保存方案</button><button id="deleteFilter" hidden>删除方案</button><button id="reset" class="link">清除筛选</button><span id="matches" role="status"></span></div></div>`
 const search=$('#criteria .search input')
 search.id='keyword';search.maxLength=300
 let busyHit=false
 const analytics=analysis111.create(questions,destination=>{
  if(destination&&destination!==tab)switchTab(destination)
  else draw()
 },async commit=>{
  if(busyHit)return
  busyHit=true
  const host=$('#reportBody')
  try{
   const state=await api('session?q='+key)
   if(!host.isConnected||host!==$('#reportBody'))return
   const next=state.forms[key]
   if(state.user!==session.user||!next?.access||['owner','access','noCopy','privateResults'].some(name=>next[name]!==f[name]))return refreshView()
   if(!commit())return
   recordState.selected=null
   switchTab('records')
   const back=$('#returnPlot')
   back?.scrollIntoView({block:'center'})
   back?.focus({preventScroll:true})
  }catch(e){toast(e.message)}finally{busyHit=false}
 })
 const read=()=>({...analytics.settings(),...Object.fromEntries(fields.flatMap(id=>$('#'+id)?.value?[[id,$('#'+id).value]]:[]))})
 function fillOptions(){
  const q=choiceQuestions.find(q=>q.id===$('#groupBy').value)
  $('#pick').hidden=!q
  $('#pick').innerHTML=q?reportOptions([['','所有选项'],...choices(q).map(v=>[v,v])]):''
 }
 function restore(settings={}){
  analytics.restore(settings)
  autoRange=false
  for(const id of fields){
   if(id==='pick')fillOptions()
   const elem=$('#'+id)
   if(elem)elem.value=settings[id]||''
  }
  draw()
 }
 const sharePreset=!platform&&group==='online'&&f.owner?teamWorkspace.shareControl(key):null
 function listPresets(name=''){
  $('#presets').innerHTML=reportOptions([['','我的筛选方案'],...presets.map(p=>[p.name,p.name])],name)
  $('#deleteFilter').hidden=!name
  if(sharePreset)sharePreset.hidden=!name
 }
 listPresets()
 $('#presets').onchange=e=>{
  const p=presets.find(p=>p.name===e.target.value)
  $('#deleteFilter').hidden=!p
  if(sharePreset)sharePreset.hidden=!p
  restore(p?.settings)
 }
 $('#saveFilter').onclick=()=>{
  const settings=read(),selectedName=$('#presets').value
  popup('保存筛选方案',`<form id="presetForm"><label>方案名称<input name="name" required maxlength="32" placeholder="例如，第一轮回收" value="${esc(selectedName)}"></label><p>仅自己可见，按问卷和数据来源分别保存。</p><button class="primary wide">保存</button></form>`)
  $('#presetForm').onsubmit=async e=>{
   e.preventDefault()
   const name=new FormData(e.target).get('name').trim()
   const p=presets.find(p=>p.name===name)
   if(p&&!confirm(L('已有同名方案，确认覆盖？','Overwrite the existing filter with this name?','同名の絞り込み条件を上書きしますか？')))return
   try{
    await api(endpoint+'save',{name,settings})
    if(!e.target.isConnected)return
    if(p)p.settings=settings;else presets.push({name,settings})
    modal.close();listPresets(name);toast('已保存筛选方案')
   }catch(e){errorText(e)}
  }
 }
 $('#deleteFilter').onclick=async()=>{
  const name=$('#presets').value
  if(!confirm(L('确认删除方案“'+name+'”？','Delete the filter “'+name+'”?','絞り込み条件「'+name+'」を削除しますか？')))return
  try{
   await api(endpoint+'delete',{name})
   presets.splice(presets.findIndex(p=>p.name===name),1);listPresets();toast('方案已删除')
  }catch(e){toast(e.message)}
 }
 function rangeLabel(start,end){return (start||'不限')+' 至 '+(end||'不限')}
 const downloads=canExport?reportExport(key,group,f,answers.length,endpoint,()=>{
  clearTimeout(timeoutId)
  if(search.value!==stateSearch)draw()
 }):null
 function changeTabUI(){
  $$('[data-tab]').forEach(b=>{b.classList.toggle('selected',b.dataset.tab===tab);b.setAttribute('aria-pressed',String(b.dataset.tab===tab))})
  $('#criteria').hidden=tab==='channels'
  $('#periodB').hidden=tab!=='compare'
  $('#labelA').textContent=tab==='compare'?'A 组':'提交日期'
 }
 const audienceState={}
 const recordState={notes:new Map(),reverse:false,full:false,selected:null}
 let stateSearch='',autoRange=false
 function switchTab(value){
  if(value==='channels'&&m)return navigate(reportLink(key,'channels')+'&source=online')
  if(tab===value)return
  if(tab==='compare'&&autoRange){$('#from').value=$('#until').value=$('#compareFrom').value=$('#compareTo').value='';autoRange=false}
  tab=value
  history.replaceState(null,'',reportLink(key,tab)+'&source='+group)
  draw();reveal($('#reportBody'))
 }
 function draw(){
  recordState.cleanup?.()
  stateSearch=search.value
  changeTabUI()
  if(tab==='compare'&&allDates.length&&!$('#from').value&&!$('#until').value&&!$('#compareFrom').value&&!$('#compareTo').value){
   autoRange=true
   const middle=Math.ceil(allDates.length/2)
   $('#from').value=allDates[0];$('#until').value=allDates[middle-1]
   if(allDates[middle]){$('#compareFrom').value=allDates[middle];$('#compareTo').value=allDates.at(-1)}
  }
  const v=read(),x=search.value.trim().toLowerCase(),target=$('#reportBody')
  const filterQuestion=choiceQuestions.find(q=>String(q.id)===v.groupBy)
  const subset=answers.map((_,i)=>i).filter(i=>{
   const state=reviews[i+1]?.at(-1)?.state
   const matchReview=!v.review||(v.review.startsWith('signal:')?monitor116.matches(signals[i],v.review):v.review==='auto'?signals[i].length:v.review==='todo'?signals[i].length&&!state:v.review==='untouched'?!state:state===v.review)
   return (!v.duration||projects115.bucket(data.details[i]?.[3])===v.duration)&&matchReview&&analytics.accepts(answers[i])&&(!v.channel||(channelIds[i]||'none')===v.channel)&&(!v.groupBy||!v.pick||includesValue(filterQuestion?.kind==='rank'?answers[i][v.groupBy]?.[0]:answers[i][v.groupBy],v.pick))&&docs[i].includes(x)
  })
  const range=(start,end)=>subset.filter(i=>(!start||dates[i]>=start)&&(!end||dates[i]<=end))
  ids=range(v.from,v.until)
  downloads?.update(ids,tab)
  const filtered=ids.map(i=>answers[i])
  analytics.summary(ids.length)
  $('#matches').textContent=(tab==='compare'?'A 组匹配 ':'匹配 ')+ids.length+' / '+answers.length+' 份'
  if(tab==='channels'){
   target.innerHTML=channelSummary(channels)
   $$('[data-answers-for]').forEach(b=>b.onclick=()=>{listPresets();restore({channel:b.dataset.answersFor});switchTab('records')})
   return
  }
  if((v.from&&v.until&&v.from>v.until)||(tab==='compare'&&v.compareFrom&&v.compareTo&&v.compareFrom>v.compareTo)){
   target.innerHTML=empty('起始日期不能晚于截止日期');return
  }
  if(tab==='compare'){
   if(!v.compareFrom&&!v.compareTo){target.innerHTML=empty('请选择 B 组的起止日期');return}
   const second=range(v.compareFrom,v.compareTo)
   target.innerHTML=comparePeriods(questions,filtered,second.map(i=>answers[i]),[rangeLabel(v.from,v.until),rangeLabel(v.compareFrom,v.compareTo)],!!m)
   return
  }
  if(tab==='board'){
   const panel=document.createElement('div')
   target.replaceChildren(panel)
   return briefsUI.mount(panel,{kind:key,...(ids.length<answers.length?{serials:ids.map(i=>i+1)}:{})})
  }
  if(!ids.length){target.innerHTML=empty(answers.length?'未找到匹配的答卷':'暂未收到答卷');return}
  if(tab==='quality')return monitor116.quality(target,ids,signals,reviews,value=>{
   recordState.selected=null
   $('#review').value=value
   switchTab('records')
  })
  if(tab==='audience')return projects115.audience(target,ids,answers,questions,data.details,audienceState)
  if(tab==='records')return records(key,data,ids,{signals,endpoint,state:recordState})
  if(tab==='cross')return analytics.cross(filtered,{key,group,canExport})
  target.innerHTML=`<p class="anHint">选中人数或图表区域，可查看对应答卷。</p><div class="spread chartNav"><select id="jump" aria-label="题目定位">${reportOptions([['','快速定位题目'],...questions.map(q=>[q.id,'Q'+q.id+' '+q.title])])}</select><div class="btns"><button data-mode="bar" class="${mode==='bar'?'soft':''}">${icon('ChartBar',16)}条形图</button><button data-mode="pie" class="${mode==='pie'?'soft':''}">${icon('ChartPie',16)}环形图</button>${canExport?`<button id="print" title="打印统计报告">${icon('Printer',16)}</button>`:''}</div></div>
  ${questions.map(q=>questionStats(q,filtered,mode,!!m)).join('')}`
  analytics.charts()
  $('#jump').onchange=e=>{if(e.target.value)$('#stat'+e.target.value).scrollIntoView({behavior:reducedMotion.matches?'auto':'smooth'})}
  $$('[data-mode]').forEach(b=>b.onclick=()=>{mode=b.dataset.mode;draw()})
  if($('#print')){
   $('#print').onclick=async()=>{try{await api(endpoint+'chart',{});window.print()}catch(e){toast(e.message)}}
   questions.filter(q=>q.kind==='matrix').forEach(q=>{
    $$('#stat'+q.id+' .factor>.spread').forEach((head,i)=>{
     head.insertAdjacentHTML('beforeend',`<button class="insPlot" title="下载量表图表 PNG" aria-label="下载第 ${q.id} 题第 ${i+1} 行图表">${icon('Download',16)}</button>`)
     head.lastElementChild.onclick=()=>{
      const series={kind:'rating',id:q.id+'-'+(i+1),title:q.title+' · '+q.factors[i]}
      downloadPlot(endpoint,series,filtered.map(r=>({[series.id]:r[q.id]?.[i]})),mode).catch(e=>toast(e.message))
     }
    })
   })
   for(const q of choiceQuestions){
    if(!filtered.some(a=>populated(a[q.id])))continue
    const head=$('#stat'+q.id+' .questionHead')
    head.insertAdjacentHTML('beforeend',`<button class="insPlot" title="下载图表 PNG" aria-label="下载第 ${q.id} 题图表">${icon('Download',16)}</button>`)
    head.lastElementChild.onclick=()=>downloadPlot(endpoint,q,filtered,mode).catch(e=>toast(e.message))
   }
  }
 }
 let timeoutId
 $('#criteria').onchange=e=>{
  if(e.target.id==='presets'||(e.target===search&&search.value===stateSearch))return
  if(e.target.matches('input[type=date]'))autoRange=false
  if(e.target.id==='groupBy')fillOptions()
  draw()
 }
 search.oninput=()=>{clearTimeout(timeoutId);timeoutId=setTimeout(()=>{if(search.value!==stateSearch)draw()},180)}
 $('#reset').onclick=()=>{delete audienceState.region;listPresets();restore()}
 $$('[data-tab]').forEach(b=>b.onclick=()=>switchTab(b.dataset.tab))
 draw()
 const poll=new AbortController()
 if(guarded){
  protectReport(poll.signal)
  $('.reportHeader').insertAdjacentHTML('beforeend','<div class="guardNotice" role="note">'+icon('LockKeyhole',16)+'<span>发布者已限制复制、拖动和打印问卷结果。</span></div>')
 }
 const interval=setInterval(async()=>{
  try{
   const v=await api('session?q='+key,null,poll.signal)
   if(!poll.signal.aborted&&(v.user!==session.user||['owner','access','noCopy','requestsOff','exportOff','privateResults'].some(name=>v.forms[key]?.[name]!==f[name])||v.forms[key]?.request?.state!==f.request?.state))refreshView()
  }catch{}
 },8000)
 disposeView=()=>{downloads?.dispose();recordState.cleanup?.();clearTimeout(timeoutId);clearInterval(interval);poll.abort()}
}

function historyImport(kind,data){
 if(!platform||!session.admin||!preset(kind))return toast('仅平台管理员可以补录历史信息')
 const label=kind==='tourist'?'游客':'住宿经营者'
 const regionLabel=kind==='tourist'?'常住地':'所在区域'
 popup('批量导入 IP 与时间',`<div class="importIntro spread"><div><b>${label}问卷 · ${data.batchMeta?.[2]||data.rows.length} 份</b><br>已填好原表编号、提交日期和${regionLabel}</div>
 <button type="button" id="downloadTemplate" class="soft">${icon('Download',16)}下载 CSV 模板</button></div>
 <p>按编号匹配，核对原始日期和${regionLabel}。地区仅供核对，旧模板仍可用。时间请填北京时间 <b>HH:mm:ss</b>，精确到秒。可只填 IP 或提交时间，填写同一天的开始时间和提交时间，系统会自动计算填写时长。空白字段保留原值。</p>
 <div class="spread fileRow"><button id="pickFile">选择文件</button><input type="file" accept=".csv,.tsv,.txt" id="historyFile" hidden><span id="chosen">支持 CSV、TSV 或从 Excel 粘贴</span></div>
 <textarea id="importText" aria-label="导入内容" rows="5" wrap="off" spellcheck="false" placeholder="请连表头一起粘贴，或选择文件&#10;问卷编号,提交日期,${regionLabel},提交IP,提交时间,开始时间"></textarea>
 <p class="hint">填写时长 = 提交时间 − 开始时间。例如 09:30:10 开始，09:32:35 提交，时长为 145 秒。缺少任一时间时，时长显示为未记录。</p>
 <label class="overwrite"><input type="checkbox" id="overwrite">允许覆盖已有的 IP 或时间</label>
 <div id="importSummary" aria-live="polite"></div>
 <div class="btns importActions"><button id="inspect" class="primary">校验并预览</button><button id="commit" disabled>确认导入</button></div>`)
 modal.className='detailDialog importer';modal.scrollTop=0
 const input=$('#importText'),file=$('#historyFile'),overwrite=$('#overwrite'),out=$('#importSummary')
 const preview=$('#inspect'),save=$('#commit'),pick=$('#pickFile'),labelFile=$('#chosen')
 modal.addEventListener('close',()=>{if(!modal.open)modal.replaceChildren()},{once:true})
 let token=''
 function reset(){
  token='';out.innerHTML='';save.disabled=true;save.textContent='确认导入'
  save.className='';preview.className='primary'
 }
 function busy(value){
  input.disabled=pick.disabled=overwrite.disabled=preview.disabled=value
  save.disabled=value||!token
 }
 input.oninput=()=>{reset();labelFile.removeAttribute('data-raw');labelFile.textContent='已编辑导入内容'}
 overwrite.onchange=reset
 const downloadTemplate=$('#downloadTemplate'),warning=$('dialog .error')
 downloadTemplate.onclick=async()=>{
  downloadTemplate.disabled=true;warning.textContent=''
  try{
   const response=await fetch(apiRoot+'history-template/'+kind,{cache:'no-store'})
   if(response.status===401)throw new Error('管理员登录已过期，请刷新页面并重新登录后下载。')
   if(!response.ok||!response.headers.get('Content-Type')?.startsWith('text/csv')){
    throw new Error('暂时无法获取模板，请刷新重试，或使用网站目录中“导入模板”文件夹内的 CSV。')
   }
   const file=await response.blob()
   const link=document.createElement('a')
   link.href=URL.createObjectURL(file)
   link.download=L(label+'-IP与时间导入模板.csv',kind+'-IP-and-times.csv',kind+'-IPと時刻の取り込み.csv')
   modal.append(link);link.click();link.remove()
   setTimeout(()=>URL.revokeObjectURL(link.href),60000)
  }catch(e){warning.textContent=e.message;modal.scrollTop=modal.scrollHeight}
  finally{downloadTemplate.disabled=false}
 }
 pick.onclick=()=>file.click()
 file.onchange=async()=>{
  const source=file.files[0]
  if(!source)return
  file.value='';reset();busy(true);input.value='';labelFile.setAttribute('data-raw','');labelFile.textContent=source.name
  try{
   if(!/\.(csv|tsv|txt)$/i.test(source.name)||source.size>300000)throw new Error('请选择 300 KB 以内的 CSV 或 TSV 文本文件')
   const raw=await source.arrayBuffer()
   try{input.value=new TextDecoder('utf-8',{fatal:true}).decode(raw)}
   catch{input.value=new TextDecoder('gb18030',{fatal:true}).decode(raw)}
  }catch(e){out.textContent=e.message}
  finally{busy(false)}
 }
 async function submit(confirm){
  const request={kind,text:input.value,overwrite:overwrite.checked}
  if(confirm)request.token=token
  reset();busy(true)
  try{
   const result=await api('history',request)
   if(confirm){
    modal.close()
    sessionStorage.setItem('importCount',result.count)
    refreshView();return
   }
   const {errors,skipped,changes}=result
   token=result.token||''
   const summary=`待更新 ${changes.length} 份 · 跳过 ${skipped} 份 · 错误 ${errors.length} 行`
   out.innerHTML=`<strong>${summary}</strong>`
   if(errors.length){
    out.innerHTML+=`<div class="importErrors">本批未写入，请修正后重新校验。${errors.map(x=>`<div>${esc(x)}</div>`).join('')}</div>`
   }else if(token){
    const estimate=r=>{
     const [,start,end]=r.new
     if(!start||!end)return '未记录'
     const seconds=v=>v.slice(-8).split(':').reduce((a,t)=>a*60+Number(t),0)
     return seconds(end)-seconds(start)+' 秒'
    }
    const cell=(r,i)=>`<td>${r.old[i]&&r.new[i]!==r.old[i]?`<del>${esc(r.old[i])}</del>`:''}${esc(r.new[i])||'—'}</td>`
    out.innerHTML+=`<div class="scroll"><table><thead><tr><th>问卷编号</th><th>原始日期</th><th>${regionLabel}</th><th>提交 IP</th><th>提交时间</th><th>开始时间</th><th>预计填写时长</th></tr></thead><tbody>${changes.map(r=>`<tr><td>${esc(r.code)}</td><td>${esc(r.day)}</td><td data-raw>${esc(r.region)}</td>${cell(r,0)}${cell(r,2)}${cell(r,1)}<td>${estimate(r)}</td></tr>`).join('')}</tbody></table></div>`
    save.textContent=`确认导入 ${changes.length} 份`;save.className='primary';preview.className=''
   }else out.innerHTML+='<p>没有需要更新的记录，空白或相同的值会自动跳过。</p>'
  }catch(e){out.textContent=e.message}
  finally{busy(false);modal.scrollTop=modal.scrollHeight}
 }
 preview.onclick=()=>submit(false)
 save.onclick=()=>submit(true)
}
