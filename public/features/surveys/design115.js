'use strict';
const design115=(()=>{
 const fonts={sans:'system-ui,sans-serif',serif:'Georgia,"Songti SC",SimSun,serif',mono:'Consolas,monospace'}
 const backs=['plain','paper','dots','mist']
 const choice=q=>['one','multi','dropdown','yesno','picture'].includes(q.kind)
 const styling={
  shape:['soft','round','crisp'],spacing:['normal','airy','compact'],
  align:['left','center'],position:['center','top','bottom']
 }
 const presets=[
  ['ocean','海蓝','#2255d7','sans','mist','soft','normal','left'],
  ['forest','松林','#037c68','sans','dots','round','airy','center'],
  ['iris','鸢尾','#7253cc','serif','mist','soft','airy','center'],
  ['amber','秋橙','#b5511b','serif','paper','crisp','normal','left'],
  ['rose','蔷薇','#b62d60','sans','plain','round','normal','left'],
  ['graphite','石墨','#38526c','mono','dots','crisp','compact','left']
 ].map(([key,name,accent,font,back,shape,spacing,align])=>({key,name,style:{accent,font,back,shape,spacing,align}}))
 function clean(d){
  if(!d)return
  const picked=Object.fromEntries(Object.entries(styling).map(([k,v])=>[k,v.includes(d[k])?d[k]:v[0]]))
  return {...picked,accent:typeof d.accent==='string'&&/^#[0-9a-f]{6}$/i.test(d.accent)?d.accent:'',cover:builderImageSize(d.cover)?d.cover:'',
   font:typeof d.font==='string'&&Object.prototype.hasOwnProperty.call(fonts,d.font)?d.font:'sans',back:backs.includes(d.back)?d.back:'plain'}
 }
 function decorate(el,design,first=true){
  const d=clean(design)
  el.classList.remove('custom115','skin115')
  el.querySelector(':scope > img.cover115')?.remove()
  if(!d)return
  el.classList.add('skin115')
  for(const key of Object.keys(styling))el.dataset[key]=d[key]
  el.dataset.paper=d.back
  el.style.setProperty('--type115',fonts[d.font])
  if(d.accent){
   for(const dark of [false,true]){
    let rgb=d.accent.slice(1).match(/../g).map(x=>parseInt(x,16))
    const brightness=()=>rgb.reduce((v,n,i)=>v+([.2126,.7152,.0722][i])*Math.pow((n/255+.055)/1.055,2.4),0)
    while(dark?brightness()<.48:brightness()>.16)rgb=rgb.map(n=>Math.round(dark?n*.85+38:n*.9))
    el.style.setProperty(dark?'--dark115':'--light115','rgb('+rgb.join(',')+')')
   }
   el.classList.add('custom115')
  }
  if(d.cover&&first){
   const pic=new Image()
   pic.alt='';pic.className='cover115';pic.src=d.cover
   el.querySelector('h1,h2,#docTitle')?.before(pic)
  }
 }
 function theme(model,commit){
  const d=clean(model.design||{})
  const fields={
   Font:['字体',[['sans','系统字体'],['serif','宋体'],['mono','等宽字体']]],
   Back:['背景',[['plain','纯色'],['mist','渐变'],['dots','点阵'],['paper','横纹']]],
   Shape:['控件圆角',[['soft','柔和'],['round','圆润'],['crisp','方正']]],
   Spacing:['题目间距',[['normal','标准'],['airy','宽松'],['compact','紧凑']]],
   Align:['标题对齐',[['left','左对齐'],['center','居中']]],
   Position:['封面焦点',[['center','居中'],['top','顶部'],['bottom','底部']]]
  }
  popup('主题设计',`<div id="skinPanel">
   <section id="skinSample" tabindex="-1"></section>
   <div class="skinControls">
    <div class="spread"><b>预设主题</b><button class="link" id="skinDefault">恢复默认</button></div>
    <div class="skinPresets">${presets.map(p=>`<button data-skin-preset="${p.key}" style="--tone:${p.style.accent}"><i></i><span>${p.name}</span>${icon('Check',14)}</button>`).join('')}</div>
    <div class="skinFields"><label class="skinHue">主题色<span><input type="color" id="skinColor"><output for="skinColor" data-raw></output></span></label>
     ${Object.entries(fields).map(([key,[label,list]])=>`<label>${label}<select id="skin${key}">${optionsHTML(list,d[key.toLowerCase()])}</select></label>`).join('')}
    </div>
    <div class="btns"><input hidden type="file" id="skinImage" accept="image/png,image/jpeg">
     <button id="skinPick">${icon('CloudUpload')}上传封面</button><button id="skinClear">移除封面</button></div>
    <small>封面建议使用横图。主题色会按明暗模式自动调整。</small>
    <button class="link wide" id="skinJump">${icon("Eye",16)}返回预览</button>
    <button class="primary wide" id="skinApply">应用主题</button>
   </div></div>`)
  modal.className='themeDialog118'
  modal.scrollTop=0
  const panel=$('#skinPanel'),sample=$('#skinSample')
  const color=$('#skinColor'),fallback={green:'#049482',purple:'#8053db',orange:'#dc6f21',blue:'#315df7'}[model.theme]||'#315df7'
  const first=model.questions[0]
  const options=first&&choice(first)?(first.options||[]).filter(Boolean).slice(0,2):[]
  const question=first?`<div class="skinExample" data-raw><b><em>1.</em> ${esc(first.title||'…')}</b>
   ${options.map(v=>`<span>${esc(v)}</span>`).join('')}</div>`:''
  const card=document.createElement('div')
  card.className='theme-'+model.theme
  card.innerHTML=`<h2${model.title?' data-raw':''}>${esc(model.title||'问卷标题')}</h2><span data-raw>${esc(model.intro.slice(0,90))}</span>${question}<div><span class="sample115">下一页</span></div>`
  sample.append(card)
  const buttons=[...panel.querySelectorAll('[data-skin-preset]')]
  function draw(){
   decorate(card,d)
   panel.querySelector('output').textContent=(d.accent||fallback).toUpperCase()
   $('#skinClear').disabled=!d.cover
   $('#skinPosition').closest('label').hidden=!d.cover
   buttons.forEach((button,i)=>button.setAttribute('aria-pressed',String(Object.entries(presets[i].style).every(([k,v])=>d[k]===v))))
  }
  function sync(){
   color.value=d.accent||fallback
   for(const key of Object.keys(fields))$('#skin'+key).value=d[key.toLowerCase()]
   draw()
  }
  buttons.forEach((button,i)=>button.onclick=()=>{Object.assign(d,presets[i].style);sync()})
  for(const key of Object.keys(fields))$('#skin'+key).onchange=e=>{d[key.toLowerCase()]=e.target.value;draw()}
  color.oninput=()=>{d.accent=color.value;draw()}
  $('#skinDefault').onclick=()=>{Object.assign(d,clean({cover:d.cover}));sync()}
  $('#skinJump').onclick=()=>{sample.focus({preventScroll:true});modal.scrollTop=0}
  $('#skinPick').onclick=()=>$('#skinImage').click()
  $('#skinClear').onclick=()=>{d.cover='';draw()}
  $('#skinImage').onchange=async e=>{
   const file=e.target.files[0]
   if(!file)return
   const controls=panel.querySelectorAll('button')
   controls.forEach(b=>b.disabled=true)
   try{
    const data=await builderResize(file)
    if(!panel.isConnected)return
    if(builderTotal(model.questions)+builderImageSize(data)>builderTotalMax)throw Error('问卷图片合计不能超过 3 MB')
    d.cover=data;modal.querySelector('.error').textContent=''
   }catch(err){if(panel.isConnected)modal.querySelector('.error').textContent=err.message}
   finally{if(panel.isConnected){controls.forEach(b=>b.disabled=false);e.target.value='';draw()}}
  }
  $('#skinApply').onclick=()=>{model.design=d;modal.close();commit()}
  sync()
 }
 function logic(items,commit){
  popup('逻辑编辑器','<div id="flow115"></div>')
  const root=$('#flow115'),rows=items.map(q=>({...q}))
  const name=q=>'Q'+(rows.indexOf(q)+1)+' · '+(q.title||types[q.kind])
  const opts=list=>list.map(q=>[q.uid,name(q)])
  function draw(){
   root.innerHTML=`<p class="hint">跳题会略过中间题目，目标题仍按显示条件判断。</p>
    <div id="logicCards">${rows.map((q,i)=>{
     const before=rows.slice(0,i).filter(choice),after=rows.slice(i+2)
     const src=before.find(p=>p.uid===q.source)
     const block=(key,label,first,list,val)=>`<label>${label}<select data-key="${key}">${optionsHTML([['',first]],val)}${editorRawOptions(list,val)}${val&&!list.some(([k])=>k===val)?'<option selected disabled value="">条件失效，请重选</option>':''}</select></label>`
     return `<section><strong data-raw>${esc(name(q))}</strong>
      ${before.length||q.source?`<div class="skinLine">${block('source','显示条件','始终显示',opts(before),q.source)}${src?block('value','触发选项','选择触发项',src.options.map(v=>[v,v]),q.value):''}</div>`:''}
      ${choice(q)&&after.length||q.jumpTo?`<div class="skinLine">${block('jumpTo','跳至','顺序作答',choice(q)?opts(after):[],q.jumpTo)}${q.jumpTo?block('jumpValue','触发选项','选择触发项',q.options.map(v=>[v,v]),q.jumpValue):''}</div>`:''}
      </section>`
    }).join('')}</div><button id="saveLogic" class="primary wide">保存设置</button>`
   root.querySelectorAll('section').forEach((card,i)=>card.onchange=e=>{
    const key=e.target.dataset.key
    if(!key)return
    const q=rows[i]
    if(key==='source'||key==='jumpTo'){
     q[key]=Number(e.target.value);q[key==='source'?'value':'jumpValue']=''
     const top=$('#logicCards').scrollTop
     draw();$('#logicCards').scrollTop=top
     root.querySelectorAll('section')[i].querySelector('[data-key="'+key+'"]').focus({preventScroll:true})
    }else q[key]=e.target.value
   })
   $('#saveLogic').onclick=()=>{
    const invalid=rows.findIndex((q,i)=>q.jumpTo&&!validJump(q,i,rows)||q.source&&!rows.slice(0,i).some(x=>x.uid===q.source&&choice(x)&&q.value&&x.options.includes(q.value)))
    if(invalid>=0){
     modal.querySelector('.error').textContent='Q'+(invalid+1)+' · '+translateText('条件失效，请重选')
     root.querySelectorAll('section')[invalid].scrollIntoView({block:'center'});return
    }
    rows.forEach((row,i)=>Object.assign(items[i],row));modal.close();commit()
   }
  }
  draw()
 }
 const validJump=(q,i,items)=>!!(choice(q)&&q.jumpValue&&q.options.includes(q.jumpValue)&&items.slice(i+2).some(x=>x.uid===q.jumpTo))
 function visible(questions,has){
  let next=0
  const active=new Set()
  for(const q of questions){
   if(Number(q.id)<next)continue
   if(q.when&&(!active.has(q.when.id)||!has(q.when.id,q.when.value)))continue
   active.add(q.id)
   if(q.jump&&has(q.id,q.jump.value))next=Number(q.jump.to)
  }
  return active
 }
 return {clean,decorate,theme,logic,visible,validJump}
})()

