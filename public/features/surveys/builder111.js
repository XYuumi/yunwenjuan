'use strict'
// The library stores reusable question content, never a rule or a page boundary.
const builderExtras={
 '也支持【排序】【滑块】【签名】【附件】。图片选择请在编辑器中添加。':['Also supports [Ranking], [Slider], [Signature] and [File]. Add images in the editor.','【順位付け】【スライダー】【署名】【添付ファイル】にも対応します。画像は編集画面で追加してください。'],
 '滑块题':['Slider','スライダー','슬라이더','Curseur','Deslizador'],
 '排序题':['Ranking','順位付け','순위','Classement','Ordenar'],
 '图片选择':['Image choice','画像選択','이미지 선택','Choix visuel','Imágenes'],
 '签名题':['Signature','署名','서명','Signature','Firma'],
 '附件题':['File upload','添付ファイル','파일 첨부','Fichier','Archivo'],
 '常用题库':['My question bank','マイ問題集','내 질문 모음','Mes questions','Mis preguntas'],
 '存入题库':['Save to bank','問題集に保存','질문 저장','Enregistrer','Guardar'],
 '已保存到常用题库':['Saved to your question bank','問題集に保存しました'],
 '这道题已在常用题库中':['This question is already in your bank','すでに問題集にあります'],
 '题库已满，请先整理常用题':['Question bank full. Remove some questions first.','問題集がいっぱいです。不要な項目を削除してください'],
 '常用题不存在或已删除':['Question unavailable or deleted','この質問は削除されています'],
 '题库仅自己可见，最多保存 100 题，共 20 MB。显示条件与分页不随题目保存。':['Only you can see this bank. Save up to 100 questions (20 MB total). Rules and page breaks are excluded.','自分専用の問題集です。最大100問、合計20 MBまで保存できます。表示条件と改ページは含まれません。'],
 '搜索常用题':['Search questions','質問を検索','질문 검색','Rechercher une question','Buscar preguntas'],
 '还没有常用题，在题目下方点「存入题库」即可收藏。':['No questions yet. Choose “Save to bank” below a question to add it here.','各質問の「問題集に保存」を押すと、ここに追加されます。'],
 '没有匹配的常用题':['No matching questions','該当する質問はありません'],
 '插入题目':['Insert','挿入','삽입','Insérer','Insertar'],
 '确认删除常用题？':['Remove this saved question?','この質問を問題集から削除しますか？'],
 '已插入问卷的题目不会受影响。':['Questions already in surveys are unaffected.','すでにアンケートに挿入した質問には影響しません。'],
 '从此题分页':['New page','ここで改ページ','새 페이지','Nouvelle page','Nueva página'],
 '前一页':['Previous page','前のページ','이전 페이지','Page précédente','Página anterior'],
 '后一页':['Next page','次のページ','다음 페이지','Page suivante','Página siguiente'],
 '滑动选择 0 至 100 的整数':['Select an integer from 0 to 100','0～100の整数を選択します'],
 '填写者可手写签名':['Respondents sign by hand','手書きで署名できます'],
 '填写者可上传附件':['Respondents can upload a file','ファイルを添付できます'],
 '请填写 2 至 12 个不重复的排序项，每项最多 80 字':['Enter 2–12 unique items, up to 80 characters each','順位項目は2～12件、各80文字以内で重複を避けてください'],
 '请为 2 至 8 张图片填写不同的选项名称':['Give 2–8 images distinct labels','2～8枚の画像に異なる名前を付けてください'],
 '每个选项都需要一张图片':['Add an image for each choice','各選択肢に画像が必要です'],
 '图片总量超过 3 MB，请删除部分图片':['Total images exceed 3 MB. Remove some images.','画像の合計は3 MBまでです。一部の画像を削除してください。'],
 '图片仅支持 10 MB 以内的 JPG 或 PNG':['Choose a JPG or PNG up to 10 MB','10 MB以下のJPGまたはPNGを選択してください'],
 '图片无法读取，请更换图片':['Cannot read the image. Try another file.','画像が読み込めません。別の画像を選択してください。'],
 '上传图片':['Upload image','画像を追加','사진 추가','Ajouter','Subir'],
 '更换图片':['Replace image','画像を変更','사진 교체','Remplacer','Cambiar'],
 '添加图片选项':['Add image choice','画像選択肢を追加','이미지 항목 추가','Ajouter une image','Añadir imagen'],
 '图片选项名称':['Image label','画像の名前','이미지 이름','Nom','Nombre'],
 '单选，上传 2 至 8 张 JPG 或 PNG。每张自动压缩至 160 KB，整份问卷图片合计不超过 3 MB。':['Single choice. Upload 2–8 JPG or PNG images. Each is compressed to 160 KB or less, with a 3 MB total per survey.','単一選択です。JPGまたはPNGを2～8枚追加してください。各画像を160 KB以下に圧縮します。合計はアンケートごとに3 MBまでです。'],
 '每行一个排序项，共 2 至 12 项':['One per line, 2–12 items','1行につき1項目、合計2～12項目'],
 '正在处理图片，请稍候':['Processing image. Please wait.','画像を処理中です。しばらくお待ちください']
}
window.words(Object.fromEntries(Object.entries(builderExtras).map(([key,v])=>[key,v[0]])))
window.jaWords(Object.fromEntries(Object.entries(builderExtras).map(([key,v])=>[key,v[1]])))
window.wordsPattern(/^第 (\d+) 页$/,'Page $1')
window.jaPattern(/^第 (\d+) 页$/,'$1ページ目')
window.wordsPattern(/^(\d+) 页$/,(_,s)=>s+(s==='1'?' page':' pages'))
window.jaPattern(/^(\d+) 页$/,'$1ページ')
window.addEventListener('DOMContentLoaded',()=>{
 const prior=window.extraText
 window.extraText=cn=>builderExtras[cn]?.[{ 'ko-KR':2,'fr-FR':3,'es-ES':4 }[document.documentElement.lang]]||prior?.(cn)
},{once:true})

