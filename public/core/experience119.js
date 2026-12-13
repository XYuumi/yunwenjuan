'use strict'
const experience119=(()=>{
 function paint(el,color){
  if(!el||!/^#[a-f\d]{6}$/i.test(color))return
  el.style.setProperty('--tone119',color)
  el.classList.add('tinted119')
 }
 function custom(el,value){
  if(el&&value){el.textContent=value;el.setAttribute('data-raw','')}
 }
 function login(){
  const hero=$('.accessHero')
  if(hero){
   custom(hero.querySelector('h1'),site.loginTitle)
   custom(hero.querySelector('p'),site.loginIntro)
   paint(hero,site.accent)
  }
  const f=$('#login')
  paint(f,site.accent)
  if(f&&site.loginTitle)f.insertAdjacentHTML('afterbegin',`<div class="loginBrand119" data-raw><b>${esc(site.loginTitle)}</b><div>${esc(site.loginIntro)}</div></div>`)
 }
 function survey(distribution){
  const color=distribution?.brand?.accent||site.accent
  if(color&&!distribution?.brand?.accent)queueMicrotask(()=>paint($('.narrow .form'),color))
  return site.surveyBrand?`<div class="brandLine119" data-raw>${esc(site.surveyBrand)}</div>`:''
 }
 function done(){
  const box=$('main .centered')
  if(!box)return
  custom(box.querySelector('h2'),site.doneTitle)
  if(site.doneNote)box.querySelector('p').insertAdjacentHTML('afterend',`<p class="brandLine119" data-raw>${esc(site.doneNote)}</p>`)
  paint(box,site.accent)
 }
 function preview(info){
  const el=$('#brandPreview119')
  el.classList.remove('tinted119')
  paint(el,info.accent)
  el.innerHTML=`<div><b>${esc(info.loginTitle||info.name)}</b><small>${esc(info.loginIntro||info.tagline)}</small></div>
   <div><small>${esc(info.surveyBrand||info.name)}</small><b>${icon('CircleCheck')} ${esc(info.doneTitle||'提交成功')}</b><small>${esc(info.doneNote||'感谢您的参与')}</small></div>`
 }
 // Only the open navigation drawer accepts a swipe. Leave horizontal chart and form gestures alone.
 let touch
 document.addEventListener('touchstart',e=>{
  touch=e.touches.length===1&&e.target.closest('aside,.veil')&&document.body.classList.contains('toggled')?e.touches[0]:null
 },{passive:true})
 document.addEventListener('touchend',e=>{
  const end=e.changedTouches[0],start=touch
  touch=null
  if(start&&end&&end.identifier===start.identifier&&start.clientX-end.clientX>65&&Math.abs(end.clientY-start.clientY)<45&&matchMedia('(max-width:1000px)').matches){
   document.body.classList.remove('toggled')
   $('#menu')?.focus({preventScroll:true})
  }
 },{passive:true})
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!modal.open&&document.body.classList.contains('toggled')&&matchMedia('(max-width:1000px)').matches){
   document.body.classList.remove('toggled')
   $('#menu')?.focus({preventScroll:true})
  }
 })
 return {login,survey,done,preview}
})()
