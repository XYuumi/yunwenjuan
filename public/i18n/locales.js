'use strict'
words({'多语言':'Languages','问卷译文':'Survey translations','原文':'Original','保存译文':'Save translation','发布译文':'Publish translation','撤回译文':'Withdraw translation','预览译文':'Preview','请补齐译文后再发布':'Complete all fields before publishing','译文与原问卷不匹配':'This survey has changed','同一题的译文选项不能重复':'Use distinct labels within each question','请检查译文长度':'Check translation lengths','仅看未译':'Missing only','问卷语言':'Survey language','跟随界面':'Match interface','译文已保存':'Translation saved','跟随系统':'System','译文':'Translation','复制链接':'Copy link'})
jaWords({'译文':'翻訳','复制链接':'リンクをコピー','多语言问卷':'多言語アンケート','已保存的版本号不可更改':'保存済みのバージョン番号は変更できません。'})
// Values, names, ids, visibility conditions and form controls belong to the original schema.
// Only change visible labels. This also preserves an in-progress response and cursor position.
function localizeQuestion(box,q,data,lang,peak=true){
 if(!box)return
 const labels=surveyPhrases[lang]||surveyPhrases['zh-CN']
 const get=k=>data[q.id+'.'+k]
 const put=(node,v)=>{if(node&&v!==undefined)node.textContent=v}
 put(box.querySelector('h3 span'),get('title'))
 const area=box.querySelector('textarea')
 if(area&&get('placeholder'))area.placeholder=get('placeholder')
 if(q.kind==='matrix'){
  put(box.querySelector('.hint'),labels.slice(2,7).map((v,i)=>(i+1)+' '+v).join('　'))
  box.querySelectorAll('.matrix').forEach((node,i)=>node.firstChild.data=get('factors.'+i)||q.factors[i])
 }else{
  box.querySelectorAll('.options').forEach((group,idx)=>{
   const field=idx?'secondOptions':q.offseason&&!peak?'offseason':'options'
   group.querySelectorAll('label').forEach((node,i)=>{const s=get(field+'.'+i);if(s)node.lastChild.data=q.kind==='yesno'&&s===q.options[i]?booleanText(q.optionIndex?.[i]??i,lang):s})
  })
 }
 box.querySelectorAll('select option:not([value=""])').forEach((node,i)=>put(node,get('options.'+i)))
 put(box.querySelector('h4'),get('secondTitle'))
 if(q.kind==='rating'||q.kind==='nps')box.querySelectorAll('.spread small').forEach((node,i)=>put(node,labels[(q.kind==='rating'?7:9)+i]))
 if(q.kind==='pair')box.querySelectorAll('[data-number]').forEach((node,i)=>{
  node.dataset.season=labels[i];put(node.querySelector('b'),labels[i])
 })
}
async function editLocales(kind){
 let pack
 try{pack=await api('locales',{kind})}catch(e){return toast(e.message)}
 const {source,versions,tag,schema}=pack
 const langs=Object.keys(interfaceLanguages)
 let lang=document.documentElement.lang==='zh-CN'?'ja-JP':document.documentElement.lang
 let focusMissing=false,dirty=false,busy=false,preview=false
 const notes=L('原文改动后，请按新题目重新发布译文。所有语言共用一份统计。','If the source changes, republish translations. All languages share the same results.','原文を変更した場合は翻訳を再公開してください。集計結果は全言語で共通です。')
 popup('问卷译文',`<div class="txHead"><div data-raw>${esc(source.title)}</div><p>${notes}</p><div class="txTools">
 <select id="txLanguage" aria-label="问卷语言">${editorRawOptions(langs.map(k=>[k,interfaceLanguages[k]]),lang)}</select>
 <b id="txState"></b><span id="txCount"></span><button id="txLink" class="link">复制链接</button>
 </div><progress id="txProgress"></progress></div>
 <div class="txTools"><label><input type="checkbox" id="txMissing">仅看未译</label><button id="txPreview" class="link">预览译文</button></div>
 <div id="txRows"></div><div id="txSample" hidden></div>
 <div class="txFoot"><button id="txHide" class="link">撤回译文</button><button id="txSave">保存草稿</button><button id="txPublish" class="primary">发布译文</button></div>`)
 modal.className='txDialog'
 const rows=$('#txRows'),sample=$('#txSample'),buttons=$$('.txDialog .txFoot button,.txDialog select,.txDialog #close')
 const keys=Object.keys(source)
 const controls=()=>[...rows.querySelectorAll('textarea')]
 const values=()=>Object.fromEntries(controls().filter(e=>e.value.trim()).map(e=>[e.dataset.key,e.value.trim()]))
 const safe=()=>!busy&&(!dirty||confirm(L('放弃尚未保存的译文？','Discard unsaved translations?','未保存の翻訳を破棄しますか？')))
 $('#close').onclick=()=>{if(safe())modal.close()}
 const cancel=e=>{if(!safe())e.preventDefault()}
 modal.addEventListener('cancel',cancel)
 const outside=modal.onclick
 modal.onclick=null
 modal.addEventListener('close',()=>{modal.removeEventListener('cancel',cancel);modal.onclick=outside},{once:true})
 function applyFilter(){
  for(const e of controls())e.parentElement.hidden=focusMissing&&!!e.value.trim()
 }
 function meter(){
  const total=keys.length,n=Object.keys(values()).length
  $('#txCount').textContent=n+' / '+total
  $('#txProgress').max=total;$('#txProgress').value=n
  const live=Object.keys(versions[lang]?.live||{}).length>0
  $('#txState').textContent=live?'已发布':'草稿'
  $('#txHide').hidden=$('#txLink').hidden=!live
 }
 function draw(){
  preview=dirty=false;rows.hidden=false;sample.hidden=true
  $('#txPreview').textContent='预览译文'
  $('#txMissing').disabled=false
  const initial=versions[lang]?.draft||{}
  rows.innerHTML=keys.map((k,i)=>{
   const [id,,num]=k.split('.')
   const label=/^\d+$/.test(id)?id+(num===undefined?'.':' · '+(Number(num)+1)):''
   return `<label data-raw class="txLine ${k.endsWith('.title')?'txQuestion':''}"><span><small>${esc(label)}</small>${esc(source[k])}</span><textarea data-key="${esc(k)}" aria-label="${esc(interfaceLanguages[lang]+' · '+source[k])}" maxlength="${k==='intro'?2400:['closing','hint'].includes(k)?900:360}" rows="${k==='intro'?4:source[k].length>35?3:2}" dir="auto" lang="${lang}">${esc(initial[k]||'')}</textarea></label>`
  }).join('')
  $('.txDialog .error').textContent='';meter();applyFilter()
 }
 rows.oninput=()=>{dirty=true;meter()}
 $('#txMissing').onchange=e=>{focusMissing=e.target.checked;applyFilter()}
 $('#txLanguage').onchange=e=>{if(!safe()){e.target.value=lang;return}lang=e.target.value;draw();rows.scrollTop=0}
 $('#txLink').onclick=()=>copyLinkForLocale()
 async function copyLinkForLocale(){
  const url=location.origin+'/'+kind+'?lang='+lang
  try{await navigator.clipboard.writeText(url);toast('链接已复制')}catch{prompt(L('复制链接','Copy link','リンクをコピー'),url)}
 }
 $('#txPreview').onclick=()=>{
  preview=!preview;rows.hidden=preview;sample.hidden=!preview;$('#txMissing').disabled=preview
  $('#txPreview').textContent=preview?L('继续编辑','Edit','編集に戻る'):'预览译文'
  if(!preview)return
  const text={...source,...values()}
  sample.innerHTML=`<h2 data-raw>${esc(text.title)}</h2><p data-raw>${esc(text.intro)}</p><p data-raw>${esc(text.hint)}</p>`+schema.steps.map((step,i)=>`<h3 data-raw>${esc(text['step.'+i])}</h3>`+step.questions.map(q=>questionMarkup(q)).join('')).join('')+`<p data-raw>${esc(text.closing)}</p>`
  for(const step of schema.steps)for(const q of step.questions)localizeQuestion(sample.querySelector('#q'+q.id),q,text,lang)
  sample.querySelectorAll('input,select,button,textarea').forEach(el=>el.disabled=true)
  sample.scrollTop=0
 }
 async function save(action){
  if(busy)return
  const vals=values(),prev=versions[lang],err=$('.txDialog .error')
  err.textContent=''
  if(action==='publish'&&Object.keys(vals).length!==keys.length){
   err.textContent='请补齐译文后再发布'
   if(preview)$('#txPreview').click()
   applyFilter();controls().find(e=>!e.value.trim())?.focus()
   return
  }
  if(action==='withdraw'&&(!safe()||!confirm(L('撤回后，填写页将显示问卷原文。','Withdraw this translation? Respondents will see the original.','非公開にすると原文が表示されます。よろしいですか？'))))return
  busy=true;[...buttons,...controls()].forEach(e=>e.disabled=true)
  try{
   const res=await api('locales',{kind,tag,lang,revision:prev?.revision||0,values:vals,action})
   versions[lang]=res
   dirty=false;meter()
   toast(action==='publish'?'已发布':action==='withdraw'?L('已撤回','Withdrawn','非公開にしました'):'译文已保存')
  }catch(e){err.textContent=e.message}
  finally{busy=false;[...buttons,...controls()].forEach(e=>e.disabled=false)}
 }
 $('#txSave').onclick=()=>save('save');$('#txPublish').onclick=()=>save('publish');$('#txHide').onclick=()=>save('withdraw')
 draw()
}
