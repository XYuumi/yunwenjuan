'use strict';
const compare117=(()=>{
 const raw=value=>`<span data-raw>${esc(value)}</span>`
 const tr=s=>document.documentElement.lang==='zh-CN'?s:translateText(s)
 function calendar(days){
  const periods=new Map()
  for(const [day] of days){
   if(!/^\d{4}-\d{2}-\d{2}$/.test(day))continue
   const date=new Date(day+'T00:00:00Z')
   if(!Number.isFinite(+date))continue
   const monday=new Date(+date-((date.getUTCDay()+6)%7)*86400000)
   const month=new Date(day.slice(0,7)+'-01T00:00:00Z')
   const next=new Date(month);next.setUTCMonth(next.getUTCMonth()+1)
   for(const [mode,start,finish] of [['day',date,date],['week',monday,new Date(+monday+6*86400000)],['month',month,new Date(+next-86400000)]]){
    const iso=start.toISOString().slice(0,10)
    periods.set(mode+iso,{mode,start:iso,end:finish.toISOString().slice(0,10)})
   }
  }
  // Prefer two distinct months, then weeks, then days with responses.
  return ['month','week','day'].flatMap(mode=>{
   const list=[...periods.values()].filter(e=>e.mode===mode).reverse()
   return list.length>=2?list:[]
  }).map((entry,i)=>({...entry,id:i+1}))
 }
 function defaultPair(editions,current){
  const b=editions.find(e=>e.id===current)||editions[0]
  const others=editions.filter(e=>e.id!==b.id)
  const a=others.find(e=>e.mode===b.mode&&e.end<b.start)||others.find(e=>e.mode===b.mode)||others[0]
  return [a.id,b.id]
 }
 // A reused question number alone is insufficient after a revision. Compare
 // only exact matches, including the sequence of matrix rows and options.
 function signature(c){
  return JSON.stringify([c.id,c.type,c.title,c.unit,
   (c.groups||[c]).map(g=>[g.label,g.options.map(o=>o.label)])])
 }
 function delta(a,b,unit=''){
  if(a==null||b==null)return '<b>—</b>'
  const n=Number((b-a).toFixed(2))
  return `<b class="${n>0?'cmpRise':n<0?'cmpFall':''}" data-raw>${n>0?'+':''}${n}${unit}</b>`
 }
 const head=()=>`<div class="cmpLine cmpHead"><span></span><b>A</b><b>B</b><b>B − A</b></div>`
 const metric=(label,a,b,unit='')=>`<div class="cmpLine"><div><span>${label}</span> ${raw(unit)}</div>
  <b>${a??'—'}</b><b>${b??'—'}</b>${delta(a,b)}</div>`
 function option(x,y,a,b){
  const shareA=a?100*x.count/a:null,shareB=b?100*y.count/b:null
  const bar=(name,share)=>`<i aria-hidden="true" class="${name}"><em style="width:${share??0}%"></em></i>`
  return `<div class="cmpLine cmpOption">
   <div>${raw(x.label)}${bar('cmpA',shareA)}${bar('cmpB',shareB)}</div>
   <div>${ratio(x.count,a)}<small>${x.count}</small></div>
   <div>${ratio(y.count,b)}<small>${y.count}</small></div>
   ${delta(shareA,shareB,' pp')}</div>`
 }
 function question(a,b){
  const right=b.groups||[b]
  return `<article class="box brCard" data-br-match="${esc(a.id)}">
   <h3><small data-raw>Q${esc(a.id)}</small>${raw(a.title)}</h3>
   ${a.type==='rank'?'<small>第一顺位</small>':''}
   ${(a.groups||[a]).map((x,i)=>{
    const y=right[i]
    return `${x.label?`<h4>${raw(x.label)}</h4>`:''}${head()}
     ${metric('作答人数',x.answered,y.answered)}
     ${x.average!=null||y.average!=null?metric('平均值',x.average,y.average,a.unit):''}
     ${x.options.map((o,j)=>option(o,y.options[j],x.answered,y.answered)).join('')}`
   }).join('')}</article>`
 }
 function render(root,d,other,selection,change,live=false){
  const [a,b]=[d.summary,other.summary],editions=other.editions.filter(e=>d.editions.some(x=>x.id===e.id))
  const [left,right]=selection.map(id=>editions.find(e=>e.id===id))
  if(!left||!right||left.id===right.id)throw Error(tr('报告不存在'))
  const byKey=new Map(b.charts.map(c=>[signature(c),c]))
  const matches=a.charts.filter(c=>byKey.has(signature(c)))
  const picker=(name,id)=>`<label><strong>${name}</strong>
   <select id="brPeriod${name}" aria-label="${esc(tr('报告范围'))} ${name}">${optionsHTML(editions.map(e=>
    [e.id,e.mode==='day'?e.start:(live?'':tr(e.mode==='week'?'周报':'月报')+' · ')+e.start+' – '+e.end]),id)}</select></label>`
  const focus=root.contains(document.activeElement)?document.activeElement.id:''
  root.innerHTML=`<section id="brComparison">
   <div class="brHead"><h2>${live?'收集期对比':'跨期对比'}</h2><button id="brBack">返回看板</button></div>
   <div class="box">
    <div class="cmpPick">${picker('A',left.id)}<button id="brSwap" title="${esc(tr('交换两期'))}" aria-label="${esc(tr('交换两期'))}">⇄</button>${picker('B',right.id)}</div>
    <p class="hint">${live?'按提交日期汇总全部在线答卷，仅列出有答卷的月份、周和日期。':'往期报告包含当期全部在线答卷，不受当前筛选影响。'}</p>
    ${left.mode===right.mode?'':'<p class="cmpNotice">所选报告周期不同，日期可能重叠，请谨慎比较总量。</p>'}
    ${head()}${metric('答卷总数',a.total,b.total)}${metric('活跃天数',a.days.length,b.days.length)}
    ${metric('单日峰值',Math.max(0,...a.days.map(v=>v[1])),Math.max(0,...b.days.map(v=>v[1])))}
   </div>
   ${matches.length?'<p class="hint">选项显示占比和人数，差值按 B 减 A 计算。pp 表示百分点，横线表示数据不足。</p>':''}
   ${matches.length!==a.charts.length||matches.length!==b.charts.length?'<p class="cmpNotice">仅对比两期题号、标题、题型、单位与选项一致的题目。</p>':''}
   <div class="brGrid">${matches.map(c=>question(c,byKey.get(signature(c)))).join('')}</div>
  </section>`
  const swap=()=>change([right.id,left.id])
  root.querySelector('#brSwap').onclick=swap
  root.querySelector('#brBack').onclick=()=>change(undefined)
  for(const [i,name] of ['A','B'].entries()){
   root.querySelector('#brPeriod'+name).onchange=e=>{
    const id=Number(e.target.value)
    if(id===selection[1-i])return swap()
    const next=[...selection];next[i]=id;change(next)
   }
  }
  if(['brPeriodA','brPeriodB','brSwap','brCompare','brInstant'].includes(focus)){
   root.querySelector('#'+(['brCompare','brInstant'].includes(focus)?'brPeriodA':focus)).focus({preventScroll:true})
  }
 }
 return {render,defaultPair,calendar}
})()

