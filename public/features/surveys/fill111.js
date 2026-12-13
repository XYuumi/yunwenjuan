// Custom answer controls. Keep translated labels separate from submitted option values.
window.fill111=(()=>{
 const text={
  '滑块题':['Slider','スライダー'],'排序题':['Ranking','順位付け'],'图片选择题':['Image choice','画像選択'],
  '手写签名':['Signature','署名'],'附件上传':['File upload','ファイル添付'],
  '拖动滑块或输入 0 到 100 的整数':['Drag the slider or enter a whole number from 0 to 100.','スライダーを動かすか、0～100 の整数を入力してください。'],
  '请输入 0 到 100 的整数':['Enter a whole number from 0 to 100.','0～100 の整数を入力してください。'],
  '滑块数值':['Slider value','スライダーの値'],'清空回答':['Clear answer','回答を消去'],
  '请按优先顺序排列，第一项排在最上方。':['Rank in order of preference, with your first choice at the top.','優先順位の高いものから順に上から並べてください。'],
  '上移一位':['Move up','1つ上へ'],'下移一位':['Move down','1つ下へ'],'确认当前顺序':['Confirm this order','この順序で確定'],
  '已记录顺序':['Order recorded','順位を記録しました'],'请调整或确认当前顺序':['Reorder the choices or confirm their current order.','順序を変更するか、この順序で確定してください。'],
  '用手指或鼠标在框内签名。':['Sign in the box with your finger or mouse.','指またはマウスで枠内に署名してください。'],
  '签名区域':['Signature area','署名欄'],'清除签名':['Clear signature','署名を消去'],'已签名':['Signed','署名済み'],
  '请选择文件':['Choose a file','ファイルを選択'],'替换文件':['Replace file','ファイルを変更'],'移除文件':['Remove file','ファイルを削除'],
  '支持 PNG、JPEG 或 PDF，单个文件不超过 1 MB。':['PNG, JPEG or PDF, up to 1 MB per file.','PNG、JPEG、PDF に対応。1ファイルにつき 1 MB まで。'],
  '文件超过 1 MB，请重新选择。':['The file exceeds 1 MB. Choose a smaller file.','1 MB 以下のファイルを選択してください。'],
  '文件格式无效，请选择 PNG、JPEG 或 PDF。':['Choose a valid PNG, JPEG or PDF file.','有効な PNG、JPEG、PDF ファイルを選択してください。'],
  '无法读取文件，请重新选择。':['Could not read the file. Please select it again.','ファイルを読み込めません。もう一度選択してください。'],
  '正在读取文件…':['Reading file…','ファイルを読み込み中…'],
  '附件和签名共计过大，请缩小文件后再提交。':['The attachments and signatures are too large in total. Reduce the file sizes and try again.','添付ファイルと署名の合計サイズが大きすぎます。ファイルを小さくして再送信してください。'],
  '仅在自己的设备开启。签名和附件不在本机暂存，恢复后需重新提供。':['Use only on your own device. Signatures and attachments are not saved locally. Add them again when you resume.','ご自身の端末でのみ有効にしてください。署名と添付ファイルは保存されないため、再開時に再入力が必要です。'],
  '已恢复进度，请重新签名或选择附件。':['Progress restored. Please sign again or reselect attachments.','回答を復元しました。再度署名するか、添付ファイルを選び直してください。'],
  '问卷已更新，旧版本的本机暂存已清除。':['This survey has changed. The old local draft was cleared.','アンケートが更新されたため、旧版の一時保存データを消去しました。'],
  '已自动暂存':['Saved on this device','端末に保存済み'],'本页进度':['Current page','現在のページ']
 }
 words(Object.fromEntries(Object.entries(text).map(([k,v])=>[k,v[0]])))
 jaWords(Object.fromEntries(Object.entries(text).map(([k,v])=>[k,v[1]])))
 const kinds={slider:'滑块题',rank:'排序题',picture:'图片选择题',signature:'手写签名',file:'附件上传'}
 const sensitive=q=>q.kind==='signature'||q.kind==='file'
 const kindsList=new Set(Object.keys(kinds))
 const controls=new WeakMap()
 function stepsOf(steps){
  const out=[]
  steps.forEach((base,source)=>{
   let part
   for(const q of base.questions){
    if(!part||q.pageBreak===true){
     part={...base,source,questions:[]}
     out.push(part)
    }
    part.questions.push(q)
   }
  })
  return out
 }
 async function version(form){
  const raw=JSON.stringify(form)
  if(crypto.subtle){
   const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw))
   return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('')
  }
  // Insecure local previews have no SubtleCrypto. This detects changes only.
  let a=2166136261,b=5381
  for(let i=0;i<raw.length;i++){a=Math.imul(a^raw.charCodeAt(i),16777619);b=Math.imul(b,33)^raw.charCodeAt(i)}
  return [raw.length,a,b].join('-')
 }
 function markup(q){
  const label='aria-labelledby="f111title'+q.id+'"'
  if(q.kind==='slider')return `<div class="f111slider"><label><span>0</span><input type="range" min="0" max="100" step="1" value="50" ${label}><span>100</span></label>
   <input type="number" name="q${q.id}" min="0" max="100" step="1" inputmode="numeric" placeholder="–" aria-label="滑块数值">
   <button type="button" class="link" data-clear>清空回答</button></div><p class="hint">拖动滑块或输入 0 到 100 的整数</p>`
  if(q.kind==='rank')return `<p class="hint">请按优先顺序排列，第一项排在最上方。</p>
   <ol class="f111rank" ${label}>${(q.options||[]).map((opt,i)=>`<li draggable="true" data-index="${i}"><span data-raw data-option-index="${i}">${esc(opt)}</span>
   <button type="button" data-shift="-1" title="上移一位" aria-label="上移一位">↑</button><button type="button" data-shift="1" title="下移一位" aria-label="下移一位">↓</button></li>`).join('')}</ol>
   <div class="f111actions"><button type="button" class="soft" data-confirm>确认当前顺序</button><span class="f111measure" aria-hidden="true">已记录顺序</span><output aria-live="polite"></output><button type="button" class="link" data-clear hidden>清空回答</button></div>`
  if(q.kind==='picture')return `<div class="f111pictures" role="radiogroup" ${label}>${(q.options||[]).map((opt,i)=>{
   const src=q.images?.[i]
   return `<label>${typeof src==='string'&&/^data:image\/(?:jpeg|png);base64,[A-Za-z0-9+/]+=*$/i.test(src)?`<img alt="" src="${src}" loading="lazy" draggable="false">`:''}
     <span><input type="radio" name="q${q.id}" value="${esc(opt)}"><span data-raw data-option-index="${i}">${esc(opt)}</span></span></label>`
  }).join('')}</div>`
  if(q.kind==='signature')return `<p class="hint">用手指或鼠标在框内签名。</p><canvas class="f111sign" width="800" height="280" aria-label="签名区域"></canvas>
   <div class="f111actions"><span class="f111measure" aria-hidden="true">已签名</span><output aria-live="polite"></output><button type="button" data-clear>清除签名</button></div>`
  if(q.kind==='file')return `<div class="f111file"><label><input type="file" aria-label="请选择文件" accept=".png,.jpg,.jpeg,.pdf,image/png,image/jpeg,application/pdf"><span>请选择文件</span><span class="f111measure" aria-hidden="true">请选择文件</span><span class="f111measure" aria-hidden="true">替换文件</span></label>
    <p class="hint">支持 PNG、JPEG 或 PDF，单个文件不超过 1 MB。</p>
    <div class="f111actions"><output role="status"></output><button type="button" class="link" data-clear hidden>移除文件</button></div></div>`
  return ''
 }
 function localize(box,q,data){
  for(const node of box.querySelectorAll('[data-option-index]')){
   const index=node.dataset.optionIndex
   node.textContent=data[q.id+'.options.'+index]||q.options[index]
  }
 }
 function rank(box,q,saved,changed){
  const list=box.querySelector('ol'),items=Array.from(list.children),confirm=box.querySelector('[data-confirm]')
  const clear=box.querySelector('[data-clear]'),label=box.querySelector('output')
  let ranked=false,drag
  function announce(done){
   ranked=done
   confirm.hidden=ranked;clear.hidden=!ranked;label.textContent=done?'已记录顺序':''
   Array.from(list.children).forEach((li,i)=>{
    for(const button of li.querySelectorAll('button')){
     const dest=i+Number(button.dataset.shift)
     button.setAttribute('aria-disabled',String(dest<0||dest>=items.length))
    }
   })
  }
  function reset(){
   list.replaceChildren(...items)
   announce(false)
  }
  if(Array.isArray(saved)&&saved.length===items.length&&new Set(saved).size===items.length&&saved.every(v=>q.options.includes(v))){
   list.replaceChildren(...saved.map(v=>items[q.options.indexOf(v)]))
   announce(true)
  }else reset()
  function move(row,destination,focus){
   const arr=Array.from(list.children),index=arr.indexOf(row)
   if(index<0||!arr[destination]||index===destination)return
   row.remove()
   list.insertBefore(row,list.children[destination]||null)
   announce(true);changed()
   if(focus)focus.focus({preventScroll:true})
   row.scrollIntoView({block:'nearest'})
  }
  for(const item of items){
   item.ondragstart=e=>{drag=item;e.dataTransfer.setData('text/plain',item.dataset.index);e.dataTransfer.effectAllowed='move'}
   item.ondragover=e=>{if(drag)e.preventDefault()}
   item.ondrop=e=>{e.preventDefault();if(drag)move(drag,Array.from(list.children).indexOf(item));drag=null}
   item.ondragend=()=>{drag=null}
   for(const b of item.querySelectorAll('button'))b.onclick=()=>move(item,Array.from(list.children).indexOf(item)+Number(b.dataset.shift),b)
  }
  confirm.onclick=()=>{announce(true);changed();clear.focus({preventScroll:true})}
  clear.onclick=()=>{reset();changed();confirm.focus({preventScroll:true})}
  return {reset,read:()=>ranked?Array.from(list.children,n=>q.options[n.dataset.index]):null}
 }
 function slider(box,saved,changed){
  const range=box.querySelector('[type=range]'),number=box.querySelector('[type=number]')
  const valid=()=>number.value!==''&&Number.isInteger(number.valueAsNumber)&&number.valueAsNumber>=0&&number.valueAsNumber<=100
  const rangeChange=()=>{number.value=range.value;changed()}
  range.oninput=()=>{number.value=range.value}
  // Touching the thumb at its initial position may emit neither input nor click.
  range.onpointerup=range.onclick=()=>{if(!number.value)rangeChange()}
  number.oninput=()=>{if(valid())range.value=number.value}
  function reset(){number.value='';range.value=50}
  box.querySelector('[data-clear]').onclick=()=>{reset();changed()}
  number.value=saved??''
  if(valid())range.value=number.value
  return {reset,read:()=>valid()?String(number.valueAsNumber):null,error:()=>!valid()&&(number.value!==''||number.validity.badInput)?'请输入 0 到 100 的整数':''}
 }
 function signature(box,saved,changed){
  const canvas=box.querySelector('canvas'),ctx=canvas.getContext('2d'),label=box.querySelector('output')
  let value=null,pointer=null,revision=0
  ctx.strokeStyle=ctx.fillStyle='#102440';ctx.lineCap=ctx.lineJoin='round';ctx.lineWidth=4
  function reset(){
   revision++;pointer=null;value=null;label.textContent=''
   ctx.clearRect(0,0,canvas.width,canvas.height)
  }
  function position(e){
   const r=canvas.getBoundingClientRect()
   return [(e.clientX-r.left)*canvas.width/r.width,(e.clientY-r.top)*canvas.height/r.height]
  }
  function stop(e){
   if(e.pointerId!==pointer)return
   pointer=null
   value=canvas.toDataURL('image/png')
   label.textContent='已签名';changed()
  }
  canvas.onpointerdown=e=>{
   if(e.button!==0||pointer!==null||canvas.closest('form')?.getAttribute('aria-busy')==='true')return
   e.preventDefault()
   revision++
   pointer=e.pointerId
   canvas.setPointerCapture(pointer)
   const [x,y]=position(e)
   ctx.beginPath();ctx.arc(x,y,2,0,2*Math.PI);ctx.fill();ctx.beginPath();ctx.moveTo(x,y)
  }
  canvas.onpointermove=e=>{
   if(e.pointerId!==pointer)return
   ctx.lineTo(...position(e));ctx.stroke()
  }
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=stop
  box.querySelector('[data-clear]').onclick=()=>{reset();changed()}
  if(typeof saved==='string'&&saved.startsWith('data:image/png;base64,')){
   const img=new Image()
   value=saved;label.textContent='已签名'
   img.onload=()=>{if(!revision)ctx.drawImage(img,0,0)}
   img.src=saved
  }
  return {reset,read:()=>value}
 }
 async function filePayload(file){
  if(file.size>1024*1024)throw Error('文件超过 1 MB，请重新选择。')
  const bytes=new Uint8Array(await file.slice(0,8).arrayBuffer())
  const starts=list=>list.every((n,i)=>bytes[i]===n)
  const mime=starts([137,80,78,71,13,10,26,10])?'image/png':starts([255,216,255])?'image/jpeg':starts([37,80,68,70,45])?'application/pdf':''
  if(!mime||!({'image/png':/\.png$/i,'image/jpeg':/\.jpe?g$/i,'application/pdf':/\.pdf$/i})[mime].test(file.name)){
   throw Error('文件格式无效，请选择 PNG、JPEG 或 PDF。')
  }
  const data=await new Promise((resolve,reject)=>{
   const reader=new FileReader()
   reader.onload=()=>resolve(reader.result)
   reader.onerror=reader.onabort=()=>reject(Error('无法读取文件，请重新选择。'))
   reader.readAsDataURL(file.slice(0,file.size,mime))
  })
  return {name:file.name,data}
 }
 function attachment(box,saved,changed){
  const input=box.querySelector('[type=file]'),button=box.querySelector('[data-clear]'),status=box.querySelector('output')
  const label=box.querySelector('label span')
  let value=saved||null,issue='',revision=0
  function refresh(){
   button.hidden=!value&&!issue
   status.toggleAttribute('data-raw',!!value)
   status.textContent=value?value.name:issue==='正在读取文件…'?issue:''
   if(value){
    status.title=value.name
    status.tabIndex=0
   }else{
    status.removeAttribute('title')
    status.removeAttribute('tabindex')
   }
   label.textContent=value?'替换文件':'请选择文件'
   input.setAttribute('aria-label',label.textContent)
  }
  function reset(){revision++;input.value='';value=null;issue='';refresh()}
  input.onchange=async()=>{
   const file=input.files[0]
   if(!file)return
   const current=++revision
   input.value='';issue='正在读取文件…';value=null
   refresh();changed()
   try{
    const result=await filePayload(file)
    if(current!==revision||!box.isConnected)return
    issue='';value=result
   }catch(e){
    if(current!==revision||!box.isConnected)return
    issue=e.message||'无法读取文件，请重新选择。'
   }
   refresh();changed()
   box.querySelector('.error').textContent=issue
  }
  button.onclick=()=>{reset();changed();input.focus({preventScroll:true})}
  refresh()
  return {reset,read:()=>value,error:()=>issue}
 }
 function mount(box,q,saved,changed=()=>{}){
  const notify=()=>{
   if(!box.isConnected||box.hidden)return
   box.querySelector('.error').textContent=''
   changed()
  }
  if(!box||!kindsList.has(q.kind))return
  if(q.kind==='picture'){
   for(const radio of box.querySelectorAll('input'))radio.checked=radio.value===saved
   return
  }
  const control=q.kind==='slider'?slider(box,saved,notify):q.kind==='rank'?rank(box,q,saved,notify):
   q.kind==='signature'?signature(box,saved,notify):attachment(box,saved,notify)
  controls.set(box,control)
 }
 return {
  kinds,markup,mount,stepsOf,version,localize,sensitive,
  read:box=>controls.get(box)?.read()??null,
  custom:box=>controls.has(box),
  reset:box=>controls.get(box)?.reset(),
  error:box=>controls.get(box)?.error?.()||''
 }
})()