const builderImageMax=160*1024,builderTotalMax=3*1024*1024
function builderImageSize(data){
 if(typeof data!=='string'||data.length>218480||!/^data:image\/(jpeg|png);base64,[a-z0-9+/]+={0,2}$/i.test(data))return 0
 const len=data.length-data.indexOf(',')-1
 const size=len/4*3-(data.endsWith('==')?2:data.endsWith('=')?1:0)
 return len%4===0&&size<=builderImageMax?size:0
}
function builderTotal(items){
 return items.reduce((n,q)=>q.kind==='picture'?n+q.images.reduce((count,img)=>count+builderImageSize(img),0):n,0)
}
async function builderResize(file){
 if(!['image/jpeg','image/png'].includes(file.type)||file.size>10*1024*1024)throw Error('图片仅支持 10 MB 以内的 JPG 或 PNG')
 const url=URL.createObjectURL(file)
 try{
  const image=new Image()
  image.src=url
  await image.decode()
  const canvas=document.createElement('canvas')
  const ratio=Math.min(1,1200/Math.max(image.naturalWidth,image.naturalHeight))
  for(let r=ratio;r>=ratio/8;r*=.75){
   canvas.width=Math.max(1,Math.round(image.naturalWidth*r))
   canvas.height=Math.max(1,Math.round(image.naturalHeight*r))
   const ctx=canvas.getContext('2d')
   ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height)
   ctx.drawImage(image,0,0,canvas.width,canvas.height)
   const data=canvas.toDataURL('image/jpeg',.84)
   if(builderImageSize(data))return data
  }
 }catch{}finally{URL.revokeObjectURL(url)}
 throw Error('图片无法读取，请更换图片')
}
function builderPicture(q){
 return `<div class="picChoices"><p class="hint">单选，上传 2 至 8 张 JPG 或 PNG。每张自动压缩至 160 KB，整份问卷图片合计不超过 3 MB。</p>${q.options.map((option,i)=>{
  const img=q.images[i]
  return `<div class="picRow">
   <button class="picUpload soft" title="${img?'更换图片':'上传图片'}" aria-label="${img?'更换图片':'上传图片'}">${img?`<img alt="" src="${esc(img)}">`:icon('CloudUpload',24)}</button>
   <input type="file" accept="image/jpeg,image/png" hidden>
   <input type="text" aria-label="图片选项名称" placeholder="图片选项名称" maxlength="80" value="${esc(option)}">
   <button class="plain picRemove" aria-label="删除" title="删除" ${q.options.length<=2?'disabled':''}>${icon('Trash2',16)}</button>
  </div>`
 }).join('')}
 <button class="newPic soft" ${q.options.length>=8?'disabled':''}>${icon('Plus',15)}添加图片选项</button></div>`
}
function builderBindPicture(q,card,items,render,save){
 function update(){render();save()}
 card.querySelector('.newPic').onclick=()=>{
  if(q.options.length>=8)return
  q.options.push('');q.images.push('');update()
  $('#item'+q.uid+' .picRow:last-of-type input[type=text]').focus()
 }
 card.querySelectorAll('.picRow').forEach((row,i)=>{
  const input=row.querySelector('input[type=file]'),button=row.querySelector('.picUpload')
  button.onclick=()=>input.click()
  input.onchange=async()=>{
   if(!input.files[0])return
   button.disabled=true
   try{
    const data=await builderResize(input.files[0])
    if(!row.isConnected)return
    if(builderTotal(items)-builderImageSize(q.images[i])+builderImageSize(data)>builderTotalMax)throw Error('图片总量超过 3 MB，请删除部分图片')
    q.images[i]=data
    button.innerHTML=`<img alt="" src="${esc(data)}">`
    button.title='更换图片';button.setAttribute('aria-label','更换图片')
    save()
   }catch(e){toast(e.message)}
   finally{input.value='';button.disabled=false}
  }
  row.querySelector('input[type=text]').oninput=e=>{q.options[i]=e.target.value.trim();save()}
  row.querySelector('.picRemove').onclick=()=>{
   if(q.options.length<=2)return
   q.options.splice(i,1);q.images.splice(i,1);update()
  }
 })
}