;(()=>{
 const terms=new Map(`收集期对比|Compare collection dates|回答期間の比較|수집 기간 비교|Comparer les dates|Comparar fechas
按提交日期汇总全部在线答卷，仅列出有答卷的月份、周和日期。|All online responses by submission date. Only months, weeks and days with responses are listed.|全オンライン回答を送信日ごとに集計。回答がある月、週、日のみ表示します。|전체 온라인 응답 중 응답이 있는 월, 주, 일만 표시합니다.|Toutes les réponses par date d’envoi. Seuls les mois, semaines et jours avec réponses sont proposés.|Todas las respuestas por fecha de envío. Solo se muestran meses, semanas y días con respuestas.
跨期对比|Compare periods|期間比較|기간 비교|Comparer les périodes|Comparar períodos
返回看板|Back to dashboard|ダッシュボードに戻る|대시보드로 돌아가기|Retour au tableau de bord|Volver al panel
交换两期|Swap periods|期間を入れ替える|기간 바꾸기|Inverser les périodes|Intercambiar períodos
所选报告周期不同，日期可能重叠，请谨慎比较总量。|These reports cover different intervals and may overlap. Compare totals with care.|集計期間が異なり、日付が重複する可能性があります。合計の比較にご注意ください。|집계 기간이 달라 날짜가 겹칠 수 있습니다. 합계를 주의하여 비교하세요.|Les périodes diffèrent et peuvent se chevaucher. Comparez les totaux avec prudence.|Los períodos difieren y pueden solaparse. Compara los totales con cautela.
选项显示占比和人数，差值按 B 减 A 计算。pp 表示百分点，横线表示数据不足。|Each option shows the share and count. Change is B minus A in percentage points (pp). A dash means insufficient data.|選択肢ごとに割合と人数を表示。差はBからAを引いた値です。ppはパーセントポイント、横線はデータ不足を示します。|선택지별 비율과 인원입니다. 차이는 B에서 A를 뺀 값입니다. pp는 퍼센트포인트이며 대시는 데이터 부족을 의미합니다.|Chaque option indique la part et l’effectif. L’écart B moins A est en points de pourcentage (pp). Un tiret indique des données insuffisantes.|Cada opción muestra el porcentaje y el recuento. B menos A se expresa en puntos porcentuales (pp). Un guion indica que faltan datos.
仅对比两期题号、标题、题型、单位与选项一致的题目。|Only questions with matching numbers, titles, types, units and options are compared.|設問番号、タイトル、形式、単位、選択肢が両期間で同じ設問のみを比較します。|문항 번호, 제목, 유형, 단위와 선택지가 같은 문항만 비교합니다.|Seules les questions identiques en numéro, titre, type, unité et options sont comparées.|Solo se comparan preguntas con el mismo número, título, tipo, unidad y opciones.`.split('\n').map(line=>{
  const [key,...row]=line.split('|')
  return [key,row]
 }))
 words(Object.fromEntries([...terms].map(([k,v])=>[k,v[0]])))
 jaWords(Object.fromEntries([...terms].map(([k,v])=>[k,v[1]])))
 const prior=window.extraText
 window.extraText=s=>terms.get(s)?.[['en-US','ja-JP','ko-KR','fr-FR','es-ES'].indexOf(document.documentElement.lang)]??prior?.(s)
})()
