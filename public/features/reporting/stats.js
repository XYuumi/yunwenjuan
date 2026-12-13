'use strict'
// The key is carried in the fragment, never in a request URL or referrer.
const statsSource=source=>source==='original'?L('原始问卷','Original responses','元の回答'):L('在线答卷','Online responses','オンライン回答')
const statsLabels=()=>({
 individual:L('查看单份答卷','View individual responses','個別回答を表示'),
 text:L('查看开放题原文','View written answers','自由記述を表示'),
 ip:L('查看 IP 地址','View IP addresses','IP アドレスを表示'),
 export:L('导出 Excel','Export Excel','Excel 出力')
})
function statAudience(p,expiry){
 const view=[L('逐题统计','Statistics','設問別集計')]
 if(p.individual)view.push(L('答卷明细与提交时间','Individual answers and submission times','個別回答と送信日時'))
 if(p.text)view.push(L('开放题原文','Written answers','自由記述'))
 if(p.individual&&p.ip)view.push(L('IP 地址','IP addresses','IP アドレス'))
 const download=!p.export?L('不可导出','Disabled','出力不可'):p.individual?
  L('答卷明细','Individual responses','個別回答')+(p.ip?L('（可选 IP）',' (optional IP)','（IP を追加可能）'):''):
  p.text?L('汇总统计和开放题原文','Statistics and written answers','集計と自由記述'):L('仅汇总统计','Summary only','集計のみ')
 return `<dl class="statAudience">
  <div><dt>${icon('Eye',15)}${L('可查看','View','閲覧')}</dt><dd>${view.join(L('、',', ','、'))}</dd></div>
  <div><dt>${icon('FileSpreadsheet',15)}Excel</dt><dd>${download}</dd></div>
  <div><dt>${icon('Clock3',15)}${L('有效期','Access','有効期限')}</dt><dd>${esc(expiry)}</dd></div>
 </dl>`
}
const statUntil=expires=>expires?expires+' '+L('到期（北京时间）','expiry (UTC+8)','まで（UTC+8）'):L('长期有效','No expiry','無期限')
const statPreviewTitle=()=>L('以接收者身份预览','Preview as recipient','受信者としてプレビュー')
const statTextNotice=()=>L('接收者也能看到后续补录的开放题原文，可能含个人信息。','Recipients can also see written answers added later. These may contain personal information.','後日追加した自由記述も閲覧できます。個人情報が含まれる場合があります。')
async function statsSharing(kind,source){
 const call=(action,params={})=>api('stats-share',{kind,source,action,...params})
 const heading=L('分享问卷统计','Share survey results','集計結果を共有')
 const f=session.forms[kind]
 popup(heading,'<div id="statManage" role="status">正在加载…</div>')
 modal.classList.add('guardDialog','statManageDialog')
 const host=$('#statManage'),labels=statsLabels()
 const active=()=>host.isConnected&&modal.open
 modal.addEventListener('close',()=>host.replaceChildren(),{once:true})
 let all
 function list(){
  if(!active())return
  if(!all.links.length)return draw({...all})
  host.innerHTML=`<div class="statScope"><span>${icon('ChartColumnBig',17)}${statsSource(source)}</span><b data-raw>${esc(f.title)}</b></div>
   <p>${L('每条链接单独授权，可为不同接收人设置不同权限。','Create independent links for different recipients.','相手ごとにリンクの権限を設定できます。')}</p>
   <div class="statGrants">${all.links.map(r=>`<button class="statGrantItem" data-grant="${r.id}"><span><b data-raw>${esc(r.label||L('统计链接','Link','リンク')+' #'+r.id)}</b>
    <small>${r.expired?L('已过期','Expired','期限切れ'):r.paused?L('已暂停','Paused','停止中'):esc(statUntil(r.expires))}</small>
    <span class="statTags"><span>${L('逐题统计','Statistics','設問別集計')}</span>${Object.keys(labels).filter(k=>r.permissions[k]).map(k=>'<span>'+labels[k]+'</span>').join('')}</span></span>${icon('ChevronRight',18)}</button>`).join('')}</div>
   <div class="guardFoot"><button class="primary" id="statNew" ${all.paused||all.links.length>=30?'disabled':''}>${icon('Plus',16)}${L('新建分享链接','New link','リンクを追加')}</button></div>`
  for(const b of host.querySelectorAll('[data-grant]'))b.onclick=()=>draw({...all,...all.links.find(r=>r.id===Number(b.dataset.grant))})
  $('#statNew').onclick=()=>draw({canExport:all.canExport})
  modal.scrollTop=0
 }
 function draw(state,editing=false){
  if(!active())return
  const p=state.permissions||{},live=state.active
  const intro=(all.links.length?'<button type="button" class="link" id="statAll">‹ '+L('全部链接','All links','リンク一覧')+'</button>':'')+`<div class="statScope"><span>${icon('ChartColumnBig',17)}${statsSource(source)}</span><b data-raw>${esc(f.title)}</b>${state.label&&!editing?'<small data-raw>'+esc(state.label)+'</small>':''}</div>`
  const revoke=`<button type="button" id="statRevoke">${L('撤销链接','Revoke link','リンクを無効化')}</button>`
  const row=(key,hint)=>`<label class="guardRow"><span><b>${labels[key]}</b><small id="statHint-${key}">${hint}</small></span><input name="${key}" type="checkbox" role="switch" aria-label="${labels[key]}" ${live&&p[key]?'checked':''}></label>`
  const link=live?publicOrigin()+'/results#stats='+state.token:''
  const tip=L('持链接免登录查看，包含后续新增答卷。当前筛选不生效。','Anyone with the link can view results, including new responses. Filters do not apply.','リンクがあればログイン不要で新規回答も閲覧できます。絞り込みは適用されません。')
  if(state.paused||state.expired){
   host.innerHTML=intro+'<p>'+(state.expired?L('原链接已过期','Link expired','期限切れ'):L('统计分享已暂停，请检查问卷和账号的访问设置。','Sharing paused. Check access settings.','共有は停止中です。アクセス設定をご確認ください。'))+'</p><div class="guardFoot">'+(state.id?revoke:'')+'</div>'
  }else if(live&&!editing){
   host.innerHTML=intro+`<div class="guardBody"><h3>${L('免登录链接','Guest link','ログイン不要のリンク')}</h3>
    <div class="statLink"><input id="statUrl" readonly aria-label="${heading}" value="${esc(link)}"><button id="statCopy" class="primary">${L('复制链接','Copy link','コピー')}</button></div>
    ${statAudience(p,statUntil(state.expires))}
    <a id="statPreview" class="link" href="${esc(link)}" target="_blank" rel="noopener noreferrer">${icon('Eye',17)}${statPreviewTitle()}${icon('ArrowUpRight',16)}</a>
    <p>${icon('ShieldCheck',16)}${tip}${p.text?' '+statTextNotice():''}</p></div>
    <div class="guardFoot">${revoke}<button id="statChange" class="soft">${L('更改授权','Change permissions','権限を変更')}</button></div>`
   $('#statCopy').onclick=async()=>{try{await navigator.clipboard.writeText(link);toast('链接已复制')}catch{$('#statUrl')?.select();toast(L('请复制选中的链接','Copy the selected link','選択したリンクをコピーしてください'))}}
   $('#statChange').onclick=()=>draw(state,true)
  }else{
   host.innerHTML=intro+`<form id="statGrant"><div class="guardBody">
    <label>${L('链接备注（仅自己和管理员可见）','Private label for owner and admins','管理用メモ（非公開）')}<input name="label" autocomplete="off" maxlength="40" placeholder="${L('选填，如项目组、外部评审','Optional, e.g. review team','任意、例：審査チーム')}" value="${esc(state.label)}"></label>
    <p>${icon('ShieldCheck',16)}${tip}</p>
    <label class="statExpiry">${L('链接有效期','Link lifetime','有効期限')}<select name="days">${optionsHTML([[1,L('1 天','1 day','1 日')],[7,L('7 天','7 days','7 日')],[30,L('30 天','30 days','30 日')],[0,L('长期有效','No expiry','無期限')]],7)}</select></label>
    <h3>${L('附加权限','Additional permissions','追加の権限')}</h3>
    ${row('individual',L('按编号查看每份回答和提交时间','See individual answers and submission times','回答内容と送信日時を表示'))}
    ${row('text',statTextNotice())}
    ${row('ip',L('需先允许查看单份答卷','Requires individual access','個別回答の権限が必要です'))}
    ${row('export','')}
    ${live?'<p>'+L('更新后原链接立即失效，请重新发送新链接。','This replaces the link. Send the new link again.','旧リンクは無効になります。新しいリンクを再送してください。')+'</p>':''}
    <details id="statProspect"><summary>${icon('Eye',17)}${statPreviewTitle()}${icon('ChevronDown',16)}</summary>
     <div id="statCapabilities"></div>
     <small>${L('此处仅预览权限。生成链接后可查看实际页面。','Permissions only. Create the link to preview the live report.','権限のプレビューです。リンク作成後に実際の画面を確認できます。')}</small>
    </details>
    </div><div class="guardFoot"><button type="button" id="statCancel">取消</button><button type="submit" class="primary">${live?L('更新并换新链接','Replace link','リンク再発行'):L('生成分享链接','Create link','リンクを作成')}</button></div></form>`
   const form=$('#statGrant'),c=form.elements
   const access=()=>Object.fromEntries(Object.keys(labels).map(k=>[k,c[k].checked]))
   const sync=()=>{
    c.ip.disabled=!c.individual.checked
    if(c.ip.disabled)c.ip.checked=false
    c.export.disabled=state.canExport===false
    if(c.export.disabled)c.export.checked=false
    const duration=c.days.value==='0'?statUntil(''):L('生成后 ','From creation: ','発行から ')+c.days.selectedOptions[0].textContent
    $('#statCapabilities').innerHTML=statAudience(access(),duration)
    $('#statHint-export').textContent=c.export.disabled?L('问卷保护设置已禁止导出','Blocked by survey settings','出力が制限されています'):c.individual.checked?L('导出已授权的单份答卷字段','Download permitted response fields','許可された回答項目のみ出力'):c.text.checked?L('导出汇总统计和开放题原文','Summary and written answers','集計と自由記述を出力'):L('仅导出汇总统计','Summary statistics only','集計結果のみ出力')
   }
   form.onchange=sync;sync()
   $('#statProspect').ontoggle=e=>{
    if(e.target.open&&active())e.target.scrollIntoView({block:'nearest'})
   }
   $('#statCancel').onclick=()=>live?draw(state):all.links.length?list():modal.close()
   form.onsubmit=e=>{
    e.preventDefault()
    mutate('create',{id:state.id||undefined,label:c.label.value.trim(),days:Number(c.days.value),permissions:access()})
   }
  }
  if($('#statAll'))$('#statAll').onclick=list
  if($('#statRevoke'))$('#statRevoke').onclick=()=>{
   const footer=host.querySelector('.guardFoot')
   footer.innerHTML=`<button id="statBack">取消</button><button id="statConfirm" class="primary">${L('确认撤销链接','Confirm revocation','無効化を確認')}</button>`
   $('#statBack').onclick=()=>draw(state)
   $('#statConfirm').onclick=()=>mutate('revoke',{id:state.id})
  }
  modal.scrollTop=0
 }
 async function mutate(action,data){
  const buttons=[...host.querySelectorAll('button')]
  buttons.forEach(b=>b.disabled=true)
  try{
   const result=await call(action,data)
   if(!active())return
   all=result
   if(action==='revoke'){if(all.links.length)list();else modal.close();toast(L('统计分享链接已撤销','Link revoked','リンクを無効化しました'));return}
   draw({...all,...all.links.find(r=>r.id===all.id)})
  }catch(e){if(active()){buttons.forEach(b=>b.disabled=false);errorText(e)}}
 }
 try{all=await call('status');list()}catch(e){if(active())host.textContent=e.message}
}