async function builderSaveQuestion(q,button){
 const issue=studioIssues([{...q,source:null,extraRules:[],jumpTo:0,quotas:[]}])[0]
 if(issue)return toast(issue.msg)
 button.disabled=true
 try{
  await api('question-bank',{action:'add',question:q,user:session.user})
  if(button.isConnected)toast('已保存到常用题库')
 }catch(e){toast(e.message)}
 finally{button.disabled=false}
}
async function builderBank(insert,search=''){
 const request=(action,id)=>api('question-bank',{action,id,user:session.user})
 popup('常用题库',`<p class="hint">题库仅自己可见，最多保存 100 题，共 20 MB。显示条件与分页不随题目保存。</p>
  <input id="bankQuery" aria-label="搜索常用题" placeholder="搜索常用题" type="search" maxlength="120" value="${esc(search)}"><div id="bankList" aria-live="polite">…</div>
  <button id="bankInsert119" class="primary wide" data-raw hidden></button>`)
 modal.scrollTop=0
 const list=$('#bankList'),query=$('#bankQuery')
 try{
  const {items}=await request('list')
  if(!list.isConnected||!modal.open)return
  const selected=new Set(),batch=$('#bankInsert119')
  const count=()=>{
   batch.hidden=!selected.size
   batch.textContent=editor119.t('bank')+' · '+selected.size
  }
  async function load(ids){
   if(ids.length>30)return errorText(Error('最多添加 30 道题'))
   const rows=[]
   query.disabled=batch.disabled=true
   list.inert=true
   try{
    for(const id of ids){
     const {question}=await request('load',id)
     if(!list.isConnected||!modal.open)return
     rows.push(question)
    }
    insert(rows)
   }catch(e){if(list.isConnected&&modal.open)errorText(e)}
   finally{query.disabled=batch.disabled=false;list.inert=false}
  }
  batch.onclick=()=>load([...selected])
  const display=()=>{
   const found=items.filter(q=>q.title.toLowerCase().includes(query.value.toLowerCase().trim()))
   list.innerHTML=found.map((q,i)=>`<div class="studioLine">
    <div><label><input type="checkbox" data-pick-bank="${i}" ${selected.has(q.id)?'checked':''}><small>${esc(types[q.kind])}</small><span data-raw>${esc(q.title)}</span></label></div>
    <button class="soft" data-insert="${i}">插入题目</button>
    <button class="plain" data-remove="${i}" aria-label="删除" title="删除">${icon('Trash2',17)}</button>
   </div>`).join('')||`<p class="hint">${items.length?'没有匹配的常用题':'还没有常用题，在题目下方点「存入题库」即可收藏。'}</p>`
   list.querySelectorAll('[data-insert]').forEach(button=>button.onclick=()=>load([found[+button.dataset.insert].id]))
   list.querySelectorAll('[data-pick-bank]').forEach(box=>box.onchange=()=>{
    const id=found[+box.dataset.pickBank].id
    if(box.checked)selected.add(id)
    else selected.delete(id)
    count()
   })
   list.querySelectorAll('[data-remove]').forEach(button=>button.onclick=()=>{
    const q=found[+button.dataset.remove]
    popup('确认删除常用题？',`<h3 data-raw>${esc(q.title)}</h3><p>已插入问卷的题目不会受影响。</p>
     <div class="btns"><button id="bankCancel">取消</button><button id="bankDelete">确认删除</button></div>`)
    const back=()=>builderBank(insert,query.value)
    $('#bankCancel').onclick=back
    $('#bankDelete').onclick=async e=>{
     const b=e.currentTarget
     b.disabled=true
     try{await request('delete',q.id);if(b.isConnected&&modal.open)back()}
     catch(e){errorText(e);b.disabled=false}
    }
   })
  }
  query.oninput=display;display()
 }catch(e){if(list.isConnected){list.textContent='';errorText(e)}}
}
// Capture touch drags on the handle alone so the rest of the card stays scrollable.
function builderTouch(handle,index,move){
 handle.onpointerdown=e=>{
  if(e.pointerType==='mouse'||!e.isPrimary||e.button!==0)return
  e.preventDefault()
  const cards=$$('#editList .editCard')
  let x=e.clientX,y=e.clientY,frame=0,target=null
  handle.setPointerCapture(e.pointerId)
  handle.classList.add('dragActive')
  function highlight(){
   const hit=document.elementFromPoint(x,y)?.closest('.editCard')
   if(hit!==target){
    target?.classList.remove('dropHere','after119')
    target=hit
    if(hit&&hit!==cards[index]){
     hit.classList.add('dropHere')
     hit.classList.toggle('after119',cards.indexOf(hit)>index)
    }
   }
  }
  function scroll(){
   if(!handle.isConnected)return
   const speed=y<90?-12:y>window.innerHeight-70?12:0
   if(speed){window.scrollBy(0,speed);highlight()}
   frame=requestAnimationFrame(scroll)
  }
  handle.onpointermove=ev=>{
   if(ev.pointerId!==e.pointerId)return
   x=ev.clientX;y=ev.clientY;highlight()
   if(!frame)scroll()
  }
  handle.onpointerup=handle.onpointercancel=handle.onlostpointercapture=ev=>{
   if(ev.pointerId!==e.pointerId)return
   cancelAnimationFrame(frame)
   handle.onpointerup=handle.onpointercancel=handle.onpointermove=handle.onlostpointercapture=null
   handle.classList.remove('dragActive')
   target?.classList.remove('dropHere','after119')
   if(ev.type==='pointerup'&&target&&handle.isConnected)move(index,Array.from(cards).indexOf(target))
  }
 }
}
function builderShortcuts(undo,redo){
 const previous=disposeView
 function keys(e){
  if(modal.open||e.defaultPrevented||e.isComposing||e.altKey||!(e.ctrlKey||e.metaKey))return
  if(e.target.closest?.('input:not([type=checkbox]),textarea,[contenteditable=true]'))return
  const key=e.key.toLowerCase()
  if(key!=='z'&&key!=='y')return
  e.preventDefault()
  if(e.shiftKey||key==='y')redo()
  else undo()
 }
 window.addEventListener('keydown',keys)
 disposeView=()=>{window.removeEventListener('keydown',keys);previous()}
}
