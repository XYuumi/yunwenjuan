'use strict'
// Keep the original typed input for native validation, keyboard input and form binding.
;(()=>{
 const inputs='input:is([type=date],[type=time],[type=datetime-local])'
 function launch(event){
  const field=event.target
  if(!field.matches?.(inputs)||field.disabled||field.readOnly||!window.flatpickr||event.defaultPrevented)return
  if(event.type==='keydown'&&!(event.key==='F4'||event.altKey&&event.key==='ArrowDown'))return
  event.preventDefault()
  const pointer=event.type==='click'&&event.detail>0
  if(document.querySelector('.datePanel'))return
  // Engines without native date controls report field.type as "text".
  const type=field.getAttribute('type').toLowerCase()
  const time=type!=='date',date=type!=='time'
  const lang=document.documentElement.lang
  const fmt=date?(time?'Y-m-d\\TH:i':'Y-m-d'):'H:i'
  const now=new Date(clock()+28800000).toISOString().slice(0,16)
  const reference=date?(time?now:now.slice(0,10)):now.slice(11)
  const initial=field.value||reference
  const root=document.createElement('dialog')
  root.className='datePanel'
  const title=field.getAttribute('aria-label')||field.closest('label')?.firstChild?.textContent.trim().split('（')[0]||L('选择时间','Date and time','日時を選択')
  root.setAttribute('aria-label',title)
  const current=L('现在','Now','現在')
  const shortcuts=date?[[0,L('今天','Today','今日')],...(field.max&&field.max.slice(0,10)<=opsDate()||!time?[[-1,L('昨天','Yesterday','昨日')],[-7,L('7 天前','7 days ago','7日前')]]:[[1,L('明天','Tomorrow','明日')],[7,L('一周后','In a week','1週間後')]])]:[['now',current],['09:00','09:00'],['12:00','12:00'],['18:00','18:00']]
  root.innerHTML=`<div class="spread"><b>${esc(title)}</b><button class="plain" data-dismiss aria-label="关闭">${icon('X',18)}</button></div>
  <div class="dateShortcuts">${shortcuts.map(([d,t])=>`<button data-when="${d}">${t}</button>`).join('')}</div>
  <div class="dateWidget" data-raw><input type="text" hidden></div>
  ${time?`<div class="spread dateHint"><small>${L('北京时间 · 24 小时制','Beijing time · 24h','北京時間 · 24時間制')}</small>${date?`<button class="link" data-end>23:59</button>`:''}</div>`:''}
  <div class="dateActions">${field.required?'':'<button class="link" data-clear>清空</button>'}<button data-dismiss>取消</button><button class="primary" data-apply>确定</button></div>`
  document.body.append(root)
  const picker=flatpickr(root.querySelector('input'),{inline:true,disableMobile:true,enableTime:time,noCalendar:!date,time_24hr:true,
   minuteIncrement:1,monthSelectorType:'static',dateFormat:fmt,defaultDate:initial,
   minDate:field.min||undefined,maxDate:field.max||undefined,
   locale:flatpickr.l10ns[lang==='zh-TW'?'zh_tw':lang.split('-')[0]]||flatpickr.l10ns.default,animate:false})
  const calendar=picker.calendarContainer
  function apply(value){
   const probe=field.cloneNode();probe.value=value
   if(value&&(!probe.value||!probe.validity.valid)){toast(L('请检查日期和时间范围','Check the date and time range','日時の範囲を確認してください'));return}
   root.close()
   if(field.isConnected&&field.value!==value){
    field.value=value
    for(const type of ['input','change'])field.dispatchEvent(new Event(type,{bubbles:true}))
   }
  }
  function confirm(){
   const day=picker.selectedDates[0]
   if(!day)return
   const at=time?[picker.hourElement,picker.minuteElement].map(n=>n.value.padStart(2,'0')).join(':'):''
   apply((date?picker.formatDate(day,'Y-m-d'):'')+(time&&date?'T':'')+at)
  }
  root.querySelector('[data-apply]').onclick=confirm
  for(const b of root.querySelectorAll('[data-dismiss]'))b.onclick=()=>root.close()
  const clear=root.querySelector('[data-clear]')
  if(clear)clear.onclick=()=>apply('')
  const end=root.querySelector('[data-end]')
  if(end)end.onclick=()=>picker.setDate(picker.formatDate(picker.selectedDates[0],'Y-m-d')+'T23:59',true,fmt)
  for(const b of root.querySelectorAll('[data-when]')){
   b.onclick=()=>{
    const v=b.dataset.when
    const value=date?opsDate(Number(v))+(time?'T'+picker.formatDate(picker.selectedDates[0],'H:i'):''):v==='now'?reference:v
    picker.setDate(value,true,fmt)
   }
  }
  root.addEventListener('close',()=>{
   picker.destroy();root.remove()
   // Native date controls reselect the first segment when the modal returns focus.
   if(pointer&&document.activeElement===field)field.blur()
  },{once:true})
  root.onclick=e=>{
   if(e.target!==root)return
   const rect=root.getBoundingClientRect()
   if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)root.close()
  }
  root.showModal()
  if(time)calendar.querySelector('.flatpickr-hour').setAttribute('inputmode','numeric')
 }
 document.addEventListener('click',launch,true)
 document.addEventListener('keydown',launch,true)
})()
