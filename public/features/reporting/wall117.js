'use strict';
const wall117=(()=>{
 const groups=[
  ['layout','大屏布局',[['both','趋势与题目'],['single','聚焦题目']]],
  ['palette','大屏配色',[['ocean','海蓝'],['jade','青绿'],['iris','鸢紫']]],
  ['days','收集日',[['7','7'],['14','14']]],
  ['cycle','自动轮播',[['0','关闭'],['10','10 s'],['30','30 s'],['60','60 s']]],
  ['interval','刷新间隔',[['30','30 s'],['60','60 s'],['120','120 s']]]
 ]
 function normalize(values){
  return Object.fromEntries(groups.map(([k,,list])=>[k,list.some(([id])=>id===values?.[k])?values[k]:({days:'14',interval:'60'}[k]||list[0][0])]))
 }
 function chart(c){
  if(!c)return empty('暂无回答')
  return `<h4><span class="qno117" data-raw>Q${esc(c.id)}</span><span data-raw>${esc(c.title)}</span></h4>${c.type==='rank'?'<small>第一顺位</small>':''}
   ${(c.groups||[c]).map(g=>`<p><b data-raw>${esc(g.label||'')}</b> <span>作答人数</span> ${g.answered}
    ${g.average!=null?` · <span>平均值</span> ${g.average} <span data-raw>${esc(c.unit||'')}</span>`:''}</p>
    ${g.options.map(o=>`<div class="meter116"><span data-raw>${esc(o.label)}</span><b>${o.count}</b>
    <small>${ratio(o.count,g.answered)}</small><i><em style="width:${Math.min(100,100*o.count/(g.answered||1))}%"></em></i></div>`).join('')}`).join('')}`
 }
 function trend(s,limit){
  const points=s.days.slice(-limit),max=Math.max(1,...points.map(d=>d[1]))
  return `<section class="trend117"><span>全部在线答卷</span><strong data-raw>${s.total.toLocaleString()}</strong>
   <div class="spread"><h4>${limit==='7'?'最近 7 个收集日':'最近 14 个收集日'}</h4><output data-raw></output></div>
   ${points.length?`<div class="trend116">${points.map(([d,n])=>`<button type="button" data-raw aria-label="${esc(d)} · ${n}"><b>${n}</b><i style="height:${n/max*70}%"></i><small>${esc(d.slice(5))}</small></button>`).join('')}</div>`:empty('暂无回答')}</section>`
 }
 function screen(kind){
  popup('数据大屏',`<div id="wall116"><div class="spread"><h3 data-raw></h3><div class="btns">
   <button id="wallSettings" aria-controls="wallPanel" aria-expanded="false">${icon('Settings',16)}大屏设置</button>
   <button id="wallAuto" aria-pressed="true">自动刷新</button><button id="wallRefresh">刷新</button></div></div>
   <section id="wallPanel" hidden>${groups.map(([k,label,list])=>`<div><b>${label}</b><div class="btns">${list.map(([id,name])=>`<button data-setting="${k}" value="${id}">${name}</button>`).join('')}</div></div>`).join('')}
   <div class="spread"><small>设置保存在当前浏览器</small><button id="wallReset">恢复默认</button></div></section>
   <div id="wallData" aria-busy="true"></div><div class="spread"><small id="wallTime" data-raw></small>
   <div class="btns"><button id="wallPlay" hidden></button><button id="wallPrev">上一题</button><span id="wallPage" data-raw></span><button id="wallNext">下一题</button></div></div></div>`)
  modal.className='wall116'
  const root=$('#wall116'),out=$('#wallData'),auto=$('#wallAuto'),stop=new AbortController()
  const panel=$('#wallPanel'),gear=$('#wallSettings'),play=$('#wallPlay'),reload=$('#wallRefresh')
  const alive=()=>modal.open&&root.isConnected&&!stop.signal.aborted
  const key='yunwenjuan.wall.117.'+kind
  let prefs=normalize(),index=0,summary,busy=false,enabled=true,paused=false,cycleTimer,refreshTimer
  try{prefs=normalize(JSON.parse(localStorage.getItem(key)))}catch{}
  function paintSlide(){
   if(!summary||!alive())return
   const charts=summary.charts
   index=(index+charts.length)%(charts.length||1)
   $('#wallPrev').disabled=$('#wallNext').disabled=charts.length<2
   $('#wallPage').textContent=(charts.length?index+1:0)+' / '+charts.length
   const slide=out.querySelector('.slide117')
   slide.innerHTML=chart(charts[index])
   slide.scrollTop=0
  }
  function paint(){
   modal.dataset.palette=prefs.palette
   panel.querySelectorAll('[data-setting]').forEach(b=>b.setAttribute('aria-pressed',String(b.value===prefs[b.dataset.setting])))
   panel.querySelector('[data-setting=days]').closest('div.btns').parentElement.hidden=prefs.layout==='single'
   if(!summary)return
   root.querySelector('h3').textContent=summary.title
   out.dataset.layout=prefs.layout
   out.innerHTML=(prefs.layout==='both'?trend(summary,prefs.days):'')+'<section class="slide117"></section>'
   const tip=out.querySelector('output')
   out.querySelectorAll('.trend116 button').forEach(b=>{
    b.onpointerenter=b.onfocus=b.onclick=()=>{tip.textContent=b.getAttribute('aria-label')}
    b.onpointerleave=b.onblur=()=>{tip.textContent=''}
   })
   paintSlide()
  }
  function scheduleSlide(){
   clearInterval(cycleTimer)
   play.hidden=prefs.cycle==='0'||!(summary?.charts.length>1)
   play.textContent=paused?'继续轮播':'暂停轮播'
   if(!play.hidden&&!paused)cycleTimer=setInterval(()=>{
    if(!alive())return cleanup()
    if(document.hidden||!panel.hidden||!summary)return
    index++;paintSlide()
   },Number(prefs.cycle)*1000)
  }
  function scheduleRefresh(){
   clearInterval(refreshTimer)
   auto.setAttribute('aria-pressed',String(enabled))
   if(enabled)refreshTimer=setInterval(()=>{if(!alive())return cleanup();refresh()},Number(prefs.interval)*1000)
  }
  async function refresh(){
   if(!alive()||busy||document.hidden)return
   busy=reload.disabled=true
   out.setAttribute('aria-busy','true')
   try{
    const d=await api('briefs',{kind,action:'screen'},stop.signal)
    if(!alive())return
    const id=summary?.charts[index]?.id
    const first=!summary||summary.charts.length!==d.summary.charts.length
    summary=d.summary
    index=Math.max(0,summary.charts.findIndex(c=>c.id===id))
    paint()
    if(first)scheduleSlide()
    $('#wallTime').textContent=new Date().toLocaleString(document.documentElement.lang)
   }catch(e){
    if(!alive())return
    summary=null
    root.querySelector('h3').textContent=''
    $('#wallTime').textContent=$('#wallPage').textContent=''
    out.textContent=e.message
    enabled=false;scheduleRefresh();scheduleSlide()
   }finally{
    busy=false
    if(alive()){reload.disabled=false;out.setAttribute('aria-busy','false')}
   }
  }
  gear.onclick=()=>{
   panel.hidden=!panel.hidden
   gear.setAttribute('aria-expanded',String(!panel.hidden))
   if(panel.hidden)scheduleSlide()
  }
  panel.onclick=e=>{
   const button=e.target.closest('button')
   if(!button)return
   if(button.id==='wallReset')prefs=normalize()
   else prefs=normalize({...prefs,[button.dataset.setting]:button.value})
   try{localStorage.setItem(key,JSON.stringify(prefs))}catch{}
   paused=false
   paint();scheduleRefresh();scheduleSlide()
  }
  play.onclick=()=>{paused=!paused;scheduleSlide()}
  auto.onclick=()=>{enabled=!enabled;scheduleRefresh();if(enabled)refresh()}
  reload.onclick=refresh
  function move(n){if(summary){index+=n;paintSlide();scheduleSlide()}}
  $('#wallPrev').onclick=()=>move(-1)
  $('#wallNext').onclick=()=>move(1)
  function cleanup(){
   clearInterval(refreshTimer);clearInterval(cycleTimer);stop.abort()
   if(root.isConnected){out.replaceChildren();delete modal.dataset.palette}
  }
  modal.addEventListener('close',cleanup,{once:true,signal:stop.signal})
  document.addEventListener('visibilitychange',()=>{if(!alive())return cleanup();if(enabled)refresh()},{signal:stop.signal})
  paint();scheduleRefresh();refresh()
 }
 return {screen}
})()
