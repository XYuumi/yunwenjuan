'use strict';
const layout118=(()=>{
 const colors={blue:'#3266ed',jade:'#088578',iris:'#7850c8',amber:'#b15b14'}
 const types=[['bars','条形图'],['ring','环形图'],['table','数据表']]
 const defaults={color:'blue',chart:'bars',grid:'auto',trend:true,breaks:false,overrides:{}}
 function read(kind){
  let d
  try{d=JSON.parse(localStorage.getItem('report.layout118.'+kind))}catch{}
  const valid=t=>types.some(([k])=>k===t)
  const overrides=Object.fromEntries(Object.entries(d?.overrides||{}).filter(([k,t])=>/^\d+$/.test(k)&&valid(t)))
  return {...defaults,color:Object.keys(colors).includes(d?.color)?d.color:'blue',chart:valid(d?.chart)?d.chart:'bars',grid:d?.grid==='single'?'single':'auto',trend:d?.trend!==false,breaks:d?.breaks===true,overrides}
 }
 const paletteOf=p=>[colors[p.color],...palette.filter(c=>c!==colors[p.color])]
 function ring(group,type){
  return type==='ring'&&group.answered>0&&group.options.length>0&&group.options.reduce((n,o)=>n+o.count,0)===group.answered
 }
 function decorate(panel,s,prefs){
  const grid=panel.querySelector('.brGrid'),trend=panel.querySelector('.brTrack')
  if(!grid)return
  const hues=paletteOf(prefs)
  grid.style.setProperty('--tone118',colors[prefs.color])
  grid.classList.toggle('single118',prefs.grid==='single')
  if(trend){
   trend.parentElement.style.setProperty('--tone118',colors[prefs.color])
   trend.hidden=trend.nextElementSibling.hidden=!prefs.trend
  }
  grid.querySelectorAll('.brCard').forEach((card,i)=>{
   const c=s.charts[i],type=prefs.overrides[c.id]||prefs.chart
   card.querySelectorAll('.ring118,.marker118').forEach(el=>el.remove())
   card.classList.toggle('table118',type==='table')
   const groups=c.groups||[c]
   card.querySelectorAll('.brGroup').forEach((node,k)=>{
    const g=groups[k]
    if(c.type==='multi'||!ring(g,type))return
    let count=0
    const stops=g.options.map((o,j)=>{
     const start=count;count+=o.count
     return hues[j%hues.length]+' '+start*100/g.answered+'% '+count*100/g.answered+'%'
    })
    let line=node.nextElementSibling
    for(let j=0;j<g.options.length&&line;j++,line=line.nextElementSibling)
     line.firstElementChild.insertAdjacentHTML('afterbegin',`<em class="marker118" style="background:${hues[j%hues.length]}"></em>`)
    node.insertAdjacentHTML('afterend',`<div class="ring118" aria-hidden="true" style="background:conic-gradient(${stops.join(',')})"><strong>${g.answered}</strong></div>`)
   })
  })
 }
 function edit(panel,s,kind,prefs){
  const tmp={...prefs,overrides:{...prefs.overrides}}
  popup('图表与排版',`<form id="layout118">
   <div class="spread"><b>报告配色</b><div class="btns">${Object.entries(colors).map(([id,color],i)=>`<button type="button" data-tone="${id}" style="--chip:${color}" aria-label="${['海蓝','青绿','鸢紫','琥珀'][i]}"></button>`).join('')}</div></div>
   <div class="layoutPair"><label>默认图表<select id="brDefault">${optionsHTML(types,tmp.chart)}</select></label>
   <label>看板排版<select id="brGridMode">${optionsHTML([['auto','自动分栏'],['single','单列']],tmp.grid)}</select></label></div>
   <label class="brCheck"><input type="checkbox" id="brShowTrend" ${tmp.trend?'checked':''}>显示回收趋势</label>
   <label class="brCheck"><input type="checkbox" id="brBreak" ${tmp.breaks?'checked':''}>PDF 每题另起一页</label>
   <b>逐题图表</b>
   <div class="layoutList">${s.charts.map(c=>`<label><span data-raw>Q${esc(c.id)}　${esc(c.title)}</span><select data-graph="${esc(c.id)}">${optionsHTML([['','跟随默认'],...types.filter(([id])=>id!=='ring'||c.type!=='multi')],tmp.overrides[c.id]||'')}</select></label>`).join('')}</div>
   <p class="hint">多选题保留条形图或数据表。设置仅保存在当前浏览器。</p>
   <div class="btns"><button type="button" id="brRestore">恢复默认</button><button class="primary" type="submit">应用设置</button></div></form>`)
  const form=$('#layout118')
  const mark=()=>form.querySelectorAll('[data-tone]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tone===tmp.color)))
  mark()
  for(const b of form.querySelectorAll('[data-tone]'))b.onclick=()=>{tmp.color=b.dataset.tone;mark()}
  function apply(d){
   Object.assign(prefs,d)
   try{localStorage.setItem('report.layout118.'+kind,JSON.stringify(prefs))}catch{toast('无法保存到当前浏览器')}
   if(panel.isConnected)decorate(panel,s,prefs)
   modal.close()
  }
  $('#brRestore').onclick=()=>apply({...defaults,overrides:{}})
  form.onsubmit=e=>{
   e.preventDefault()
   for(const el of form.querySelectorAll('[data-graph]')){
    if(el.value)tmp.overrides[el.dataset.graph]=el.value
    else delete tmp.overrides[el.dataset.graph]
   }
   apply({...tmp,chart:$('#brDefault').value,grid:$('#brGridMode').value,trend:$('#brShowTrend').checked,breaks:$('#brBreak').checked})
  }
 }
 return {read,decorate,edit,paletteOf,ring}
})()
