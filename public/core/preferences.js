// This script precedes the stylesheets, so the first paint uses the device preference.
;(()=>{
 const root=document.documentElement,night=matchMedia('(prefers-color-scheme: dark)')
 const defaults={mode:'light',lang:'auto',accent:'blue',size:'normal',density:'normal',motion:'auto'}
 const fields={mode:['system','light','dark'],lang:['auto','zh-CN','zh-TW','en-US','ja-JP','ko-KR','fr-FR','es-ES'],accent:['blue','green','purple'],size:['normal','large','larger'],density:['compact','normal','roomy'],motion:['auto','reduce']}
 const languages={'zh-CN':'简体中文','zh-TW':'繁體中文','en-US':'English','ja-JP':'日本語','ko-KR':'한국어','fr-FR':'Français','es-ES':'Español'}
 window.interfaceLanguages=languages
 const requested=new URLSearchParams(location.search).get('lang')
 let formLocale
 let linkLanguage=Object.keys(languages).find(k=>k===requested||k.slice(0,2)===requested)
 const short={'zh-CN':'简','zh-TW':'繁','en-US':'EN','ja-JP':'日','ko-KR':'한','fr-FR':'FR','es-ES':'ES'}
 const autoLang=()=>/^zh-(TW|HK|Hant|MO)/i.test(navigator.language)?'zh-TW':Object.keys(languages).find(k=>k.startsWith(navigator.language.toLowerCase().split('-')[0]+'-'))||'zh-CN'
 const scope=location.pathname==='/admin'?'admin':'public'
 const storage='cloud.ui.'+scope
 function read(key){try{return JSON.parse(localStorage.getItem(key))}catch{return null}}
 function store(key,v){try{localStorage.setItem(key,JSON.stringify(v))}catch{}}
 function clean(v){return Object.fromEntries(Object.entries(defaults).map(([k,d])=>[k,fields[k].includes(v?.[k])?v[k]:d]))}
 let current=clean(read(storage)),identity,preview=false,fly,observer
 const dict=new Map(),patterns=[],japan=new Map(),jaRules=[],originals=new WeakMap()
 const skip='[data-raw],[translate="no"],script,style,pre,code,[contenteditable="true"],#appearancePanel'
 const english=()=>root.lang==='en-US'
 window.isEnglish=english
 const japanese=()=>root.lang==='ja-JP',foreign=()=>root.lang!=='zh-CN'
 window.isJapanese=japanese
 window.extraLanguage=()=>['ko-KR','es-ES','fr-FR'].includes(root.lang)
 window.jaWords=obj=>{for(const [a,b] of Object.entries(obj))japan.set(a,b)}
 window.jaPattern=(p,f)=>jaRules.push([p,f])
 // Remember inline labels so open dialogs follow language changes in place.
 const inlineLabels=new Map()
 window.L=(cn,en,ja)=>{
  const value=english()?en:japanese()&&ja?ja:window.extraLanguage()?window.extraText?.(cn)||en:foreign()?translateText(cn):cn
  if(value&&value!==cn&&typeof cn==='string'&&/[一-龥]/.test(cn)){
   const key=value.trim()
   if(!inlineLabels.has(key)||inlineLabels.get(key)===cn)inlineLabels.set(key,cn)
   else inlineLabels.set(key,null)
  }
  return value
 }
 let switching=false
 window.words=obj=>{for(const [a,b] of Object.entries(obj))dict.set(a,b)}
 window.wordsPattern=(p,f)=>patterns.push([p,f])
 window.translateText=function(str){
  if(typeof str!=='string'||!/[一-龥]/.test(str))return str
  const s=str.trim()
  if(root.lang==='zh-TW')return window.traditional?.(str)??str
  let converted=japanese()?japan.get(s):window.extraLanguage()?window.extraText?.(s)??dict.get(s):dict.get(s)
  if(converted===undefined)for(const [p,f] of (japanese()?jaRules:patterns)){
   p.lastIndex=0
   if(p.test(s)){p.lastIndex=0;converted=s.replace(p,f);break}
  }
  return converted==null?str:str.replace(s,()=>converted)
 }
 function translate(n,key){
  if(!key&&n.parentElement?.tagName==='TEXTAREA')return
  const value=key?n.getAttribute(key):n.data
  if(!value)return
  const stored=originals.get(n)?.[key]
  const inline=switching&&inlineLabels.get(value.trim())
  if(!stored&&!inline&&(!foreign()||!/[一-龥]/.test(value)))return
  const raw=stored&&value===stored.output?stored.source:inline?value.replace(value.trim(),()=>inline.trim()):value
  const output=foreign()?window.translateText(raw):raw
  if(value===output)return
  if(!originals.has(n))originals.set(n,{})
  originals.get(n)[key]={source:raw,output}
  if(key)n.setAttribute(key,output)
  else{
   if(n.parentElement?.tagName==='OPTION'&&!n.parentElement.hasAttribute('value'))n.parentElement.value=n.parentElement.value
   n.data=output
  }
 }
 function walk(node){
  if(!node.isConnected)return
  const e=node.nodeType===1?node:node.parentElement
  if(!e||e.closest(skip))return
  if(node.nodeType===3)return translate(node,'')
  if(node.nodeType!==1)return
  const visit=element=>{
   if(element.nodeType===3)translate(element,'')
   else for(const key of ['title','placeholder','aria-label','alt','aria-description'])if(element.hasAttribute(key))translate(element,key)
  }
  visit(node)
  const walker=document.createTreeWalker(node,5,{acceptNode:n=>n.nodeType===1&&n.matches(skip)?2:1})
  while(walker.nextNode())visit(walker.currentNode)
 }
 const options={subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['aria-label','title','alt','placeholder' ]}
 function apply(p){
  const before=root.lang
  root.dataset.theme=p.mode==='system'?(night.matches?'dark':'light'):p.mode
  root.dataset.accent=p.accent;root.dataset.font=p.size;root.dataset.density=p.density;root.dataset.motion=p.motion
  root.lang=formLocale||linkLanguage||(p.lang==='auto'?autoLang():p.lang)
  if(observer){
   if(root.lang!==before){
    observer.disconnect()
    switching=true
    try{walk(root)}finally{switching=false;observer.observe(root,options)}
    window.dispatchEvent(new Event('languagechange'))
   }
   entry()
  }
 }
 window.applyFormLocale=lang=>{
  formLocale=Object.hasOwn(languages,lang)?lang:undefined
  apply(current)
 }
 apply(current)
 night.addEventListener?.('change',()=>{if(!preview)apply(current)})
 window.usePreferences=state=>{
  if(preview||writing)return
  if(identity===state.user&&(!state.preferences||JSON.stringify(state.preferences)===JSON.stringify(current)))return
  identity=state.user
  current=clean(state.preferences||read(storage))
  store(storage,current);apply(current)
 }
 const glyph=(s,n=19)=>`<svg width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${s}"/></svg>`
 const settings='M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20M12 2c-5 5-5 15 0 20M12 2c5 5 5 15 0 20M2 12h20'
 const glyphs={light:'M16 12a4 4 0 1 0-8 0 4 4 0 1 0 8 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',dark:'M20 14A9 9 0 0 1 10 3a9 9 0 1 0 10 11Z',system:'M4 3H20Q22 3 22 5V15Q22 17 20 17H4Q2 17 2 15V5Q2 3 4 3ZM12 17V21M7 21H17'}
 const text=window.L
 let writing=false
 async function change(key,value){
  if(preview||writing||!fields[key].includes(value))return
  const previous=current,previousLink=linkLanguage,previousForm=formLocale
  if(key==='lang'){
   linkLanguage=undefined
   formLocale=undefined
  }
  current={...previous,[key]:value}
  writing=true;apply(current)
  try{
   if(identity)await api('preferences',{account:identity,prefs:current})
   store(storage,current)
   if(key==='lang')commitLanguage(previousForm)
  }catch(e){current=previous;linkLanguage=previousLink;formLocale=previousForm;apply(current);toast(e.message)}
  finally{writing=false;entry()}
 }

 function commitLanguage(previousForm){
  const u=new URL(location.href),urlChanged=u.searchParams.has('lang')
  if(urlChanged){
   u.searchParams.delete('lang')
   history.replaceState(history.state,'',u)
  }
  if(previousForm||urlChanged)window.dispatchEvent(new CustomEvent('followinterface',{detail:{urlChanged}}))
 }
 let menu=null,anchor=null
 function closeLang(back=false){
  if(!menu)return
  menu.remove()
  anchor.setAttribute('aria-expanded','false')
  anchor.removeAttribute('aria-controls')
  if(back&&anchor.isConnected)anchor.focus({preventScroll:true})
  menu=anchor=null
 }
 function openLang(trigger,move=0){
  if(menu||writing)return
  anchor=trigger
  trigger.setAttribute('aria-expanded','true');trigger.setAttribute('aria-controls','languageMenu')
  menu=document.createElement('section');menu.dataset.raw='';menu.id='languageMenu'
  menu.setAttribute('role','menu')
  const title=text('界面语言','Language','言語')
  menu.setAttribute('aria-label',title)
  const compact={'zh-CN':'简','zh-TW':'繁','en-US':'EN','ja-JP':'あ','ko-KR':'한','fr-FR':'FR','es-ES':'ES'}
  const active=formLocale||linkLanguage||current.lang
  menu.innerHTML=`<div class="langMenuHead">${glyph(settings,17)}${title}</div>`+fields.lang.map(k=>`<button type="button" role="menuitemradio" aria-checked="${active===k}" data-choice="${k}" tabindex="-1">
    <em>${compact[k]||glyph(glyphs.system,16)}</em><strong lang="${k==='auto'?root.lang:k}">${languages[k]||text('自动','Auto','自動')}</strong>
    ${k==='auto'?`<small>${languages[autoLang()]}</small>`:''}
    ${k===active?glyph('M5 12l4 4L19 6',17):''}</button>`).join('')
  document.body.append(menu)
  const rect=trigger.getBoundingClientRect()
  menu.dataset.anchorTop=rect.top
  menu.style.top=Math.max(8,Math.min(rect.bottom+9,innerHeight-menu.offsetHeight-9))+'px'
  menu.style.left=Math.max(10,Math.min(rect.right-menu.offsetWidth+8,document.documentElement.clientWidth-menu.offsetWidth-10))+'px'
  const list=[...menu.querySelectorAll('button')]
  const focus=i=>{const el=list[(i+list.length)%list.length];el.focus({preventScroll:true});if(el.offsetTop<menu.scrollTop)menu.scrollTop=el.offsetTop;else if(el.offsetTop+el.offsetHeight>menu.scrollTop+menu.clientHeight)menu.scrollTop=el.offsetTop+el.offsetHeight-menu.clientHeight}
  menu.onclick=async e=>{
   const b=e.target.closest('button')
   if(!b)return
   const k=b.dataset.choice
   closeLang()
   await change('lang',k)
   trigger.focus({preventScroll:true})
  }
  menu.onkeydown=e=>{
   const i=list.indexOf(document.activeElement)
   if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeLang(true);return}
   if(e.key==='Tab'){closeLang(true);return}
   const keys={Home:0,End:list.length-1,ArrowDown:i+1,ArrowUp:i-1}
   if(Object.hasOwn(keys,e.key)){e.preventDefault();focus(keys[e.key])}
  }
  const idx=move===1?0:move===-1?list.length-1:fields.lang.indexOf(active)
  focus(idx)
 }
 const outsideLang=e=>{if(menu&&!anchor.contains(e.target)&&!menu.contains(e.target))closeLang()}
 document.addEventListener('pointerdown',outsideLang,true)
 document.addEventListener('focusin',outsideLang,true)
 window.addEventListener('resize',()=>closeLang())
 window.addEventListener('scroll',()=>{if(menu&&Math.abs(anchor.getBoundingClientRect().top-Number(menu.dataset.anchorTop))>4)closeLang()},{passive:true})
 function entry(){
  if(anchor&&!anchor.isConnected)closeLang()

  const host=document.querySelector('.deskbar .account, header .top .account, .accessPanel')
  if(!host)return
  let slot=host.querySelector('.quickPrefs')
  if(!slot){
   slot=document.createElement('div');slot.className='quickPrefs';slot.dataset.raw=''
   slot.innerHTML=`<button type="button" class="plain" id="quickTheme"></button><button type="button" id="quickLang" class="quickLanguage" aria-haspopup="menu" aria-expanded="false">${glyph(settings,16)}<b></b><i></i></button><button type="button" class="plain prefEntry" aria-haspopup="dialog">${glyph('M4 6h6m4 0h6M4 12h11m4 0h1M4 18h2m4 0h10M14 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0M19 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0M10 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0',17)}</button>`
   slot.querySelector('.prefEntry').onclick=e=>open(e.currentTarget)
   slot.querySelector('#quickTheme').onclick=()=>change('mode',root.dataset.theme==='dark'?'light':'dark')
   const trigger=slot.querySelector('#quickLang')
   trigger.onclick=()=>menu?closeLang():openLang(trigger)
   trigger.onkeydown=e=>{if(['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();openLang(trigger,e.key==='ArrowUp'?-1:1)}}
   host.prepend(slot)
  }
  const dark=root.dataset.theme==='dark',theme=slot.querySelector('#quickTheme'),lang=slot.querySelector('#quickLang'),more=slot.querySelector('.prefEntry')
  const label=(el,t)=>{if(el.title!==t){el.title=t;el.setAttribute('aria-label',t)}}
  if(theme.dataset.dark!==String(dark)){
   theme.dataset.dark=dark;theme.innerHTML=glyph(dark?glyphs.light:glyphs.dark,18)
  }
  label(theme,dark?text('切换至浅色','Use light mode','ライトモードに切り替え'):text('切换至深色','Use dark mode','ダークモードに切り替え'))
  label(lang,text('界面语言','Language','言語'))
  label(more,text('外观与语言','Appearance & language','外観と言語'))
  if(slot.dataset.lang!==root.lang){
   slot.dataset.lang=root.lang
   slot.querySelector('b').textContent=languages[root.lang]
   slot.querySelector('b').dataset.short=short[root.lang]
  }
  lang.setAttribute('aria-label',lang.title+' · '+languages[root.lang])
  for(const control of [theme,lang,more])control.disabled=writing
 }
 function open(b){
  if(fly)return
  const priorLink=linkLanguage,priorForm=formLocale
  const next={...current}
  let languageChanged=false
  const focused=b||document.activeElement
  const scroll=[window.scrollX,window.scrollY]
  preview=true
  const f=document.createElement('dialog')
  fly=f;f.id='appearancePanel';f.setAttribute('aria-labelledby','prefHeading')
  document.body.append(f)
  let saved=false,busy=false
  const draw=()=>{
   const group=(key,cn,en,labels)=>`<fieldset class="pref-${key}"><legend>${text(cn,en)}</legend><div>${fields[key].map((v,i)=>`<button type="button" data-key="${key}" data-value="${v}" aria-pressed="${v===(key==='lang'?formLocale||linkLanguage||next.lang:next[key])}">${key==='mode'?glyph(glyphs[v],18):key==='accent'?`<i class="sw-${v}"></i>`:''}${typeof labels[i]==='string'?labels[i]:text(...labels[i])}</button>`).join('')}</div></fieldset>`
   f.innerHTML=`<div class="prefTitle"><h2 id="prefHeading">${text('外观与语言','Appearance & language')}</h2><button class="plain" id="prefClose" aria-label="${text('取消','Cancel')}">${glyph('M5 5l14 14M19 5L5 19')}</button></div>
   ${group('mode','外观','Theme',[['跟随系统','System'],['浅色','Light'],['深色','Dark']])}
   ${group('lang','界面语言','Interface language',[['自动','Auto'],...Object.values(languages)])}
   ${group('accent','主题色','Accent',[['海蓝','Blue'],['松绿','Teal'],['紫罗兰','Violet']])}
   ${group('size','文字大小','Text size',[['标准','Default'],['大','Large'],['特大','Extra large']])}
   ${group('density','列表密度','Row spacing',[['紧凑','Compact'],['标准','Default'],['宽松','Roomy']])}
   ${group('motion','动效','Motion',[['跟随系统','System'],['减少动效','Reduce motion']])}
   <p id="prefNote" role="status">${identity?text('保存后同步至当前账号。','Saved settings sync to this account.'):text('偏好保存在这台设备上。','Settings are saved on this device.')} ${text('问卷优先显示已发布的译文。','Surveys use published translations when available.')}</p>
   <div class="prefFoot"><button class="link" id="prefReset">${text('恢复默认','Reset')}</button><button id="prefCancel">${text('取消','Cancel')}</button><button id="prefApply" class="primary">${text('保存设置','Save')}</button></div>`
  }
  f.onclick=async e=>{
   if(busy)return
   const btn=e.target.closest('button')
   if(!btn){
    const box=f.getBoundingClientRect()
    if(e.target===f&&(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom))f.close()
    return
   }
   const {key,value}=btn.dataset
   if(btn.id==='prefClose'||btn.id==='prefCancel')return f.close()
   if(btn.id==='prefApply'){
    busy=true;btn.disabled=true
    try{
     if(identity)await api('preferences',{account:identity,prefs:next})
     current=clean(next);store(storage,current);saved=true;f.close()
     toast(text('显示偏好已保存','Settings saved'))
    }catch(e){f.querySelector('#prefNote').textContent=translateTextForError(e.message);btn.disabled=false}
    finally{busy=false}
    return
   }
   if(key)next[key]=value
   else if(btn.id==='prefReset')Object.assign(next,defaults)
   if(key==='lang'||btn.id==='prefReset'){
    languageChanged=true
    formLocale=linkLanguage=undefined
   }
   apply(next);draw()
   f.querySelector(key?`[data-key="${key}"][data-value="${value}"]`:'#prefReset')?.focus({preventScroll:true})
  }
  f.oncancel=e=>{if(busy)e.preventDefault()}
  f.onclose=()=>{
   preview=false;fly=null;f.remove()
   if(!saved){linkLanguage=priorLink;formLocale=priorForm}
   else if(languageChanged)commitLanguage(priorForm)
   apply(current)
   if(focused?.isConnected)focused.focus({preventScroll:true})
   if(!saved)window.scrollTo(...scroll)
  }
  draw();f.showModal()
 }
 const translateTextForError=s=>foreign()?window.translateText(s):s
 window.openPreferences=()=>open(document.querySelector('.prefEntry'))
 document.addEventListener('DOMContentLoaded',()=>{
  observer=new MutationObserver(changes=>{
   let mount=false
   for(const change of changes){
    if(change.target===fly||fly?.contains(change.target))continue
    if(change.type==='childList'){
     for(const node of change.addedNodes)if(foreign())walk(node)
     if(change.addedNodes.length&&[document.body,document.querySelector('header'),document.querySelector('main')].includes(change.target))mount=true
    }else if(change.type==='characterData'){if(foreign())walk(change.target)}
    else if(change.attributeName!=='class'&&foreign())walk(change.target)
   }
   if(mount)entry()
  })
  walk(root);observer.observe(root,options);entry()
 })
})()
