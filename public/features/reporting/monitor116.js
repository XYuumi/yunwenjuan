'use strict';
const monitor116=(()=>{
 const burst='同一 IP 在同一分钟提交至少 3 份',matrix='矩阵至少五项全部同分'
 const filters=[['signal:multi','多项提示'],['signal:burst',burst],['signal:matrix',matrix]]
 function detect(data,questions,signals){
  const matrices=questions.filter(q=>q.kind==='matrix')
  const groups=new Map()
  data.answers.forEach((a,i)=>{
   const [ip,,time]=data.details[i]||[]
   if(ip&&/^\d{4}-\d\d-\d\d[ T]\d\d:\d\d:\d\d/.test(time)){
    const key=ip+'|'+time.slice(0,16)
    if(!groups.has(key))groups.set(key,[])
    groups.get(key).push(i)
   }
   if(matrices.some(q=>{
    const row=a[q.id]
    return Array.isArray(row)&&row.length>=5&&row.every(v=>v!=null&&v!==''&&v===row[0])
   }))signals[i].push(matrix)
  })
  for(const ids of groups.values())if(ids.length>=3)ids.forEach(i=>signals[i].push(burst))
 }
 function matches(flags,key){
  if(key==='signal:multi')return flags.length>1
  return flags.includes(filters.find(([k])=>k===key)?.[1])
 }
 function quality(target,ids,signals,reviews,open){
  const flagged=ids.filter(i=>signals[i].length),todo=flagged.filter(i=>!reviews[i+1]?.at(-1)?.state)
  const rows=[['auto','有复核提示',flagged.length],['todo','有提示且未处理',todo.length],
   ...filters.map(([k,label])=>[k,label,ids.filter(i=>matches(signals[i],k)).length])]
  target.innerHTML=`<section class="box review116"><h3>答卷复核</h3>
   <p class="hint">提示仅供人工核对，不会改变统计结果。共享网络可能产生相同 IP。</p>
   <div>${rows.map(([k,label,n])=>`<button data-signal="${k}" ${n?'':'disabled'}><span>${label}</span><b>${n}</b><small>${ratio(n,ids.length)}</small><i><em style="width:${100*n/ids.length}%"></em></i></button>`).join('')}</div></section>`
  target.querySelectorAll('[data-signal]').forEach(b=>b.onclick=()=>open(b.dataset.signal))
 }
 function screen(kind){
  popup('数据大屏',`<div id="wall116"><div class="spread"><h3 data-raw></h3><div class="btns">
   <button id="wallAuto" aria-pressed="true">自动刷新</button><button id="wallRefresh">刷新</button></div></div>
   <div id="wallData" aria-busy="true"></div><div class="spread"><small id="wallTime" data-raw></small>
   <div class="btns"><button id="wallPrev">上一题</button><span id="wallPage" data-raw></span><button id="wallNext">下一题</button></div></div></div>`)
  modal.className='wall116'
  const root=$('#wall116'),out=$('#wallData'),auto=$('#wallAuto'),stop=new AbortController()
  const alive=()=>modal.open&&root.isConnected&&!stop.signal.aborted
  let index=0,summary,busy=false,enabled=true
  function paint(){
   if(!summary||!alive())return
   const {days,charts,total,title}=summary,points=days.slice(-14),max=Math.max(1,...points.map(d=>d[1]))
   index=(index+charts.length)%(charts.length||1)
   const c=charts[index],groups=c?.groups||(c?[c]:[])
   root.querySelector('h3').textContent=title
   $('#wallPrev').disabled=$('#wallNext').disabled=charts.length<2
   $('#wallPage').textContent=(c?index+1:0)+' / '+charts.length
   out.innerHTML=`<section><span>全部在线答卷</span><strong data-raw>${total.toLocaleString()}</strong>
    <h4>最近 14 个收集日</h4><div class="trend116">${points.map(([d,n])=>`<div data-raw title="${esc(d)} · ${n}"><b>${n}</b><i style="height:${n/max*70}%"></i><small>${esc(d.slice(5))}</small></div>`).join('')}</div></section>
    <section>${c?`<h4 data-raw>Q${esc(c.id)}　${esc(c.title)}</h4>${c.type==='rank'?'<small>第一顺位</small>':''}
    ${groups.map(g=>`<p><b data-raw>${esc(g.label||'')}</b> <span>作答人数</span> ${g.answered}
     ${g.average!=null?` · <span>平均值</span> ${g.average}`:''}</p>
     ${g.options.map(o=>`<div class="meter116"><span data-raw>${esc(o.label)}</span><b>${o.count}</b>
     <small>${ratio(o.count,g.answered)}</small><i><em style="width:${100*o.count/(g.answered||1)}%"></em></i></div>`).join('')}`).join('')}`:''}</section>`
  }
  async function refresh(){
   if(!alive()||busy||document.hidden)return
   busy=true
   $('#wallRefresh').disabled=true
   try{
    const d=await api('briefs',{kind,action:'screen'},stop.signal)
    if(!alive())return
    summary=d.summary
    paint()
    $('#wallTime').textContent=new Date().toLocaleString(document.documentElement.lang)
   }catch(e){
    if(!alive())return
    summary=null
    root.querySelector('h3').textContent=''
    $('#wallTime').textContent=$('#wallPage').textContent=''
    out.textContent=e.message
    setAuto(false)
   }finally{
    busy=false
    if(alive()){$('#wallRefresh').disabled=false;out.setAttribute('aria-busy','false')}
   }
  }
  function setAuto(value){enabled=value;auto.setAttribute('aria-pressed',String(enabled))}
  auto.onclick=()=>{setAuto(!enabled);if(enabled)refresh()}
  $('#wallRefresh').onclick=refresh
  $('#wallPrev').onclick=()=>{if(summary){index--;paint()}}
  $('#wallNext').onclick=()=>{if(summary){index++;paint()}}
  const timer=setInterval(()=>{if(!alive())return cleanup();if(enabled)refresh()},60000)
  function cleanup(){clearInterval(timer);stop.abort();if(root.isConnected)out.replaceChildren()}
  modal.addEventListener('close',cleanup,{once:true,signal:stop.signal})
  document.addEventListener('visibilitychange',()=>{if(enabled)refresh()},{signal:stop.signal})
  refresh()
 }
 return {detect,filters,matches,quality,screen}
})()
