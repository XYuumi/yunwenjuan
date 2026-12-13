'use strict'
function scheduleFields(f={}){
 return `<div class="ds-schedule">
 <section class="ds-repeat">
 <label>${L('填写规则','Submission rules','回答ルール')}
 <select name="responseMode">${optionsHTML([['repeat','可重复填写'],['once','仅可填写一次'],['edit','允许修改原答卷']],f.responseMode||'repeat')}</select></label>
 <small data-policy="repeat">${L('每次提交都新增一份答卷。可在收集设置中另设账号次数上限。','Each submission counts separately. Set an account limit in collection settings.','送信ごとに新しい回答になります。回数制限は収集設定で指定できます。')}</small>
 <small data-policy="once">${L('只能提交一次，提交后不可修改。','Submit only once. Changes are not allowed.','送信は1回のみで、変更はできません。')}</small>
 <small data-policy="edit">${L('再次进入可修改原答卷，不新增回收数。截止或暂停后禁止修改。','Edits replace the original response until collection closes.','受付期間中は元の回答を変更できます。回答数は増えません。')}</small>
 <div class="ds-identity"><label>${L('识别方式','Identify respondents','回答者の識別')}
 <select name="responseIdentity">${optionsHTML([['browser','本浏览器免登录'],['account','登录账号跨设备']],f.responseIdentity||'browser')}</select></label>
 <small class="browser-note">${L('清除 Cookie、换浏览器或设备后可能再次填写。指定名单或设置账号次数时仍需登录。','Clearing cookies or changing browsers or devices can allow another response. Account limits and allow lists still require sign-in.','Cookieの削除やブラウザ・端末の変更により再回答が可能です。回答者の指定やアカウント上限にはログインが必要です。')}</small>
 <small class="shared-note">${L('共用浏览器的人也可能访问或修改这份答卷。','Anyone using this browser may access or change this response.','同じブラウザを使う人も回答の閲覧・修正ができます。')}</small>
 <small class="account-note">${L('需要登录，换设备后仍可识别同一账号。','Sign in to identify the same account across devices.','ログインすると別の端末でも同じアカウントを識別します。')}</small></div>
 <label class="ds-check"><input name="allowResume" type="checkbox" ${f.allowResume===false?'':'checked'}>${L('自动暂存填写进度，允许本机续填 24 小时','Autosave progress on this device for 24 hours','回答を端末に24時間自動保存する')}</label></section>
 <label>开放时间（北京时间，留空立即开放）<input type="datetime-local" name="opensAt" value="${esc(f.opensAt||'')}"></label>
 <label>提交后的结束语<textarea name="closing" rows="2" maxlength="300" placeholder="感谢您的参与，您的答卷已保存。">${esc(f.closing||'')}</textarea></label>
 </div>`
}
function readSchedule(el){
 const find=name=>el.querySelector('[name="'+name+'"]')
 if(!find('opensAt'))return {}
 return {responseIdentity:find('responseIdentity').value,responseMode:find('responseMode').value,opensAt:find('opensAt').value,closing:find('closing').value.trim(),allowResume:find('allowResume').checked}
}
function shareCode(canvas,url){
 const qr=new LocalQR(-1,0)
 qr.addData(url);qr.make()
 const n=qr.getModuleCount(),s=Math.floor(504/(n+8))
 canvas.width=canvas.height=(n+8)*s
 const c=canvas.getContext('2d')
 c.fillStyle='#fff';c.fillRect(0,0,canvas.width,canvas.height);c.fillStyle='#132540'
 for(let i=0;i<n;i++)for(let j=0;j<n;j++)if(qr.isDark(i,j))c.fillRect((j+4)*s,(i+4)*s,s,s)
}
function sharePoster(canvas,qr,card){
 canvas.width=900;canvas.height=1280
 const c=canvas.getContext('2d'),g=c.createLinearGradient(0,0,820,1240)
 g.addColorStop(0,'#2347e5');g.addColorStop(1,'#138af1');c.fillStyle=g;c.fillRect(0,0,900,1280)
 c.fillStyle='#ffffff12'
 for(const [x,y,r] of [[860,100,395],[860,100,299],[36,1200,330]]){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()}
 c.fillStyle='#fff';c.textAlign='center'
 c.font='bold 36px sans-serif';c.fillText(site.name+L('   /   问卷邀请','   /   Survey invitation','   /   アンケートのお願い'),450,108,730)
 function lines(text,y,size,h,max){
  c.font='bold '+size+'px sans-serif'
  let line='',i=1
  for(const ch of text.replace(/\s+/g,' ')){
   if(c.measureText(line+ch).width>698){
    if(i===max){line+='…';break}
    c.fillText(line,450,y,736);y+=h;i++;line=''
   }
   line+=ch
  }
  c.fillText(line,450,y,736)
 }
 lines(card.title,245,62,82,3)
 lines(card.summary,501,30,49,2)
 c.fillStyle='#fff';c.fillRect(169,632,562,562)
 c.drawImage(qr,(900-qr.width)/2,632+(562-qr.height)/2)
 c.font='bold 28px sans-serif';c.fillText(L('扫码或长按识别二维码填写问卷','Scan or press and hold the QR code to take the survey.','QRコードを読み取るか長押しして回答してください'),450,1253,820)
}
function shareLinks(title,summary){
 return `<div class="ds-links">
 <div><canvas aria-label="填写二维码" id="dsCode"></canvas><a class="link" download="问卷二维码.png" id="dsSaveQR">保存二维码</a></div>
 <div><canvas aria-label="邀请海报" id="dsPoster"></canvas><a class="link" download="问卷邀请.png" id="dsSavePoster">下载海报</a></div>
 </div><input aria-label="填写链接" id="dsUrl" readonly><button type="button" class="primary wide" id="copyForm">${icon('Link2')}复制填写链接</button>
 <div class="share116"><button type="button" id="dsInvite">复制邀请语</button><button type="button" id="dsNative" hidden>系统分享</button><button type="button" id="dsLarge" aria-expanded="false">长按保存海报</button></div>
 <textarea id="dsManual" aria-label="邀请语" readonly hidden></textarea><img id="dsImage" alt="邀请海报" width="900" height="1280" hidden>
 ${local&&!site.domain?'<p>当前链接仅供本机访问，跨设备填写需使用已部署的域名。</p>':''}`
}
function bindShareLinks(path,card){
 const url=publicOrigin()+path,qr=$('#dsCode'),poster=$('#dsPoster'),link=$('#dsUrl')
 link.value=url
 link.onclick=()=>link.select()
 $('#copyForm').onclick=async()=>{
  try{await navigator.clipboard.writeText(url);toast('链接已复制')}
  catch{link.focus();link.select()}
 }
 const invite=[card.title,card.summary,url].filter(Boolean).join('\n')
 const manual=$('#dsManual'),image=$('#dsImage'),large=$('#dsLarge'),native=$('#dsNative')
 manual.hidden=image.hidden=true
 large.setAttribute('aria-expanded','false')
 $('#dsInvite').onclick=async()=>{
  try{await navigator.clipboard.writeText(invite);toast('已复制')}
  catch{manual.value=invite;manual.hidden=false;manual.select()}
 }
 native.hidden=!navigator.share
 native.onclick=async()=>{
  try{await navigator.share({title:card.title,text:card.summary||card.title,url})}
  catch(e){if(e.name!=='AbortError')$('#dsInvite')?.click()}
 }
 large.onclick=()=>{
  image.hidden=!image.hidden
  large.setAttribute('aria-expanded',String(!image.hidden))
  if(!image.hidden){image.src=$('#dsSavePoster').href;image.scrollIntoView({block:'nearest'})}
 }
 shareCode(qr,url)
 $('#dsSaveQR').href=qr.toDataURL()
 poster.redraw=()=>{
  sharePoster(poster,qr,card)
  $('#dsSaveQR').download=L('问卷二维码.png','survey-qr.png','回答用QRコード.png')
  $('#dsSavePoster').download=L('问卷邀请.png','survey-invitation.png','アンケートのお願い.png')
  $('#dsSavePoster').href=poster.toDataURL()
  if(!image.hidden)image.src=$('#dsSavePoster').href
 }
 poster.redraw()
}
window.addEventListener('languagechange',()=>$('#dsPoster')?.redraw?.())
function shareRoute(kind,channel,lang){
 const query=new URLSearchParams()
 if(channel)query.set('ch',channel)
 if(lang==='original'||Object.prototype.hasOwnProperty.call(interfaceLanguages,lang))query.set('lang',lang)
 return '/'+kind+(query.toString()?'?'+query:'')
}
async function shareSurvey(k){
 let card
 try{card=await api('distribution/'+k)}catch(e){toast(e.message);return}
 popup('发放问卷',`<div class="ds-tabs"><button aria-pressed="true">链接与渠道</button><button aria-pressed="false">微信分享卡片</button></div>
 <div id="dsChannels">
 <h3 data-raw>${titles[k]}</h3>
 ${card.available?'':'<p class="hint">当前未开放，打开链接只能看到状态说明。</p>'}
 <div class="shareFields119"><label><span>发放渠道</span><select id="dsChoice"></select></label>
 <label><span>问卷语言</span><select id="dsLanguage">${optionsHTML([['','跟随界面'],['original','原文'],...Object.entries(interfaceLanguages)],'')}</select></label></div>
 <form id="dsNew"><input id="dsName" aria-label="新渠道名称" maxlength="32" placeholder="如班级群、线下展台" required><button type="submit">新增渠道</button></form>
 ${shareLinks()}
 <p class="hint">选择渠道后，链接和二维码同步更新。在数据报表中可查看各渠道的打开、开始与提交次数。</p>
 <button class="link wide" id="copyResult">复制结果申请链接</button></div>
 <form id="dsEditor" hidden>
 <p class="hint">${card.wxEnabled?'已配置微信接口，实际显示取决于公众号权限及客户端。':'未启用公众号接口。仍可设置公开网页预览，微信卡片以客户端实际显示为准。'}<span>请勿填写隐私信息。</span></p>
 <label>分享标题<input name="title" maxlength="64" value="${esc(card.title)}"></label>
 <label>好友或群聊摘要<textarea name="summary" maxlength="120" rows="2">${esc(card.summary)}</textarea></label>
 <label>朋友圈标题<input name="timeline" maxlength="48" value="${esc([...card.timeline].slice(0,48).join(''))}"></label>
 <label>正方形封面<input type="file" accept="image/jpeg,image/png,image/webp" id="dsFile"></label>
 <div id="dsCrop" hidden><canvas width="240" height="240"></canvas>
 <div>${['放大','水平','垂直'].map((t,i)=>`<label>${t}<input type="range" min="${i?0:100}" max="${i?100:300}" value="${i?50:100}"></label>`).join('')}</div></div>
 <button type="button" id="dsReset" class="link">使用默认封面</button>
 ${brandFields111(card)}<div class="ds-previews"><small>好友或群聊</small><div><div><b data-raw></b><p></p></div><img alt=""></div><small>朋友圈</small><div><img alt=""><b data-raw></b></div></div>
 <button class="primary wide">保存卡片</button></form>`)
 modal.className='ds-modal'
 const select=$('#dsChoice'),editor=$('#dsEditor'),file=$('#dsFile'),crop=$('#dsCrop'),canvas=crop.querySelector('canvas')
 const readBrand=bindBrand111(editor)
 const slides=$$('.ds-tabs button')
 slides.forEach((btn,i)=>btn.onclick=()=>{
  slides.forEach(b=>b.setAttribute('aria-pressed',String(b===btn)))
  $('#dsChannels').hidden=i===1;editor.hidden=i===0;$('.ds-modal .error').textContent=''
 })
 function channels(selected){
  select.innerHTML=optionsHTML([['','默认链接（未区分）']],selected)+editorRawOptions(card.channels.map(x=>[x.id,x.name]),selected)
  const lang=$('#dsLanguage')
  lang.onchange=select.onchange=()=>bindShareLinks(shareRoute(k,select.value,lang.value),card)
  select.onchange()
 }
 channels('')
 $('#copyResult').onclick=()=>copyLink('/results?q='+k)
 async function save(form,body){
  const button=form.querySelector('button:not([type=button])'),error=$('.ds-modal .error')
  if(button.disabled)return
  if(form===editor)file.disabled=true
  button.disabled=true;error.textContent=''
  try{
   const fresh=await api('distribution/'+k,body)
   if(!form.isConnected||!modal.open)return
   card=fresh
   if(body.action==='channel'){channels(card.channels.at(-1).id);form.reset()}
   else{
    channels(select.value);slides[0].click()
    $('#dsCode').scrollIntoView({block:'center'})
    toast('分享卡片已保存，可扫码测试')
   }
  }catch(e){
   if(!form.isConnected||form.closest('[hidden]'))return
   form.after(error)
   error.textContent=e.message
   error.scrollIntoView({block:'nearest'})
  }
  finally{
   if(form===editor)file.disabled=false
   button.disabled=false
  }
 }
 $('#dsNew').onsubmit=e=>{e.preventDefault();save(e.target,{action:'channel',name:$('#dsName').value.trim()})}
 const context=canvas.getContext('2d'),sliders=$$('#dsCrop input'),submit=editor.querySelector('button.primary')
 let image=null,cover=card.cover.replace('/api/',apiRoot),reset=false
 function preview(){
  const data=new FormData(editor)
  const [title,timeline]=$$('.ds-previews b')
  title.textContent=data.get('title')||session.forms[k].title
  timeline.textContent=data.get('timeline')||title.textContent
  $('.ds-previews p').toggleAttribute('data-raw',!!data.get('summary'))
  $('.ds-previews p').textContent=data.get('summary')||'邀请您填写这份问卷，感谢您的参与。'
  $$('.ds-previews img').forEach(img=>img.src=cover)
 }
 function draw(){
  if(!image)return
  const {naturalWidth:w,naturalHeight:h}=image,size=Math.min(w,h)*100/sliders[0].value
  context.fillStyle='#fff';context.fillRect(0,0,240,240)
  context.drawImage(image,(w-size)*sliders[1].value/100,(h-size)*sliders[2].value/100,size,size,0,0,240,240)
  cover=canvas.toDataURL();preview()
 }
 sliders.forEach(s=>s.oninput=draw)
 file.onchange=async()=>{
  const f=file.files[0]
  if(!f||submit.disabled)return
  if(!/^image\/(png|jpeg|webp)$/.test(f.type)||f.size>10485760){
   file.value=''
   return toast('请选择 10 MB 以内的 JPG、PNG 或 WebP')
  }
  const img=new Image(),url=URL.createObjectURL(f)
  submit.disabled=file.disabled=true
  img.src=url
  try{
   await img.decode()
   if(f!==file.files[0]||!file.isConnected)return
   image=img;reset=false;crop.hidden=false
   sliders.forEach(s=>s.value=s.defaultValue);draw()
  }catch{
   if(file.isConnected&&file.files[0]===f){file.value='';toast('无法读取图片，请换一张封面')}
  }finally{
   submit.disabled=file.disabled=false
   URL.revokeObjectURL(url)
  }
 }
 $('#dsReset').onclick=()=>{reset=true;image=null;crop.hidden=true;file.value='';cover='/logo.svg';preview()}
 editor.oninput=preview
 editor.onsubmit=e=>{
  e.preventDefault()
  if(submit.disabled)return
  const body={action:'card',brand:readBrand(),...Object.fromEntries(new FormData(editor))}
  if(reset)body.pixels=''
  if(image){
   const a=context.getImageData(0,0,240,240).data
   let pixels=''
   for(let i=0;i<a.length;i+=4)pixels+=String.fromCharCode(a[i],a[i+1],a[i+2])
   body.pixels=btoa(pixels)
  }
  save(editor,body)
 }
 preview()
}

