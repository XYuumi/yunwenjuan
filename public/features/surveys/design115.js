'use strict';
const design115=(()=>{
 const fonts={sans:'system-ui,sans-serif',serif:'Georgia,"Songti SC",SimSun,serif',mono:'Consolas,monospace'}
 const backs=['plain','paper','dots','mist']
 const choice=q=>['one','multi','dropdown','yesno','picture'].includes(q.kind)
 function clean(d){
  if(!d)return
  return {accent:/^#[0-9a-f]{6}$/i.test(d.accent)?d.accent:'',cover:builderImageSize(d.cover)?d.cover:'',
   font:Object.hasOwn(fonts,d.font)?d.font:'sans',back:backs.includes(d.back)?d.back:'plain'}
 }
 function decorate(el,design,first=true){
  const d=clean(design)
  if(!d)return
  el.classList.add('skin115')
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
   el.querySelector('h1,h2')?.before(pic)
  }
 }
 function theme(model,commit){
  const d=clean(model.design)||{font:'sans',back:'plain',accent:'',cover:''}
  popup('主题设计',`<div id="skinPanel"><section id="skinSample"></section>
   <div class="skinLine"><label>字体<select id="skinFont">${optionsHTML([['sans','系统字体'],['serif','宋体'],['mono','等宽字体']],d.font)}</select></label>
    <label>背景<select id="skinBack">${optionsHTML([['plain','纯色'],['mist','渐变'],['dots','点阵'],['paper','横纹']],d.back)}</select></label></div>
   <div class="skinLine"><label class="skinHue">主题色<input type="color" id="skinColor" value="${d.accent||'#315df7'}"></label>
    <button id="skinDefault">恢复默认</button></div>
   <div class="btns"><input hidden type="file" id="skinImage" accept="image/png,image/jpeg">
    <button id="skinPick">${icon('CloudUpload')}上传封面</button><button id="skinClear">移除封面</button></div>
   <small>封面建议使用横图。主题色会按明暗模式自动调整。</small>
   <button class="primary wide" id="skinApply">应用主题</button></div>`)
  const panel=$('#skinPanel')
  function draw(){
   const card=document.createElement('div')
   card.className='theme-'+model.theme
   card.innerHTML=`<h2 data-raw>${esc(model.title||translateText('问卷标题'))}</h2><span data-raw>${esc(model.intro.slice(0,90))}</span><div><span class="sample115">下一页</span></div>`
   $('#skinSample').replaceChildren(card)
   decorate(card,d)
   $('#skinClear').disabled=!d.cover
  }
  $('#skinFont').onchange=e=>{d.font=e.target.value;draw()}
  $('#skinBack').onchange=e=>{d.back=e.target.value;draw()}
  $('#skinColor').oninput=e=>{d.accent=e.target.value;draw()}
  $('#skinDefault').onclick=()=>{d.accent='';d.back='plain';d.font='sans';$('#skinColor').value='#315df7';$('#skinFont').value='sans';$('#skinBack').value='plain';draw()}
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
  draw()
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