function statBreakdown(q){
 const mean=q.average==null?'':`<span class="statMean">${L('平均值','Average','平均')} <b data-raw>${esc(q.average)}${esc(q.unit)}</b></span>`
 if(!q.options?.length)return mean
 const heading=`<div class="statBar statBarHead"><span>选项</span>${distributionAxis()}<span>人数</span><span>占比</span></div>`
 return mean+heading+q.options.map(o=>{
  const part=q.answered?Math.min(100,o.count*100/q.answered):0
  return `<div class="statBar"><span data-raw>${esc(o.label)}</span><i><i style="width:${part}%"></i></i><small>${o.count}</small><b>${ratio(o.count,q.answered)}</b></div>`
 }).join('')
}
function statQuestion(q,i,showText){
 const groups=(q.groups||[]).map(g=>`<div class="statGroup"><b data-raw>${esc(g.label)}</b> · ${g.answered}${statBreakdown({...g,unit:q.unit})}</div>`).join('')
 const texts=showText&&q.texts?.length?`<details><summary>${statsLabels().text} · ${q.texts.length}</summary><ol data-raw>${q.texts.map(a=>'<li>'+esc(a)+'</li>').join('')}</ol></details>`:''
 return `<article class="statItem" tabindex="-1"><div class="statQ"><b>Q${i+1}</b><h2 data-raw>${esc(q.title)}</h2></div>
 <div class="statMeta">${types[q.type]||''} · ${L('作答人数','Responses','回答数')} ${q.answered}${q.type==='rank'?L(' · 仅统计首选',' · First choices',' · 第1希望'):''}</div>
 ${statBreakdown(q)}${groups}${texts}</article>`
}
async function sharedStatistics(token,team=null){
 const target=team?.mount||main
 const scope=team?team.request:{token}
 const get=(action,fields,signal)=>api(team?'teams':action==='report'?'stats-public':'stats-detail',team?{...scope,action,...fields}:{token,...fields},signal)
 const stop=new AbortController(),signal=stop.signal
 let timeout,request=0
 disposeView=()=>{clearTimeout(timeout);stop.abort()}
 target.innerHTML='<div class="loading" role="status">正在加载…</div>'
 function unavailable(e){
  if(signal.aborted)return
  if(modal.open&&(modal.classList.contains('statDetail')||$('#statDownload')))modal.close()
  disposeView()
  if(team){target.innerHTML=empty(esc(e.message));return}
  message('LockKeyhole',L('无法查看问卷统计','Report unavailable','集計を表示できません'),esc(e.message))
 }
 try{
  const data=await get('report',{},signal)
  if(signal.aborted)return
  const p=data.permissions
  const expire=()=>{
   const remain=Date.parse(data.expires.replace(' ','T')+'+08:00')-clock()
   if(remain>0)timeout=setTimeout(expire,Math.min(2147483647,remain+20))
   else unavailable(new Error(L('链接已过期，请联系发布者。','This link has expired. Contact the publisher.','リンクの期限が切れました。')))
  }
  if(data.expires)expire()
  if(signal.aborted)return
  const wechatHint=L('如未开始下载，请点微信右上角“…”并选择“在浏览器打开”，再点击导出。','If the download does not start, use the WeChat menu to open this page in a browser and export again.','ダウンロードが始まらない場合は、WeChat のメニューからブラウザで開き、再度出力してください。')
  target.innerHTML=`<section class="statReport">
   <article class="statHero"><span>${icon('ChartColumnBig',18)}${L('问卷统计','Survey results','アンケート集計')} · ${statsSource(data.source)}</span>
   <h1 data-raw>${esc(data.title)}</h1>
   <div class="spread"><div class="statMetrics"><span>${L('答卷','Responses','回答')} <b>${data.total}</b></span><span>${L('题目','Questions','設問')} <b>${data.questions.length}</b></span></div>
   <div class="btns">${p.individual&&data.total?`<button id="statView">${statsLabels().individual}</button>`:''}${p.export?`<button class="primary" id="statExcel">${icon('Download',16)}${statsLabels().export}</button>`:''}</div></div>
   ${statAudience(p,statUntil(data.expires))}
   ${p.export&&inWeChat?`<small class="statWechat">${icon('Info',15)}${wechatHint}</small>`:''}
   <small>${L('占比按本题作答人数计算，多选题合计可能超过 100%。','Percentages use respondents per question. Multiple choices may exceed 100%.','設問ごとの回答者数を基準とし、複数選択では合計が100%を超える場合があります。')}</small></article>
   ${data.questions.length>1?`<div class="statNavigator"><label>${icon('List',17)}<select id="statJump" aria-label="${L('快速定位题目','Go to question','設問へ移動')}" data-raw>${optionsHTML([['',L('快速定位题目','Go to question','設問へ移動')],...data.questions.map((q,i)=>[i,'Q'+(i+1)+'  '+q.title])],'')}</select></label>
   <button id="statTop">${icon('ArrowUp',16)}${L('回到顶部','Top','先頭へ')}</button></div>`:''}
   ${data.questions.map((q,i)=>statQuestion(q,i,p.text)).join('')}</section>`
  const jump=$('#statJump')
  if(jump){
   const items=$$('.statReport .statItem')
   const report=$('.statReport'),header=$('.publicSite header')
   if(header&&window.ResizeObserver){
    const observer=new ResizeObserver(()=>report.style.setProperty('--statOffset',header.offsetHeight+'px'))
    observer.observe(header)
    signal.addEventListener('abort',()=>observer.disconnect(),{once:true})
   }
   const goTo=el=>el.scrollIntoView({block:'start',behavior:reducedMotion.matches?'instant':'smooth'})
   jump.onchange=()=>{
    if(jump.value==='')return
    const item=items[Number(jump.value)]
    jump.value=''
    item.focus({preventScroll:true})
    goTo(item)
   }
   $('#statTop').onclick=()=>goTo($('.statHero'))
  }
  if(data.noCopy)protectReport(signal,$('.statReport'))
  function openDetail(){
   popup(L('答卷明细','Response details','回答の詳細'),`<form id="statPager"><button type="button" id="statPrev" disabled>${L('上一份','Previous','前へ')}</button>
    <label><input type="number" aria-label="${L('答卷编号','Response number','回答番号')}" value="1" min="1" max="${data.total}" required> / ${data.total}</label><button type="submit">${L('跳转','Go','移動')}</button><button type="button" id="statNext">${L('下一份','Next','次へ')}</button></form><div id="statAnswers" aria-live="polite">正在加载…</div>`)
   modal.className='statDetail'
   const panel=$('#statAnswers'),pager=$('#statPager'),field=pager.querySelector('input'),prev=$('#statPrev'),next=$('#statNext')
   let current=0,wanted=1,pending
   const mark=n=>{prev.disabled=n<=1;next.disabled=n>=data.total}
   modal.addEventListener('close',()=>{pending?.abort();panel.replaceChildren()},{once:true})
   prev.onclick=()=>show(wanted-1)
   next.onclick=()=>show(wanted+1)
   pager.onsubmit=e=>{e.preventDefault();show(field.valueAsNumber)}
   async function show(serial){
    if(!Number.isInteger(serial)||serial<1||serial>data.total)return
    const id=++request
    pending?.abort()
    pending=new AbortController()
    wanted=serial;mark(serial)
    pager.setAttribute('aria-busy','true')
    const valid=()=>id===request&&!signal.aborted&&panel.isConnected&&modal.open
    try{
     const r=await get('detail',{serial},pending.signal)
     if(!valid())return
     current=serial;field.value=serial
     panel.innerHTML=`<div class="statTags"><span>${esc(r.code)}</span>${r.submitted?'<span>'+esc(r.submitted)+'</span>':''}${p.ip&&r.ip?'<span>IP '+esc(r.ip)+'</span>':''}</div>`+r.answers.map((a,i)=>`<div data-raw><b>${esc(a.id||i+1)}. ${esc(a.title)}</b><p>${esc(a.value)}</p></div>`).join('')
     panel.scrollTop=0
     reveal(panel,true)
    }catch(e){
     if(!valid()||e.name==='AbortError')return
     if([401,403,404,410].includes(e.status))return unavailable(e)
     wanted=current||1;mark(wanted);field.value=wanted
     if(!current)panel.textContent=e.message
     else toast(e.message)
    }finally{if(valid())pager.removeAttribute('aria-busy')}
   }
   show(1)
  }
  if($('#statView'))$('#statView').onclick=openDetail
  if($('#statExcel'))$('#statExcel').onclick=()=>{
   if(!p.individual)return download($('#statExcel'),[])
   popup(statsLabels().export,fieldPicker(p.ip,data.template,p.text&&data.template&&data.source==='online')+'<button class="primary wide" id="statDownload">确认下载</button>')
   modal.classList.add('statExportDialog')
   $('#statDownload').onclick=e=>download(e.currentTarget,checkedFields())
  }
  async function download(btn,fields){
   const markup=btn.innerHTML
   btn.disabled=true
   btn.textContent=L('正在生成…','Preparing…','作成中…')
   try{
    const r=await fetch(team?'/api/teams':'/api/stats-export',{signal,method:'POST',headers:{'Content-Type':'application/json','X-Survey':'1'},body:JSON.stringify(team?{...scope,action:'export',fields}:{token,fields})})
    if(!r.ok)throw Object.assign(new Error((await r.json()).error),{status:r.status})
    const blob=await r.blob()
    if(signal.aborted||!btn.isConnected||btn.id==='statDownload'&&!modal.open)return
    saveBlob(blob,data.title.replace(/[\\/:*?"<>|]/g,'-').slice(0,90)+'-'+statsSource(data.source)+'.xlsx')
    if(btn.id==='statDownload')modal.close()
   }catch(e){
    if(signal.aborted||!btn.isConnected)return
    if([401,403,404,410].includes(e.status))unavailable(e)
    else errorText(inWeChat?new Error(wechatHint):e)
   }finally{btn.disabled=false;btn.innerHTML=markup}
  }
 }catch(e){unavailable(e)}
}
words({'分享统计':'Share results'})
jaWords({'分享统计':'集計を共有'})