const inWeChat=/MicroMessenger/i.test(navigator.userAgent)
let wechatLibrary
async function configureWeChat(card,channel){
 if(!inWeChat||!card.wxEnabled)return
 const current=location.href.split('#')[0]
 // Pagination replaces the form, even when the survey and SDK session stay the same.
 const stillHere=()=>$('#survey')?.isConnected&&!card.hideShare&&location.href.split('#')[0]===current
 const failed=()=>{if(stillHere()&&$('#dsWechat'))$('#dsWechat').textContent='微信卡片暂不可用，可复制填写链接或保存二维码。'}
 const timer=setTimeout(failed,10000)
 try{
  if(!wechatLibrary)wechatLibrary=new Promise((resolve,reject)=>{
   const script=document.createElement('script')
   script.src='https://res.wx.qq.com/open/js/jweixin-1.6.0.js'
   script.onload=()=>resolve(window.wx)
   script.onerror=()=>{wechatLibrary=null;reject()}
   document.head.append(script)
  })
  const [wx,config]=await Promise.all([wechatLibrary,api('wx-config/'+page,{url:current})])
  if(!stillHere())return
  wx.error(()=>{clearTimeout(timer);failed()})
  const refresh=()=>{
   if(!stillHere())return
   const common={link:publicOrigin()+shareRoute(page,channel,card.shareLanguage),imgUrl:publicOrigin()+card.cover,fail:failed}
   try{
    const title=card.shareTitle||card.title
    wx.updateAppMessageShareData({...common,title,desc:card.summary})
    wx.updateTimelineShareData({...common,title:card.timeline===card.title?title:card.timeline})
   }catch{failed()}
  }
  card.refreshShare=null
  wx.ready(()=>{
   clearTimeout(timer)
   if(stillHere()){
    if($('#dsWechat'))$('#dsWechat').textContent='可使用微信右上角菜单分享问卷。'
    card.refreshShare=refresh;refresh()
   }
  })
  wx.config({...config,debug:false,jsApiList:['updateAppMessageShareData','updateTimelineShareData']})
 }catch{clearTimeout(timer);failed()}
}
function respondentShare(card,channel,lang){
 popup('分享填写链接',(inWeChat?'<p>请使用微信右上角菜单转发，或保存下方二维码。</p>':'')+shareLinks())
 modal.className='ds-modal'
 bindShareLinks(shareRoute(page,channel,lang),card)
}