;(()=>{
 const rows=new Map(`返回预览|Back to preview|プレビューに戻る|미리보기로 돌아가기|Revoir l’aperçu|Volver a la vista previa
预设主题|Theme presets|テーマ一覧|테마 사전 설정|Thèmes prédéfinis|Temas predefinidos
海蓝|Ocean|海|바다|Océan|Océano
松林|Forest|松林|솔숲|Forêt|Bosque
鸢尾|Iris|アイリス|붓꽃|Iris|Iris
秋橙|Amber|琥珀|호박색|Ambre|Ámbar
蔷薇|Rose|ローズ|장미|Rose|Rosa
石墨|Graphite|黒鉛|흑연|Graphite|Grafito
控件圆角|Corners|角の形|모서리|Coins|Esquinas
柔和|Soft|やや丸い|부드럽게|Doux|Suaves
圆润|Round|丸い|둥글게|Arrondis|Redondas
方正|Square|角型|각지게|Carrés|Rectas
题目间距|Question spacing|設問の間隔|문항 간격|Espacement|Espaciado
标准|Standard|標準|표준|Standard|Normal
宽松|Spacious|広め|넓게|Aéré|Amplio
紧凑|Compact|狭め|좁게|Compact|Compacto
标题对齐|Title alignment|タイトルの配置|제목 정렬|Alignement du titre|Alineación del título
左对齐|Left|左寄せ|왼쪽|À gauche|Izquierda
居中|Center|中央|가운데|Centré|Centro
封面焦点|Cover focus|表紙の表示位置|표지 위치|Cadrage|Encuadre
顶部|Top|上|위|Haut|Arriba
底部|Bottom|下|아래|Bas|Abajo`.split('\n').map(row=>{
  const [key,...labels]=row.split('|')
  return [key,labels]
 }))
 words(Object.fromEntries([...rows].map(([k,v])=>[k,v[0]])))
 jaWords(Object.fromEntries([...rows].map(([k,v])=>[k,v[1]])))
 const prior=window.extraText
 window.extraText=s=>rows.get(s)?.[['en-US','ja-JP','ko-KR','fr-FR','es-ES'].indexOf(document.documentElement.lang)]??prior?.(s)
})()