// These prompts never include response text or attachment names.
window.draft111=(()=>{
 const copy={
  browser:["免登录，请保留本浏览器的 Cookie","Keep cookies in this browser. No sign-in needed.","ログイン不要です。Cookie を保持してください。","로그인 없이 이용하려면 쿠키를 유지하세요.","Sin cuenta. Conserve las cookies del navegador.","Sans connexion, conservez les cookies."],
  shared:["共用此浏览器的人也能修改答卷","Anyone using this browser can edit the response.","同じブラウザの利用者も修正できます。","같은 브라우저의 다른 사용자도 수정할 수 있습니다.","Quien use este navegador podrá editar la respuesta.","Toute personne utilisant ce navigateur peut modifier la réponse."],
  cookies:['浏览器凭证已变更，请允许使用 Cookie 并刷新页面。','Browser identification has changed. Enable cookies and refresh the page.','ブラウザーの識別情報が変更されました。Cookie を有効にしてページを更新してください。','브라우저 인증 정보가 변경되었습니다. 쿠키를 허용하고 새로 고침하세요.','Ha cambiado el identificador del navegador. Active las cookies y actualice la página.','L’identifiant du navigateur a changé. Activez les cookies et actualisez la page.'],
  saved:['发现上次填写进度','Resume your response','前回の回答が残っています','저장된 응답이 있습니다','Hay un borrador guardado','Un brouillon est disponible'],
  submitted:['您已提交这份问卷','You have submitted this survey','このアンケートには回答済みです','이미 제출한 설문입니다','Ya ha enviado esta encuesta','Vous avez déjà répondu'],
  once:['您已填写过这份问卷，不能重复提交。','You already responded. Only one submission is allowed.','このアンケートは回答済みです。再送信はできません。','이미 응답하셨습니다. 한 번만 제출할 수 있습니다.','Ya ha respondido. Solo se admite un envío.','Vous avez déjà répondu. Un seul envoi est autorisé.'],
  edit:['修改原答卷','Edit your response','回答を編集','기존 응답 수정','Editar respuesta','Modifier ma réponse'],
  update:['保存修改','Save changes','変更を保存','변경 사항 저장','Guardar cambios','Enregistrer'],
  editHint:["修改将更新原答卷，不重复计数","Changes update the same response.","修正しても回答数は増えません。","기존 응답을 수정하며 중복 집계되지 않습니다.","Los cambios no añaden otra respuesta.","La réponse modifiée ne compte qu’une fois."],
  editLater:['您可以再次打开此链接修改原答卷。','Reopen this link to edit your response.','このリンクから回答を編集できます。','이 링크에서 기존 응답을 수정할 수 있습니다.','Puede volver a este enlace para editar su respuesta.','Rouvrez ce lien pour modifier votre réponse.'],
  onceDone:['此问卷仅可提交一次。','Only one submission is allowed.','送信できるのは1回のみです。','한 번만 제출할 수 있습니다.','Solo se admite un envío.','Un seul envoi est autorisé.'],
  repeat:['再次填写','Submit another response','もう一度回答','다시 응답','Responder de nuevo','Répondre à nouveau'],
  resume:['继续上次填写','Continue where you left off','続きから回答','이어서 작성','Continuar','Reprendre'],
  restart:['重新填写','Start over','最初から回答','처음부터 작성','Empezar de nuevo','Recommencer'],
  private:["重新填写会清除本机草稿","Starting over clears the draft on this device.","やり直すと端末の下書きは消えます。","처음부터 작성하면 이 기기의 초안이 삭제됩니다.","Empezar de nuevo borra el borrador local.","Recommencer efface le brouillon local."],
  sign:['签名和附件需重新提供。','Add signatures and attachments again.','署名と添付ファイルは再度ご提供ください。','서명과 첨부 파일은 다시 제출해 주세요.','Vuelva a firmar y a adjuntar los archivos.','Ajoutez de nouveau les signatures et les pièces jointes.'],
  local:['在本机自动暂存 24 小时，公用设备请关闭','Autosave for 24 hours on this device. Turn off on shared devices.','この端末に24時間自動保存します。共用端末ではオフにしてください。','이 기기에 24시간 자동 저장합니다. 공용 기기에서는 꺼 주세요.','Autoguardado local durante 24 horas. Desactive esta opción en dispositivos compartidos.','Sauvegarde locale pendant 24 h. Désactivez-la sur les appareils partagés.'],
  changed:['原答卷已更新，旧的暂存内容已失效。','Your response changed. The old draft has expired.','元の回答が変更されたため古い下書きは無効になりました。','기존 응답이 변경되어 이전 초안이 만료되었습니다.','Su respuesta ha cambiado. El borrador anterior ha caducado.','La réponse a changé. L’ancien brouillon a expiré.'],
  conflict:['其他页面已更新或清除了暂存。此页已停止保存，请刷新后继续。','Your draft changed in another tab. Autosave has stopped here. Refresh to continue.','別のページで下書きが更新または削除されました。保存を停止しました。再読み込みしてください。','다른 탭에서 초안이 변경되어 자동 저장이 중지되었습니다. 새로 고침하세요.','El borrador cambió en otra pestaña. Se ha detenido el guardado. Actualice para continuar.','Brouillon modifié dans un autre onglet. Enregistrement interrompu. Actualisez pour continuer.'],
  last:['上次保存','Last saved','最終保存','마지막 저장','Último guardado','Dernier enregistrement'],
  sent:['提交时间','Submitted','送信日時','제출 시간','Fecha de envío','Envoi'],
  updated:['最后修改','Last edited','最終更新','마지막 수정','Última edición','Dernière modification'],
  home:['返回首页','Home','ホームへ','홈으로','Inicio','Accueil'],
  refresh:['刷新页面','Refresh','再読み込み','새로 고침','Actualizar','Actualiser']
 }
 function label(id){
  const item=copy[id],lang=document.documentElement.lang
  if(lang==='zh-TW')return window.traditional?.(item[0])||item[0]
  return item[['zh-CN','en-US','ja-JP','ko-KR','es-ES','fr-FR'].indexOf(lang)]||item[0]
 }
 const msg=id=>`<span data-raw data-draft-text="${id}">${esc(label(id))}</span>`
 window.addEventListener('languagechange',()=>{
  for(const el of document.querySelectorAll('[data-draft-text]'))el.textContent=label(el.dataset.draftText)
 })
 function tips(browser,editable,draft,previous,sensitive){
  const rows=[]
  if(browser)rows.push(['Smartphone','browser'])
  if(browser&&editable)rows.push(['ShieldCheck','shared'])
  if(draft)rows.push(['RotateCcw','private'])
  if(previous)rows.push(['FilePenLine','editHint'])
  if(sensitive)rows.push(['CloudUpload','sign'])
  return rows.map(([glyph,id])=>`<li>${icon(glyph,16)}${msg(id)}</li>`).join('')
 }
 function choose({draft,previous,title,sensitive,browser,editable}){
  const time=draft?(draft.savedAt||draft.expires-86400000):(previous.modified||previous.submitted)
  const stamp=time&&(typeof time==='number'?new Date(time).toLocaleString('sv-SE',{timeZone:'Asia/Shanghai',hour12:false}):String(time).replace('T',' ').slice(0,19))
  main.innerHTML=`<section class="panel narrow f111gate" aria-labelledby="draftTitle">
   <div class="f111stamp">${icon(draft?'Clock':'CircleCheck',28)}</div>
   <h1 id="draftTitle" tabindex="-1">${msg(draft?'saved':'submitted')}</h1>
   <p data-raw class="f111gateTitle">${esc(title)}</p>
   ${stamp?`<div class="f111stampTime">${msg(draft?'last':previous.revision>1?'updated':'sent')}<time>${esc(stamp)}</time></div>`:''}
   <ul class="f111gateInfo">${tips(browser,editable,draft,previous,sensitive)}</ul>
   <div class="f111choices">
    ${draft?`<button id="continueDraft" class="primary" data-choice111="resume">${msg('resume')}${icon('ArrowRight',16)}</button>`:''}
    ${previous?`<button id="editPrevious" class="${draft?'soft':'primary'}" data-choice111="edit">${msg('edit')}</button>`:''}
    ${draft?`<button id="restartDraft" data-choice111="restart">${msg('restart')}</button>`:''}
   </div><a class="link" href="/">${msg('home')}</a></section>`
  $('#draftTitle').focus({preventScroll:true})
  return new Promise(resolve=>{
   for(const btn of $$('[data-choice111]'))btn.onclick=()=>{
    for(const option of $$('[data-choice111]'))option.disabled=true
    resolve(btn.dataset.choice111)
   }
  })
 }
 return {msg,choose,label}
})()
