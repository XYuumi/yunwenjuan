'use strict'
// The gallery uses the same question definitions as the editor. A thumbnail is
// an illustration of a possible selection, never a saved response.
;(()=>{
 const looks=[
  'rating','one','multi','matrix','matrix','dropdown','yesno','number','email','multi',
  'date','rating','one','long','dropdown','rating','nps','dropdown','number','multi',
  'matrix','date','rating','one','yesno','multi','number','dropdown','email','date',
  'dropdown','number','text','yesno','multi','one','date','matrix','text','matrix'
 ]
 const theme=[
  'amber','mint','blue','violet','rose','cyan','iris','copper','blue','sky',
  'mint','violet','rose','blue','copper','violet','sky','mint','iris','blue',
  'cyan','violet','copper','mint','amber','cyan','blue','violet','iris','cyan',
  'copper','blue','mint','rose','cyan','violet','blue','rose','iris','amber'
 ]
 const labels={
  count:['题','questions','問','題','문항','questions','preguntas'],
  kinds:['题型','Question types','質問形式','題型','질문 유형','Types de questions','Tipos de preguntas'],
  yes:['是','Yes','はい','是','예','Oui','Sí'],
  no:['否','No','いいえ','否','아니요','Non','No'],
  low:['很不满意','Very dissatisfied','とても不満','很不滿意','매우 불만족','Très insatisfait','Muy insatisfecho'],
  high:['非常满意','Very satisfied','とても満足','非常滿意','매우 만족','Très satisfait','Muy satisfecho'],
  unlikely:['完全不推荐','Very unlikely','全く勧めない','完全不推薦','전혀 추천하지 않음','Très improbable','Nada probable'],
  likely:['非常推荐','Very likely','ぜひ勧めたい','非常推薦','매우 추천함','Très probable','Muy probable'],
  disagree:['非常不同意','Strongly disagree','全くそう思わない','非常不同意','전혀 동의하지 않음','Pas du tout d’accord','Muy en desacuerdo'],
  agree:['非常同意','Strongly agree','とてもそう思う','非常同意','매우 동의함','Tout à fait d’accord','Muy de acuerdo'],
  answered:['已试填','Tried','回答済み','已試填','응답 완료','Répondu','Respondidas']
 }
 const lang=()=>Math.max(0,['zh-CN','en-US','ja-JP','zh-TW','ko-KR','fr-FR','es-ES'].indexOf(document.documentElement.lang))
 const ui=key=>labels[key][lang()]
 const trans=s=>lang()?translateText(s):s
 const kindName=kind=>trans(types[kind])
 const count=n=>n+' '+ui('count')
 const displayQuestion=q=>q.kind==='yesno'?{...q,options:[ui('yes'),ui('no')]}:q
 const questions=i=>window.templateQuestions(i).map(displayQuestion)
 // Vary the highlighted control by use case, independently of sorting or search.
 const featured=(list,i)=>list.find(q=>q.kind===looks[i])||list.find(q=>['rating','nps','matrix','date','dropdown','multi','one'].includes(q.kind))||list[0]
 function miniature(q,i){
  const opts=q.options||[]
  if(q.kind==='rating')return `<span class="gc-stars">${Array.from({length:5},()=>icon('Star',23)).join('')}</span>`
  if(q.kind==='nps')return `<span class="gc-range">${Array.from({length:11},(_,n)=>`<i>${n}</i>`).join('')}</span>`
  if(q.kind==='matrix'){
   return `<span class="gc-matrix">${q.factors.slice(0,2).map((name,j)=>`<span><em>${esc(name)}</em>${Array.from({length:5},(_,v)=>`<i class="${v===4-j?'marked':''}"></i>`).join('')}</span>`).join('')}</span>`
  }
  if(q.kind==='date')return `<span class="gc-input">${icon('CalendarDays',18)}<span>YYYY / MM / DD</span>${icon('ChevronDown',14)}</span>`
  if(q.kind==='dropdown')return `<span class="gc-input"><em>${esc(opts[0])}</em>${icon('ChevronDown',15)}</span>`
  if(q.kind==='number')return `<span class="gc-number">${icon('Minus',15)}<span>${esc(q.minimum)} – ${esc(q.maximum)}</span>${icon('Plus',15)}</span>`
  if(q.kind==='email')return `<span class="gc-input">${icon('Mail',17)}<em>name@example.com</em></span>`
  if(opts.length){
   const size=q.kind==='multi'&&opts.slice(0,3).join('').length<=6?3:2
   return `<span class="gc-picks">${opts.slice(0,size).map((o,j)=>`<span class="${j===i%Math.min(size,opts.length)?'marked':''}"><i>${q.kind==='multi'?icon('Check',11):''}</i><em>${esc(o)}</em></span>`).join('')}</span>`
  }
  return `<span class="gc-input">${icon('TextCursorInput',17)}<em>${esc(trans('请输入回答'))}</em></span>`
 }
 function card(i,saved,qList){
  const row=window.portalTemplate(i)
  const [name,type]=row
  const q=featured(qList,i),j=qList.indexOf(q)
  const kinds=[...new Set(qList.map(x=>kindName(x.kind)))]
  const badge=icon(row[7],18)
  const previewLabel=trans('预览'+templates[i][0]),saveLabel=trans('收藏'+templates[i][0])
  return `<article class="gc-card" data-tone="${theme[i]||'blue'}" data-template="${i}">
   <button type="button" data-raw class="gc-cover" data-preview="${i}" aria-label="${esc(previewLabel)}">
    <span class="gc-scene">${badge}<em>${esc(type)}</em></span>
    <span class="gc-sample" data-kind="${q.kind}" aria-hidden="true">
     <span class="gc-question"><i>Q${j+1}</i><span>${esc(q.title)}</span></span>${miniature(q,i)}
    </span>
   </button>
   <button type="button" class="gc-save" data-raw data-star="${i}" aria-pressed="${saved}" aria-label="${esc(saveLabel)}" title="${esc(trans('收藏到此浏览器'))}">${icon('Star',17)}</button>
   <div class="gc-body"><h3 data-raw>${esc(name)}</h3>
    <div class="gc-meta" data-raw title="${esc(ui('kinds')+' · '+kinds.join(' / '))}">${icon('FileText',14)}<span>${count(qList.length)}</span><i></i><span>${esc(kindName(q.kind))}</span></div>
    <div class="gc-action"><button type="button" data-preview="${i}">${icon('Eye',15)}预览问卷</button><a href="/create?t=${i}">使用模板 ${icon('ArrowUpRight',15)}</a></div>
   </div></article>`
 }
 window.galleryCards=(ids,needle,saved)=>{
  const cards=[]
  for(const i of ids){
   const qs=questions(i)
   if(needle){
    const terms=[...templates[i],...window.portalTemplate(i,true),...window.portalTemplate(i),...qs.flatMap(q=>[q.title,kindName(q.kind),...(q.options||q.factors||[])])]
    if(!terms.join(' ').toLowerCase().includes(needle))continue
   }
   cards.push(card(i,saved.includes(i),qs))
  }
  return cards
 }
 window.addEventListener('languagechange',()=>document.querySelector('#shelf')?.redraw?.())
 window.showTemplatePreview=(i)=>{
  const row=window.portalTemplate(i),list=questions(i)
  const typesText=[...new Set(list.map(q=>kindName(q.kind)))].join(' · ')
  popup('预览模板',`<div class="gc-intro" data-tone="${theme[i]||'blue'}">
   <div data-raw>${icon(row[7],18)} ${esc(row[1])} · ${count(list.length)}</div><h2 data-raw>${esc(row[0])}</h2>
   <small data-raw>${esc(typesText)}</small></div><p class="gc-caption">可试填，不会提交或保存回答。</p>
   <div class="gc-trial">${list.map((q,j)=>questionMarkup({...q,id:String(j+1)})).join('')}</div>
   <div class="spread detailNav"><button id="backPreview" data-index="${i}">返回</button><small class="gc-progress" role="status" data-raw></small><a class="primary" href="/create?t=${i}">使用此模板 ${icon('ArrowRight',16)}</a></div>`)
  modal.className='detailDialog preview gc-preview'
  const boxes=[...modal.querySelectorAll('.gc-trial .question')]
  boxes.forEach((box,k)=>{
   const q=list[k]
   const h=box.querySelector('h3');h.id='gc-question-'+k
   box.setAttribute('role','group');box.setAttribute('aria-labelledby',h.id)
   if(q.kind==='rating'||q.kind==='nps'){
    const scales=box.querySelectorAll('.scale+.spread small')
    scales[0].textContent=ui(q.kind==='rating'?'low':'unlikely')
    scales[1].textContent=ui(q.kind==='rating'?'high':'likely')
   }
   if(q.kind==='matrix'){
    box.querySelector('.hint').textContent='1 = '+ui('disagree')+'　·　5 = '+ui('agree')
    box.querySelectorAll('.matrix').forEach((group,r)=>{
     group.setAttribute('role','group');group.setAttribute('aria-label',q.factors[r])
    })
   }
   box.querySelectorAll('textarea,select,input:not([type=checkbox],[type=radio])').forEach(node=>node.setAttribute('aria-labelledby',h.id))
  })
  function update(){
   const tried=boxes.filter((box,k)=>{
    if(list[k].kind==='matrix')return [...box.querySelectorAll('.matrix')].every(row=>row.querySelector(':checked'))
    return !!box.querySelector('input:checked')||!!box.querySelector('select,textarea,input:not([type=checkbox],[type=radio])')?.value.trim()
   })
   modal.querySelector('.gc-progress').textContent=ui('answered')+' '+tried.length+' / '+boxes.length
   for(const group of modal.querySelectorAll('.rating')){
    const value=Number(group.querySelector(':checked')?.value||0)
    group.querySelectorAll('label').forEach((el,j)=>el.classList.toggle('rated',j<value))
   }
  }
  const trial=modal.querySelector('.gc-trial')
  trial.oninput=update
  trial.onchange=update
  update()
  modal.scrollTop=0
  $('#backPreview').onclick=()=>modal.close()
 }
})()
