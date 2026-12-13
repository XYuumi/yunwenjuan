'use strict';
const analysis119=(()=>{
 function table(d,prefix){
    const {left,right,counts,rowCounts,colCounts,total,size,s}=d
    const change=(i,j)=>s.compare?`<small class="delta119" data-raw>${i===d.ref?t('base'):diff(d,i,j)}</small>`:''
    const legend={row:'行占比以该行人数为分母。',column:'列占比以该列人数为分母。',all:'总体占比以有效配对人数为分母。',count:''}
    const cell=(count,i,j)=>{
     const den=s.basis==='column'?colCounts[j]:s.basis==='row'?rowCounts[i]:total
     const label=left[i].label+' × '+right[j].label+' · '+count
     return `<td><button class="anCell" id="${prefix}Hit${i}-${j}" data-raw data-x="${i}" data-y="${j}" ${!count?'disabled':''}
      aria-label="${esc(label)}" style="--heat:${den?Math.round(42*count/den):0}%"><b>${count}</b>${s.basis==='count'?'':`<small>${ratio(count,den)}</small>`}${change(i,j)}</button></td>`
    }
    const groups=left.map((r,i)=>({r,i})).filter(({i})=>!s.hideEmpty||rowCounts[i])
    const bars=()=>`<div class="brCross">${groups.map(({r,i})=>`<div><strong data-raw>${esc(r.label)} · n = ${rowCounts[i]}</strong>
     ${counts[i].map((n,j)=>{
      const den=s.basis==='column'?colCounts[j]:s.basis==='row'?rowCounts[i]:total
      return `<button type="button" class="brOption" id="${prefix}Hit${i}-${j}" data-x="${i}" data-y="${j}" ${n?'':'disabled'}>
       <span data-raw>${esc(right[j].label)}</span><b>${n}</b><span>${s.basis==='count'?'':ratio(n,den)}${change(i,j)}</span>
       <i><em style="width:${100*n/(den||1)}%"></em></i></button>`
     }).join('')}</div>`).join('')}</div>`
    return `<div class="anN"><span>有效配对</span><b>${total}</b><span>未配对</span><b>${size-total}</b></div>
     <p class="hint"><span>${s.compare?t('help'):legend[s.basis]}</span><span>两题都作答的样本才参与计算。多选题每格按答卷去重，合计比例可能超过 100%。点击有数据的单元格可查看明细。</span></p>
     ${total?s.bars?bars():`<div class="scroll" tabindex="0"><table><thead><tr><th>分组选项</th><th>样本</th>${right.map((c,j)=>`<th scope="col"><span data-raw>${esc(c.label)}</span><small>n = ${colCounts[j]}</small></th>`).join('')}</tr></thead>
     <tbody>${groups.map(({r,i})=>`<tr><th scope="row" data-raw>${esc(r.label)}</th><td>${rowCounts[i]}</td>${counts[i].map((n,j)=>cell(n,i,j)).join('')}</tr>`).join('')}</tbody></table></div>`:empty('暂无回答')}`
 }
 const labels={
  layer:'分层字段|分層欄位|Split by|層別項目|세분화 기준|Ventiler par|Desglosar por',
  all:'不分层|不分層|No split|層別なし|구분 없음|Aucune ventilation|Sin desglose',
  slice:'选择层级|選擇層級|Segment|対象層|세부 그룹|Segment|Segmento',
  compare:'分组对比|分組對比|Compare groups|グループ比較|그룹 비교|Comparer les groupes|Comparar grupos',
  base:'基准组|基準組|Reference group|基準グループ|기준 그룹|Groupe de référence|Grupo de referencia',
  delta:'与基准组的差值|與基準組的差值|Difference from reference|基準との差|기준과의 차이|Écart à la référence|Diferencia con la referencia',
  help:'按组内作答人数计算占比。差值为本组减基准组，pp 表示百分点。多选分组可能重叠。|按組內作答人數計算占比。差值為本組減基準組，pp 表示百分點。多選分組可能重疊。|Shares use valid responses per group. Differences subtract the reference share in percentage points (pp). Multiple-choice groups may overlap.|グループ内の有効回答に占める割合と基準との差（pp）です。複数選択では重複があります。|그룹별 유효 응답 비율과 기준 대비 차이(pp)입니다. 복수 선택 그룹은 겹칠 수 있습니다.|Part des réponses valides par groupe et écart à la référence en points (pp). Les groupes à choix multiples peuvent se chevaucher.|Porcentaje de respuestas válidas por grupo y diferencia con la referencia en puntos (pp). Los grupos de selección múltiple pueden solaparse.',
  add:'加入报表|加入報表|Add to report|レポートに追加|보고서에 추가|Ajouter au rapport|Añadir al informe',
  report:'自定义报表|自訂報表|Custom report|カスタムレポート|맞춤 보고서|Rapport personnalisé|Informe personalizado',
  note:'添加上方分析，按当前筛选重新计算。仅在此浏览器保存报表设置。|新增上方分析，按目前篩選重新計算。僅在此瀏覽器儲存報表設定。|Add analyses above. Results follow current filters. Report settings are saved in this browser only.|上の分析を追加できます。現在の絞り込みで再集計します。設定はこのブラウザにのみ保存されます。|위 분석을 추가하세요. 현재 필터로 다시 계산하며 설정은 이 브라우저에만 저장됩니다.|Ajoutez les analyses ci-dessus. Les filtres actifs s’appliquent. Paramètres enregistrés dans ce navigateur uniquement.|Añade análisis arriba. Se aplican los filtros actuales. Los ajustes se guardan solo en este navegador.',
  up:'上移|上移|Move up|上へ|위로|Monter|Subir',
  remove:'移除|移除|Remove|削除|삭제|Retirer|Quitar',
  csv:'导出 CSV|匯出 CSV|Export CSV|CSV 出力|CSV 내보내기|Exporter CSV|Exportar CSV',
  missing:'分组已变化，请重新添加。|分組已變化，請重新新增。|Groups changed. Add this analysis again.|グループが変更されました。再追加してください。|그룹이 변경되었습니다. 다시 추가하세요.|Groupes modifiés. Ajoutez de nouveau cette analyse.|Los grupos cambiaron. Añade el análisis de nuevo.',
  duplicate:'已在报表中|已在報表中|Already in report|追加済みです|이미 추가됨|Déjà dans le rapport|Ya está en el informe'
 }
 const t=k=>labels[k].split('|')[Math.max(0,['zh-CN','zh-TW','en-US','ja-JP','ko-KR','fr-FR','es-ES'].indexOf(document.documentElement.lang))]
 const tr=s=>document.documentElement.lang==='zh-CN'?s:translateText(s)
 const basis={row:'行占比',column:'列占比',all:'总体占比',count:'仅人数'}
 const matches=(field,g,row)=>g.rules.every(r=>analysis111.test(field,r,row))
 const diff=(d,i,j)=>{
  const a=d.rowCounts[i],b=d.rowCounts[d.ref]
  if(!a||!b)return '—'
  const v=Number(((d.counts[i][j]/a-d.counts[d.ref][j]/b)*100).toFixed(2))
  return (v>0?'+':'')+v+' pp'
 }
 function calculate(dict,rows,s){
  const a=dict.get(s.by),b=dict.get(s.against),layer=dict.get(s.layer)
  if(!a||!b||a===b||s.layer&&!layer)return null
  const slices=layer?analysis111.groups(layer,rows):[]
  const slice=slices.find(g=>g.label===s.slice)
  if(layer&&!slice)return null
  const subset=layer?rows.filter(row=>matches(layer,slice,row)):rows
  const d=analysis111.compute(a,b,subset)
  const ref=d.left.findIndex(g=>g.label===s.base)
  return {...d,s,a,b,layer,slice,ref,size:subset.length}
 }
 function csvCell(v){
  const value=String(v)
  return '"'+(typeof v==='string'&&/^\s*[=+@\-＝＋＠－]/u.test(value)?"'":'')+value.replaceAll('"','""')+'"'
 }
 function lines(d){
  const {a,b,s,left,right,layer,slice,rowCounts,colCounts,total,counts}=d
  const out=[[a.title,b.title,s.compare?t('compare'):tr(basis[s.basis])]]
  if(layer)out.push([layer.title,slice.label])
  if(s.compare)out.push([t('base'),s.base])
  out.push([tr('有效配对'),total,tr('未配对'),d.size-total])
  out.push([tr('分组选项'),tr('样本'),...right.flatMap((g,j)=>[g.label+' (n = '+colCounts[j]+')',...s.basis==='count'?[]:[tr(basis[s.basis])],...s.compare?[t('delta')]:[]])])
  left.forEach((g,i)=>{
   if(s.hideEmpty&&!rowCounts[i])return
   out.push([g.label,rowCounts[i],...counts[i].flatMap((n,j)=>{
    const den=s.basis==='column'?colCounts[j]:s.basis==='row'?rowCounts[i]:total
    return [n,...s.basis==='count'?[]:[ratio(n,den)],...s.compare?[diff(d,i,j)]:[]]
   })])
  })
  return out
 }
 async function download(btn,ctx,title,items){
  const handler=btn.onclick
  btn.disabled=true
  try{
   const state=await api('session?q='+ctx.key),f=state.forms[ctx.key]
   if(!btn.isConnected||btn.onclick!==handler)return
   if(state.user!==session.user||state.admin!==session.admin||!f||!reportExportEnabled(f)||f.privateResults&&!reportManager(f))return refreshView()
   const rows=[[title],[f.title,ctx.group],...items.flatMap(d=>[[],...lines(d)])]
   const csv=rows.map(row=>row.map(csvCell).join(',')).join('\r\n')
   saveBlob(new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8'}),title.replace(/[\\/:*?"<>|]/g,'_')+'.csv')
  }catch(e){errorText(e)}finally{if(btn.onclick===handler)btn.disabled=false}
 }
 function render(target,axes,rows,state,drill,ctx){
  if(axes.length<2){target.innerHTML=empty('至少需要两个可分组的字段。');return}
  const dict=new Map(axes.map(f=>[f.key,f]))
  const key='report.analysis119.'+JSON.stringify([session.user,ctx.key,ctx.group])
  if(!state.current){
   state.current={by:axes[0].key,against:axes[1].key,basis:'row',layer:''}
   state.items=[];state.title=''
   try{
    const saved=JSON.parse(localStorage.getItem(key))
    if(typeof saved?.title==='string'&&Array.isArray(saved.items)){
     state.title=saved.title.slice(0,60)
     state.items=saved.items.filter(s=>s&&typeof s.basis==='string'&&Object.hasOwn(basis,s.basis)).slice(0,12)
    }
   }catch{}
  }
  const save=()=>{
   try{localStorage.setItem(key,JSON.stringify({title:state.title,items:state.items}))}
   catch{toast('无法保存到当前浏览器')}
  }
  const s=state.current
  const fields=list=>list.map(f=>[f.key,f.title])
  const csv=id=>ctx.canExport?`<button id="${id}">${icon('Download',16)}${t('csv')}</button>`:''
  target.innerHTML=`<section class="box anCross">
   <div class="anAxes">
    <label>按此题分组<select id="by">${reportOptions(fields(axes),s.by)}</select></label>
    <button id="swapAxes" title="交换行列" aria-label="交换行列">${icon('RefreshCw',17)}</button>
    <label>比较这道题<select id="against"></select></label>
    <label>计算方式<select id="crossBasis">${optionsHTML(Object.entries(basis),s.basis)}</select></label>
   </div>
   <div class="layer119">
    <label ${axes.length<3?'hidden':''}>${t('layer')}<select id="split119"></select></label>
    <label hidden>${t('slice')}<select id="slice119"></select></label>
    <label hidden>${t('base')}<select id="base119"></select></label>
   </div>
   <div class="btns tools119"><button id="compare119">${t('compare')}</button><button id="crossChart"></button><label class="brCheck"><input type="checkbox" id="crossNonzero">隐藏空分组</label></div>
   <div id="crossTable" tabindex="-1"></div>
   <div class="btns tools119"><button class="soft" id="add119">${icon('Plus',16)}${t('add')}</button>${csv('csv119')}</div>
  </section>
  <section class="box anCross report119">
   <div class="spread"><h3>${t('report')} <span id="count119" aria-live="polite"></span></h3>${csv('reportCsv119')}</div>
   <input id="title119" maxlength="60" aria-label="${t('report')}" placeholder="${t('report')}" value="${esc(state.title)}">
   <p class="hint">${t('note')}</p><div id="items119"></div>
  </section>`
  function mount(host,d,prefix){
   host.innerHTML=table(d,prefix)
   host.querySelectorAll('button[data-x]:not(:disabled)').forEach(btn=>btn.onclick=()=>{
    drill([...(d.slice?.rules||[]),...d.left[+btn.dataset.x].rules,...d.right[+btn.dataset.y].rules],btn,'cross')
   })
  }
  function report(){
   $('#count119').textContent=state.items.length+' / 12'
   const items=state.items.map(config=>calculate(dict,rows,config))
   const nodes=$('#items119')
   nodes.replaceChildren()
   items.forEach((d,i)=>{
    const card=document.createElement('article')
    nodes.append(card)
    const valid=d&&(!d.s.compare||d.ref>=0)
    const summary=valid?[d.a.title+' × '+d.b.title,d.layer&&d.layer.title+' · '+d.slice.label,d.s.compare&&t('base')+' · '+d.s.base].filter(Boolean).join(' / '):t('missing')
    card.innerHTML=`<div class="spread"><strong data-raw>${i+1}. ${esc(summary)}</strong><div class="btns">
     ${i?`<button class="move119">${t('up')}</button>`:''}<button class="remove119">${t('remove')}</button></div></div><div class="result119"></div>`
    if(valid)mount(card.lastElementChild,d,'card119-'+i)
    if(i)card.querySelector('.move119').onclick=()=>{
     state.items.splice(i-1,0,state.items.splice(i,1)[0]);save();report()
     nodes.children[i-1].scrollIntoView({block:'nearest'})
    }
    card.querySelector('.remove119').onclick=()=>{state.items.splice(i,1);save();report()}
   })
   if(ctx.canExport){
    const btn=$('#reportCsv119')
    btn.disabled=!items.some(d=>d?.total)||items.some(d=>!d||d.s.compare&&d.ref<0)
    btn.onclick=()=>download(btn,ctx,state.title.trim()||t('report'),items)
   }
  }
  function draw(){
   $('#by').value=s.by
   $('#against').innerHTML=reportOptions(fields(axes.filter(f=>f.key!==s.by)),s.against)
   const others=axes.filter(f=>f.key!==s.by&&f.key!==s.against)
   if(!others.some(f=>f.key===s.layer))s.layer=''
   $('#split119').innerHTML=reportOptions([['',t('all')],...fields(others)],s.layer)
   const layer=dict.get(s.layer)
   const slices=layer?analysis111.groups(layer,rows):[]
   if(!slices.some(g=>g.label===s.slice))s.slice=slices[0]?.label
   $('#slice119').parentElement.hidden=!layer
   $('#slice119').innerHTML=reportOptions(slices.map(g=>[g.label,g.label]),s.slice)
   const config={...s,basis:s.compare?'row':s.basis}
   const d=calculate(dict,rows,config)
   $('#crossBasis').disabled=!!s.compare
   $('#crossBasis').value=config.basis
   $('#compare119').setAttribute('aria-pressed',String(!!s.compare))
   $('#base119').parentElement.hidden=!s.compare
   $('#crossChart').textContent=s.bars?'显示表格':'分组条形图'
   $('#crossNonzero').checked=!!s.hideEmpty
   $('#add119').disabled=!d?.total||state.items.length>=12
   if(ctx.canExport){
    const btn=$('#csv119')
    btn.disabled=!d?.total
    btn.onclick=()=>download(btn,ctx,tr('交叉分析'),[d])
   }
   if(!d){$('#crossTable').innerHTML=empty('暂无回答');$('#base119').replaceChildren();return}
   if(d.ref<0||!d.rowCounts[d.ref]){
    d.ref=d.rowCounts.findIndex(Boolean)
    s.base=config.base=d.left[d.ref]?.label
   }
   $('#base119').innerHTML=reportOptions(d.left.flatMap((g,i)=>d.rowCounts[i]?[[g.label,g.label]]:[]),s.base)
   mount($('#crossTable'),d,'cross')
   $('#add119').onclick=()=>{
    const item={by:s.by,against:s.against,layer:s.layer,slice:s.slice,basis:config.basis,compare:!!s.compare,base:s.compare?s.base:undefined,bars:!!s.bars,hideEmpty:!!s.hideEmpty}
    if(state.items.some(x=>JSON.stringify(x)===JSON.stringify(item)))return toast(t('duplicate'))
    state.items.push(item);save();report()
    $('#items119').lastElementChild.scrollIntoView({block:'nearest'})
    draw()
   }
  }
  $('#title119').oninput=e=>{state.title=e.target.value;save()}
  $('#crossChart').onclick=()=>{s.bars=!s.bars;draw()}
  $('#compare119').onclick=()=>{s.compare=!s.compare;draw()}
  $('#crossNonzero').onchange=e=>{s.hideEmpty=e.target.checked;draw()}
  $('#by').onchange=e=>{if(e.target.value===s.against)s.against=s.by;s.by=e.target.value;draw()}
  for(const [id,prop] of [['against','against'],['crossBasis','basis'],['split119','layer'],['slice119','slice'],['base119','base']]){
   $('#'+id).onchange=e=>{s[prop]=e.target.value;draw()}
  }
  $('#swapAxes').onclick=()=>{[s.by,s.against]=[s.against,s.by];draw()}
  draw();report()
 }
 return {render}
})()
