'use strict'
// The same predicates power the saved filters, chart hits and cross-tab cells.
// Rows are kept in their original order so a hit always has the same export serial.
const analysis111=(()=>{
 // Metadata from the latest edit is separate from the initial submission.
 const revisionLabels={
  '已修改':['Edited','編集済み','수정됨','Modifiée','Modificada'],
  '最近一次修改':['Latest edit','最終編集','최근 수정','Dernière modification','Última modificación'],
  '修改开始时间':['Edit started','編集開始','수정 시작','Début de la modification','Inicio de la edición'],
  '修改完成时间':['Edit submitted','編集完了','수정 완료','Modification enregistrée','Edición guardada'],
  '修改来源 IP':['Edit IP address','編集元 IP','수정 IP 주소','Adresse IP de modification','IP de edición'],
  '修改用时':['Edit duration','編集所要時間','수정 소요 시간','Durée de modification','Duración de la edición'],
  '首次提交信息':['Original submission','初回送信情報','최초 제출 정보','Envoi initial','Envío inicial']
 }
 // The supplemental language packs are deferred scripts after this file.
 document.addEventListener('DOMContentLoaded',()=>{
  const extra=window.extraText
  window.extraText=s=>Object.prototype.hasOwnProperty.call(revisionLabels,s)?
   revisionLabels[s][['en-US','ja-JP','ko-KR','fr-FR','es-ES'].indexOf(document.documentElement.lang)]:extra?.(s)
 },{once:true})
 const copy={
  ...revisionLabels,
  '添加条件':['Add condition','条件を追加'],'符合全部条件':['Match all conditions','すべてに一致'],'符合任一条件':['Match any condition','いずれかに一致'],
  '选择题目':['Choose a question','質問を選択'],'移除条件':['Remove condition','条件を削除'],'请输入筛选值':['Filter value','絞り込み値'],
  '等于':['Equals','等しい'],'不等于':['Does not equal','等しくない'],'包含文本':['Contains text','文字を含む'],'已作答':['Answered','回答済み'],'未作答':['Unanswered','未回答'],
  '图表筛选':['Chart selection','グラフの絞り込み'],'返回原图':['Back to chart','元のグラフへ'],'返回交叉分析':['Back to cross-tab','クロス集計に戻る'],
  '请先返回上一级图表或清除筛选。':['Go back to the previous chart or clear filters first.','前のグラフに戻るか、絞り込みを解除してください。'],
  '选中人数或图表区域，可查看对应答卷。':['Select a count or chart segment to see matching responses.','人数やグラフを選ぶと該当する回答を確認できます。'],
  '行占比':['Row %','行の割合'],'列占比':['Column %','列の割合'],'总体占比':['Overall %','全体の割合'],'仅人数':['Counts','人数のみ'],
  '交换行列':['Swap axes','行と列を交換'],'计算方式':['Show','表示方法'],'有效配对':['Valid pairs','両方に回答'],'未配对':['Excluded','除外'],
  '两题都作答的样本才参与计算。多选题每格按答卷去重，合计比例可能超过 100%。点击有数据的单元格可查看明细。':['Only responses to both questions count. Each response counts once per cell. Multiple selections can exceed 100%. Select a cell to view its responses.','両方に回答した人のみ集計します。各セルで同じ回答は1件として数えます。複数選択では合計が100%を超えることがあります。セルを押すと詳細を確認できます。'],
  '行占比以该行人数为分母。':['Percentages use the number of respondents in each row.','各行の人数を分母にします。'],
  '列占比以该列人数为分母。':['Percentages use the number of respondents in each column.','各列の人数を分母にします。'],
  '总体占比以有效配对人数为分母。':['Percentages use all valid pairs.','両方に回答した人数を分母にします。'],
  '至少需要两个可分组的字段。':['Choose a survey with two groupable fields.','集計できる項目が2つ以上必要です。'],
  '首选分布':['First choices','第1希望の分布'],'平均名次':['Mean rank','平均順位'],'首选人数':['First choices','第1希望の人数'],'按第一名统计':['First choice only','第1希望のみ'],
  '下载附件':['Download attachment','添付をダウンロード'],'下载签名':['Download signature','署名をダウンロード'],'附件与签名仅在有权限的答卷详情中提供。':['Attachments and signatures are available in authorized response details.','添付と署名は権限のある回答詳細から確認できます。'],
  '条件已失效，请移除后重试':['Remove invalid filters and try again.','無効な条件を削除してください。'],
  '图表命中人数':['Matching responses','該当件数'],'筛选其他题目':['Filter questions','質問で絞り込む'],'匹配方式':['Match mode','一致方法']
 }
 window.words(Object.fromEntries(Object.entries(copy).map(([k,v])=>[k,v[0]])))
 window.jaWords(Object.fromEntries(Object.entries(copy).map(([k,v])=>[k,v[1]])))
 const opNames={eq:'等于',ne:'不等于',text:'包含文本',gte:'≥',lte:'≤',gt:'>',lt:'<',has:'已作答',empty:'未作答'}
 const arityZero=op=>['has','empty'].includes(op)
 function dimensions(questions){
  const fields=[]
  for(const q of questions){
   const id=String(q.id)
   function add(key,suffix,values,get,numeric=false){
    fields.push({key,title:'Q'+id+' '+q.title+(suffix?' · '+suffix:''),values,get,numeric,
      operators:[...(values.length?['eq','ne']:numeric?['eq','ne','gte','lte','gt','lt']:['file','signature'].includes(q.kind)?[]:['text','eq','ne']),'has','empty']})
   }
   const at=i=>a=>a[id]?.[i]
   if(q.kind==='matrix')q.factors.forEach((name,i)=>add(id+'.'+i,name,[1,2,3,4,5],at(i)))
   else if(q.kind==='pair')['旺季','淡季'].forEach((name,i)=>add(id+'.'+i,name,[],at(i),true))
   else if(q.kind==='cash'){
    add(id+'.0','现金流为负',q.options,at(0))
    add(id+'.1','整月停业',['是','否'],at(1))
   }else if(q.kind==='rank'){
    q.options.forEach((_,i)=>add(i?id+'.'+i:id,'#'+(i+1),q.options,at(i)))
   }else add(id,'',[...new Set(choices(q))],a=>a[id],['number','slider'].includes(q.kind))
  }
  return fields
 }
 function test(field,rule,row){
  if(!field)return false
  const actual=field.get(row),v=rule.value
  if(rule.op==='empty')return !populated(actual)
  if(!populated(actual))return false
  switch(rule.op){
   case 'has':return true
   case 'eq':return field.numeric?Number(actual)===Number(v):includesValue(actual,v)
   case 'ne':return !test(field,{op:'eq',value:v},row)
   case 'text':return String(actual).toLowerCase().includes(v.toLowerCase())
   case 'gte':return +actual>=+v
   case 'lte':return +actual<=+v
   case 'gt':return +actual>+v
   case 'lt':return +actual<+v
   default:return false
  }
 }
 function groups(field,rows){
  const one=value=>({label:String(value),rules:[{field:field.key,op:'eq',value:String(value)}]})
  if(!field.numeric)return field.values.map(one)
  const distinct=[...new Set(rows.map(field.get).filter(populated).map(Number).filter(Number.isFinite))].sort((a,b)=>a-b)
  if(distinct.length<=10)return distinct.map(one)
  // Use adjacent, non-overlapping ranges of distinct observed values.
  const width=Math.ceil(distinct.length/8),result=[]
  for(let i=0;i<distinct.length;i+=width){
   const end=distinct[Math.min(distinct.length-1,i+width-1)]
   result.push({label:distinct[i]+' – '+end,rules:[{field:field.key,op:'gte',value:String(distinct[i])},{field:field.key,op:'lte',value:String(end)}]})
  }
  return result
 }
 function compute(a,b,rows){
  const valid=rows.filter(r=>populated(a.get(r))&&populated(b.get(r)))
  const left=groups(a,valid),right=groups(b,valid)
  const counts=left.map(()=>right.map(()=>0))
  const rowCounts=left.map(()=>0),colCounts=right.map(()=>0)
  for(const row of valid){
   const hits=(field,list)=>list.flatMap(({rules},i)=>rules.every(r=>test(field,r,row))?[i]:[])
   const x=hits(a,left),y=hits(b,right)
   for(const i of x){
    rowCounts[i]++
    for(const j of y)counts[i][j]++
   }
   for(const j of y)colCounts[j]++
  }
  return {left,right,counts,rowCounts,colCounts,total:valid.length}
 }
 function create(questions,onChange,onHit){
  const fields=dimensions(questions),dict=new Map(fields.map(f=>[f.key,f]))
  const axes=fields.filter(f=>f.values.length||f.numeric)
  const titleOptions=list=>list.map(f=>[f.key,f.title])
  const box=document.createElement('div')
  box.className='anFilters'
  box.innerHTML=`<div class="anRows"></div><div class="anRowActions"><button type="button" id="addCondition">${icon('Plus',16)}添加条件</button>
   <select aria-label="匹配方式" hidden><option value="all">符合全部条件</option><option value="any">符合任一条件</option></select></div>
   <div id="chartFilter" hidden></div>`
  $('#criteria .insActions').before(box)
  const list=box.querySelector('.anRows'),add=box.querySelector('#addCondition'),join=box.querySelector('.anRowActions select')
  let conditions=[],picked=[],origin='stats',anchor='',axesState={}
  const path=[]
  function render(){
   add.disabled=conditions.length>=10
   join.hidden=conditions.length<2
   list.innerHTML=conditions.map((r,i)=>{
    const f=dict.get(r.field)
    if(!f)return `<div class="anRow"><span>条件已失效，请移除后重试</span><button data-remove="${i}">${icon('X')}</button></div>`
    const input=arityZero(r.op)?'':f.values.length?
     `<select data-rule="value" aria-label="选项">${reportOptions([['','请选择'],...f.values.map(v=>[v,v])],r.value)}</select>`:
     `<input type="${f.numeric?'number':'text'}" step="any" maxlength="300" data-rule="value" value="${esc(r.value)}" placeholder="请输入筛选值" aria-label="请输入筛选值">`
    return `<div class="anRow" data-index="${i}">
     <select data-rule="field" aria-label="筛选题目">${reportOptions(titleOptions(fields),r.field)}</select>
     <select data-rule="op" aria-label="匹配方式">${optionsHTML(f.operators.map(key=>[key,opNames[key]]),r.op)}</select>${input}
     <button type="button" data-remove="${i}" aria-label="移除条件" title="移除条件">${icon('X',16)}</button></div>`
   }).join('')
  }
  function ruleFor(field){return {field:field.key,op:field.operators[0],value:''}}
  add.onclick=()=>{
   const f=fields.find(x=>!conditions.some(c=>c.field===x.key))||fields[0]
   conditions.push(ruleFor(f));render();list.lastElementChild.querySelector('select').focus();onChange()
  }
  box.addEventListener('click',e=>{
   const btn=e.target.closest('[data-remove]')
   if(btn){conditions.splice(+btn.dataset.remove,1);render();add.focus();onChange()}
  })
  function update(e){
   const input=e.target
   if(input===join){onChange();return}
   if(!input.dataset.rule)return
   const i=Number(input.closest('[data-index]').dataset.index),rule=conditions[i]
   if(input.dataset.rule==='field')conditions[i]=ruleFor(dict.get(input.value))
   else rule[input.dataset.rule]=input.value
   if(input.dataset.rule!=='value'){
    if(arityZero(conditions[i].op))conditions[i].value=''
    render()
    list.children[i].querySelector('[data-rule="'+input.dataset.rule+'"]').focus()
   }
   onChange()
  }
  box.onchange=e=>{e.stopPropagation();update(e)}
  box.oninput=e=>{if(e.target.tagName==='INPUT')update(e)}
  const active=()=>conditions.filter(r=>arityZero(r.op)||r.value!=='')
  const matches=(rule,row)=>test(dict.get(rule.field),rule,row)
  function settings(){
   const rules=active().map(r=>({...r}))
   return {...(rules.length?{rules,logic:join.value}:{}),...(picked.length?{selection:picked.map(r=>({...r}))}:{})}
  }
  function restore(saved){
   conditions=(saved.rules||[]).map(r=>({...r}));join.value=saved.logic==='any'?'any':'all'
   picked=(saved.selection||[]).map(r=>({...r}));origin='stats';anchor='';path.length=0
   render()
  }
  function accepts(row){
   const rules=active()
   return picked.every(r=>matches(r,row))&&(!rules.length||rules[join.value==='any'?'some':'every'](r=>matches(r,row)))
  }
  const describe=r=>`<span data-raw>${esc(dict.get(r.field)?.title||r.field)}</span> <span>${esc(opNames[r.op])}</span> <span data-raw>${esc(r.value)}</span>`
  function description(){
   return [active().map(describe).join(join.value==='any'?' ∨ ':' ∧ '),picked.map(describe).join(' ∧ ')].filter(Boolean).map(t=>'('+t+')').join(' ∧ ')
  }
  function summary(n){
   const status=$('#chartFilter')
   status.hidden=!picked.length
   if(!picked.length){status.replaceChildren();return}
   status.innerHTML=`<div><b>图表筛选</b><strong>${n} 人</strong>${picked.map(describe).map(t=>'<div>'+t+'</div>').join('')}</div>
    <button id="returnPlot">${icon('ArrowLeft',16)}${origin==='cross'?'返回交叉分析':'返回原图'}</button>`
   status.querySelector('button').onclick=()=>{
    const destination=origin,target=anchor
    ;({picked,origin,anchor}=path.pop()||{picked:[],origin:'stats',anchor:''})
    onChange(destination)
    const back=document.getElementById(target)||$('#reportBody')
    const group=back.closest('details')
    if(group)group.open=true
    back.scrollIntoView({block:'center'})
    back.focus({preventScroll:true})
   }
  }
  function drill(rules,node,from){
   // Keep earlier hits when the user opens another chart on the filtered sample.
   if(picked.length+rules.length>40)return toast('请先返回上一级图表或清除筛选。')
   onHit(()=>{
    if(!node.isConnected)return false
    path.push({picked,origin,anchor})
    picked=[...picked,...rules];origin=from;anchor=node.id||node.closest('.qStat')?.id||'crossTable'
    return true
   })
  }
  function cross(rows){
   const target=$('#reportBody')
   if(axes.length<2){target.innerHTML=empty('至少需要两个可分组的字段。');return}
   const s=axesState
   s.by??=axes[0].key
   s.against??=axes.find(x=>x.key!==s.by).key
   s.basis??='row'
   target.innerHTML=`<section class="box anCross"><h3>交叉分析</h3><div class="anAxes">
    <label>按此题分组<select id="by">${reportOptions(titleOptions(axes),s.by)}</select></label>
    <button id="swapAxes" title="交换行列" aria-label="交换行列">${icon('RefreshCw',17)}</button>
    <label>比较这道题<select id="against"></select></label>
    <label>计算方式<select id="crossBasis">${optionsHTML([['row','行占比'],['column','列占比'],['all','总体占比'],['count','仅人数']],s.basis)}</select></label>
    </div><div class="btns"><button id="crossChart" type="button"></button><label class="brCheck"><input type="checkbox" id="crossNonzero">隐藏空分组</label></div><div id="crossTable" tabindex="-1"></div></section>`
   function draw(){
    const a=dict.get(s.by),b=dict.get(s.against)
    $('#by').value=s.by
    $('#against').innerHTML=reportOptions(titleOptions(axes.filter(f=>f.key!==s.by)),s.against)
    const {left,right,counts,rowCounts,colCounts,total}=compute(a,b,rows)
    const legend={row:'行占比以该行人数为分母。',column:'列占比以该列人数为分母。',all:'总体占比以有效配对人数为分母。',count:''}
    const cell=(count,i,j)=>{
     const den=s.basis==='column'?colCounts[j]:s.basis==='row'?rowCounts[i]:total
     const label=left[i].label+' × '+right[j].label+' · '+count
     return `<td><button class="anCell" id="crossHit${i}-${j}" data-raw data-x="${i}" data-y="${j}" ${!count?'disabled':''}
      aria-label="${esc(label)}" style="--heat:${den?Math.round(42*count/den):0}%"><b>${count}</b>${s.basis==='count'?'':`<small>${ratio(count,den)}</small>`}</button></td>`
    }
    const host=$('#crossTable')
    $('#crossChart').textContent=s.bars?'显示表格':'分组条形图'
    $('#crossNonzero').checked=!!s.hideEmpty
    const groups=left.map((r,i)=>({r,i})).filter(({i})=>!s.hideEmpty||rowCounts[i])
    const bars=()=>`<div class="brCross">${groups.map(({r,i})=>`<div><strong data-raw>${esc(r.label)} · n = ${rowCounts[i]}</strong>
     ${counts[i].map((n,j)=>{
      const den=s.basis==='column'?colCounts[j]:s.basis==='row'?rowCounts[i]:total
      return `<button type="button" class="brOption" id="crossHit${i}-${j}" data-x="${i}" data-y="${j}" ${n?'':'disabled'}>
       <span data-raw>${esc(right[j].label)}</span><b>${n}</b><span>${s.basis==='count'?'':ratio(n,den)}</span>
       <i><em style="width:${100*n/(den||1)}%"></em></i></button>`
     }).join('')}</div>`).join('')}</div>`
    host.innerHTML=`<div class="anN"><span>有效配对</span><b>${total}</b><span>未配对</span><b>${rows.length-total}</b></div>
     <p class="hint"><span>${legend[s.basis]}</span><span>两题都作答的样本才参与计算。多选题每格按答卷去重，合计比例可能超过 100%。点击有数据的单元格可查看明细。</span></p>
     ${total?s.bars?bars():`<div class="scroll" tabindex="0"><table><thead><tr><th>分组选项</th><th>样本</th>${right.map((c,j)=>`<th scope="col"><span data-raw>${esc(c.label)}</span><small>n = ${colCounts[j]}</small></th>`).join('')}</tr></thead>
     <tbody>${groups.map(({r,i})=>`<tr><th scope="row" data-raw>${esc(r.label)}</th><td>${rowCounts[i]}</td>${counts[i].map((n,j)=>cell(n,i,j)).join('')}</tr>`).join('')}</tbody></table></div>`:empty('暂无回答')}`
    host.querySelectorAll('button[data-x]:not(:disabled)').forEach(btn=>btn.onclick=()=>{
     drill([...left[+btn.dataset.x].rules,...right[+btn.dataset.y].rules],btn,'cross')
    })
   }
   $('#crossChart').onclick=()=>{s.bars=!s.bars;draw()}
   $('#crossNonzero').onchange=e=>{s.hideEmpty=e.target.checked;draw()}
   $('#by').onchange=e=>{if(e.target.value===s.against)s.against=s.by;s.by=e.target.value;draw()}
   $('#against').onchange=e=>{s.against=e.target.value;draw()}
   $('#crossBasis').onchange=e=>{s.basis=e.target.value;draw()}
   $('#swapAxes').onclick=()=>{[s.by,s.against]=[s.against,s.by];draw()}
   draw()
  }
  function charts(){
   function action(node,rules,label,id){
    node.id=id
    node.classList.add('anHit')
    node.tabIndex=0
    node.setAttribute('role','button')
    node.setAttribute('aria-label',label)
    node.onclick=()=>drill(rules,node,'stats')
    node.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();node.click()}}
   }
   const eq=(field,v)=>[{field,op:'eq',value:String(v)}]
   for(const q of questions){
    const root=$('#stat'+q.id)
    if(!root)continue
    root.querySelectorAll('.factor').forEach((factor,i)=>{
     const key=q.id+'.'+i
     const marks=factor.querySelectorAll('.scores span')
     marks.forEach((span,j)=>{
      const part=factor.querySelectorAll('.stack i')[j]
      if(!parseFloat(part?.style.width))return
      const go=eq(key,j+1)
      action(span,go,span.textContent,'score'+key+'-'+j)
      part.classList.add('anHit')
      part.onclick=()=>span.click()
     })
    })
    root.querySelectorAll('.breakdown').forEach((chart,index)=>{
     const key=['pair','matrix','cash'].includes(q.kind)?q.id+'.'+index:String(q.id)
     if(!dict.has(key))return
     const slices=[]
     chart.querySelectorAll('.barrow:not(.legendHead)').forEach((row,j)=>{
      const name=row.querySelector('span').textContent.trim(),n=parseInt(row.querySelector('b').textContent,10)
      if(!n)return
      let rules=eq(key,name)
      if(q.kind==='number'&&index>0&&selected==='operator'){
       const cuts=q.id==='3'?[10,21,41]:[3,6]
       rules=[]
       if(j)rules.push({field:key,op:'gte',value:String(cuts[j-1])})
       if(j<cuts.length)rules.push({field:key,op:'lt',value:String(cuts[j])})
      }
      action(row,rules,name+' · '+n,'plot'+key+'-'+index+'-'+j)
      slices.push({row,n})
     })
     const ring=chart.querySelector('.ring')
     if(ring&&slices.length){
      const total=slices.reduce((n,x)=>n+x.n,0)
      function slice(e){
       const r=ring.getBoundingClientRect()
       const x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2
       if(Math.hypot(x,y)>r.width/2||ring.firstElementChild.contains(e.target))return
       let hit=((Math.atan2(x,-y)/(Math.PI*2)+1)%1)*total
       return slices.find(s=>(hit-=s.n)<0)
      }
      ring.classList.add('anRing')
      ring.onclick=e=>slice(e)?.row.click()
      let last
      function mark(row){
       last?.classList.remove('linked')
       last=row
       last?.classList.add('linked')
       ring.title=row?.getAttribute('aria-label')||''
      }
      ring.onpointermove=e=>mark(slice(e)?.row)
      ring.onpointerleave=()=>mark()
     }
    })
   }
  }
  return {restore,settings,accepts,summary,description,cross,charts}
 }
 function ranking(q,values,mode){
  const rows=q.options.map(option=>{
   const ranks=values.map(v=>v.indexOf(option)+1).filter(n=>n>0)
   return {option,first:ranks.filter(n=>n===1).length,mean:average(ranks)}
  }).sort((a,b)=>Number(a.mean)-Number(b.mean))
  return `<h4>首选分布</h4>${breakdown(q.options,values.map(v=>v[0]),mode)}
   <div class="scroll anRanks"><table><thead><tr><th>选项</th><th>平均名次</th><th>首选人数</th></tr></thead>
   <tbody>${rows.map(r=>`<tr><td data-raw>${esc(r.option)}</td><td>${r.mean}</td><td>${r.first}</td></tr>`).join('')}</tbody></table></div>`
 }
 function attachment(key,q,value,row,owner){
  const label=typeof value==='string'&&!/^data:/i.test(value)?value:q.kind==='signature'?'已签名':String(value?.name||'附件')
  if(!owner)return `<span data-raw>${esc(label)}</span>`
  return `<div class="anFile"><span data-raw>${esc(label)}</span><a class="link" download href="${apiRoot}attachment/${encodeURIComponent(key)}/${row}/${encodeURIComponent(q.id)}">${icon('Download',16)}${q.kind==='file'?'下载附件':'下载签名'}</a></div>`
 }
 function revisions(data,owner){
  const edits=owner&&!data.meta&&Array.isArray(data.mutations)?data.mutations:[]
  function get(i){
   const entry=edits[i]
   return Number.isSafeInteger(entry?.revision)&&entry.revision>=2?entry:null
  }
  function badge(i){
   const entry=get(i)
   return entry?`<em class="anRevisionBadge"><span>已修改</span><b data-raw>v${entry.revision}</b></em>`:''
  }
  function panel(i){
   const entry=get(i)
   if(!entry)return ''
   const fields=[['修改完成时间',entry.modified],['修改来源 IP',entry.ip],['修改开始时间',entry.started],
    ['修改用时',entry.duration==null?'':entry.duration+' 秒']]
   return `<section class="anRevision"><div class="anRevisionHead"><h4>最近一次修改</h4>${badge(i)}</div>
    <dl>${fields.map(([label,value],idx)=>`<div><dt>${label}</dt><dd${idx<3&&value?' data-raw':''}>${esc(value||'未记录')}</dd></div>`).join('')}</dl>
    </section><h4 class="anOriginal">首次提交信息</h4>`
  }
  return {badge,panel}
 }
 return {create,dimensions,compute,test,ranking,attachment,revisions}
})()
