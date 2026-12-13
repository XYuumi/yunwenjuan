// Numbered Word/plain-text questions. Keep source line numbers for diagnostics.
function parseBulkQuestions(source,capacity=30){
 const questions=[],errors=[]
 const aliases={
  排序:'rank',滑块:'slider',签名:'signature',附件:'file',順位付け:'rank',スライダー:'slider',署名:'signature',添付ファイル:'file',
  RANK:'rank',RANKING:'rank',SLIDER:'slider',SIGNATURE:'signature',FILE:'file',
  単一選択:'one',複数選択:'multi',プルダウン:'dropdown',短文:'text',長文:'long',数値:'number',日付:'date',
  メール:'email',評価:'rating',推奨度:'nps',尺度:'scale',マトリクス:'matrix',
  SINGLE:'one',SINGLECHOICE:'one',MULTIPLE:'multi',MULTI:'multi',MULTISELECT:'multi',DROPDOWN:'dropdown',
  TEXT:'text',LONG:'long',PARAGRAPH:'long',NUMBER:'number',DATE:'date',EMAIL:'email',RATING:'rating',SCALE:'scale',MATRIX:'matrix',
  单选:'one',多选:'multi',下拉:'dropdown',下拉选择:'dropdown',判断:'yesno',是否:'yesno',
  填空:'text',单行:'text',单行填空:'text',简答:'long',问答:'long',多行填空:'long',多行:'long',开放:'long',
  数字:'number',数值:'number',日期:'date',邮箱:'email',评分:'rating',星级:'rating',星级评分:'rating',
  推荐度:'nps',NPS:'nps',量表:'scale',五级量表:'scale',矩阵:'matrix',矩阵量表:'matrix'
 }
 const number=/^(?:(?:第\s*[零〇一二三四五六七八九十百\d]+\s*题|Q\s*\d+|[（(][零〇一二三四五六七八九十百\d]+[)）]|[①-⑳])\s*[.．、:：]?|[一二三四五六七八九十百\d]+\s*(?:[.．](?!\d)|[、)）：:]))\s*/i
 const option=/^(?:[A-Za-zＡ-Ｚａ-ｚ][.．、:：)）]|[（(][A-Za-zＡ-Ｚａ-ｚ][)）]|[○◯●□•·▪])\s*/
 const inline=/\s+(?=(?:[A-Za-zＡ-Ｚａ-ｚ][.．、:：)）]|[（(][A-Za-zＡ-Ｚａ-ｚ][)）])\s*\S)/
 const lines=source.split(/\r\n?|\n/).map((text,i)=>({text:text.replace(/[\t\u00a0\u3000]/g,' ').trim(),line:i+1})).filter(r=>r.text)
 const err=(line,msg)=>errors.push({line,msg})
 const length=x=>Array.from(x).length
 if(source.length>70000||lines.length>800)return {questions,errors:[{line:1,msg:'文本较长，请分批导入，每次最多 30 题、800 行。'}]}
 let title='',active
 if(lines[0]&&/^(?:问卷标题|survey title|タイトル)[：:]/i.test(lines[0].text)){
  const first=lines.shift()
  title=first.text.replace(/^(?:问卷标题|survey title|タイトル)[：:]/i,'').trim()
  if(!title||length(title)>64)err(first.line,'问卷标题需 1 至 64 字')
 }
 function pushOption(text,line){
  if(!active)return err(line,'请先填写带编号的题目')
  const value=text.replace(option,'').trim()
  if(!value||length(value)>80)return err(line,'选项或矩阵行需 1 至 80 字')
  if(active.values.includes(value))return err(line,'该选项或矩阵行已重复')
  active.values.push(value)
  if(active.values.length===21)err(line,'每题最多 20 个选项或矩阵行')
 }
 for(const row of lines){
  const {text,line}=row
  if(/[\p{C}\p{Zl}\p{Zp}]/u.test(text)){err(line,'含有不可见字符，请删除后再试');continue}
  if(!number.test(text)){
   if(option.test(text)||active){
    for(const part of (option.test(text)?text.split(inline):[text]))pushOption(part,line)
   }else err(line,'请用题号开头，例如“1. 您的职业是什么？”')
   continue
  }
  let kind='',required=true
  const parts=text.replace(number,'').split(inline)
  const question=parts.shift().replace(/【([^】]{1,20})】|\[([^\]]{1,20})\]|（([^）]{1,20})）|\(([^)]{1,20})\)/g,(tag,a,b,c,d)=>{
   const name=(a||b||c||d).replace(/\s/g,'').toUpperCase().replace(/题$/,'')
   if(['选填','非必填','非必答','OPTIONAL','任意'].includes(name)){required=false;return ''}
   if(['必填','必答','REQUIRED','必須'].includes(name))return ''
   if(!Object.hasOwn(aliases,name)){
    if(/题$/.test((a||b||c||d).trim()))err(line,'暂不支持该题型，请改用格式说明中的标记')
    return tag
   }
   if(kind&&kind!==aliases[name])err(line,'同一道题只能标记一种题型')
   kind=aliases[name]
   return ''
  }).trim()
  if(!question||length(question)>120)err(line,'题目需 1 至 120 字')
  active={line,title:question,kind,required,values:[]}
  questions.push(active)
  if(questions.length===capacity+1)err(line,'当前草稿最多还能加入 '+capacity+' 道题')
  for(const part of parts)pushOption(part,line)
 }
 for(const q of questions){
  const {values,line}=q
  if(!q.kind)q.kind=values.length?'one':'text'
  if(q.kind==='scale')q.kind=values.length?'one':'rating'
  if(q.kind==='rank'){
   if(values.length<2||values.length>12)err(line,'请填写 2 至 12 个不重复的排序项，每项最多 80 字')
  }else if(['one','multi','dropdown'].includes(q.kind)){
   if(values.length<2)err(line,'选择题需要至少两个不同的选项')
  }else if(q.kind==='matrix'){
   if(!values.length)err(line,'请在题目下方逐行填写需要评价的项目')
  }else if(values.length&&!(q.kind==='yesno'&&values.join('|')==='是|否')){
   err(line,'此题型不需要选项，请检查下一道题是否遗漏题号')
  }
  if(q.kind==='yesno')q.options=['是','否']
  else if(q.kind==='matrix')q.factors=values
  else q.options=values
  delete q.values
 }
 if(title&&/\p{C}/u.test(title))err(1,'请删除标题中的不可见字符')
 return {questions,errors:errors.sort((a,b)=>a.line-b.line),title}
}
const toolset={one:'CircleDot',multi:'SquareCheckBig',dropdown:'ListCollapse',yesno:'ToggleLeft',text:'TextCursorInput',long:'AlignLeft',number:'Hash',date:'CalendarDays',email:'Mail',rating:'Star',nps:'Gauge',matrix:'Table2',slider:'SlidersHorizontal',rank:'ListOrdered',picture:'Shapes',signature:'NotebookPen',file:'CloudUpload'}
async function builder(def){
 let edit=params.get('edit')
 const project=edit&&params.has('project')?Number(params.get('project')):undefined
 let revision=null
 if(edit){
  const anchor=document.createElement('div')
  anchor.textContent='正在读取云端草稿…';work().replaceChildren(anchor)
  try{
   revision=await api('revisions',{action:'open',kind:edit,project,user:session.user})
   if(!anchor.isConnected)return
   def=revision.schema
   if(revision.locked&&(!revision.content||!revision.canCopy)){
    anchor.innerHTML=empty('该问卷已有答卷，不能直接编辑。','<button id="viewSnapshot">版本历史</button>')
    $('#viewSnapshot').onclick=()=>revisionHistory(edit,project)
    return
   }
  }catch(e){
   if(anchor.isConnected)anchor.innerHTML=empty(esc(e.message),'<a href="/mine?view=forms">返回问卷列表</a>')
   return
  }
 }
 const copy=params.get('copy'),templateId=templates.findIndex((_,i)=>String(i)===params.get('t'))
 const tpl=templateId>=0?(window.portalTemplate?.(templateId)||templates[templateId]):null
 const storage='cloud-builder-'+session.user+':'+(edit||copy||params.get('t')||'new')
 let nextId=1,model={title:'',intro:'',theme:'blue',questions:[]}
 const blank=(kind,title='',values=[])=>({uid:nextId++,kind,title,required:true,pageBreak:false,options:kind==='yesno'?['是','否']:kind==='picture'?['','']:values,...(kind==='picture'?{images:['','']}:{}),factors:[],minimum:0,maximum:100})
 if(copy||edit){
  const id=edit||copy
  if((!revision&&!session.forms[id]?.owner)||preset(id)||studioInfo(id).trashed)return work().innerHTML=empty('该问卷无法直接编辑，请返回问卷列表。')
  model={title:def.title+(copy?L('（副本）',' (copy)','（コピー）'):''),intro:def.intro,design:design115.clean(def.design),theme:def.theme||'blue',questions:qsOf(def).map(q=>({...blank(q.kind),...q,uid:+q.id,jumpTo:Number(q.jump?.to)||0,jumpValue:q.jump?.value,source:q.when?+q.when.id:null,value:q.when?.value}))}
 }else if(tpl){
  model.title=tpl[0]
  model.questions=window.templateQuestions(templateId).map(q=>({...blank(q.kind),...q}))
 }else model.questions.push(blank('one'))
 const settings=revision?.settings||session.forms[edit||copy]||{}
 Object.assign(model,studioRules(settings))
 let key=edit?'edit-'+edit:params.get('draft')||studioId()
 let rev='',draft,localDraft
 const owner=session.user,localNames=studioLocalNames(owner,key)
 if(edit||params.has('draft')){
  const anchor=document.createElement('div')
  anchor.textContent='正在读取云端草稿…';work().replaceChildren(anchor)
  try{
   const result=revision||await api('studio/load',{key,user:owner})
   if(!anchor.isConnected)return
   if(result.content){draft=studioClean(result.content,settings);rev=result.rev;model=draft}
   else if(!edit){
    if(!localNames.length)throw Error('这份草稿已发布或删除，请返回草稿箱查看。')
   }
  }catch(e){
   if(anchor.isConnected)anchor.innerHTML=empty(esc(e.message),'<a href="/mine?view=forms">返回问卷列表</a>')
   return
  }
 }
 function setKey(k){history.replaceState(null,'','/create?draft='+k)}
 function fork(k){
  edit=null;setKey(k)
  revision=null
  $('#revisionPanel')?.remove()
  $('#discard').hidden=false
  $('.draftRules').hidden=false
  $('#publish').hidden=false
  $('#publish').textContent='发布新版'
  toast('原版本已变化，当前草稿将另存为独立副本')
 }
 if(edit&&revision.locked){
  if(!draft)return work().innerHTML=empty('该问卷已有答卷，不能直接编辑。',`<a href="/create?copy=${edit}">复制为新版</a>`)
  key=studioId();rev='';edit=null;revision=null
  toast('已有答卷，当前草稿将另存为新版')
 }
 nextId=Math.max(0,...model.questions.flatMap(q=>[q.uid,q.source||0,q.jumpTo||0]))+1
 work().innerHTML=heading(edit?'编辑问卷':'创建问卷',`<button id="preview">${icon('Eye',16)}预览</button><button class="primary" id="publish">${icon('Send',16)}${edit?'保存修改':'发布问卷'}</button>`)+`<div class="designer">
 <div class="box palette"><div class="spread"><h3>添加题目</h3><button class="soft" id="bulkOpen">${icon('FileText',15)}批量录题</button></div><button id="openBank" class="wide soft">${icon("BookMarked",17)}常用题库</button><div class="typeGrid">${Object.entries(toolset).map(([kind,ic])=>`<button data-type="${kind}">${icon(ic,17)}${types[kind]}</button>`).join('')}</div><h4>问卷主题</h4><div class="btns">${['blue','green','purple','orange'].map((theme,i)=>`<button data-color="${theme}" aria-label="${['蓝色','青色','紫色','橘色'][i]}" style="background:${tint([0,1,3,2][i])}">${icon('Check',16)}</button>`).join('')}</div></div>
 <div class="canvas"><div class="box docHead"><div class="spread"><div class="draftMeta"><small id="saveState" role="status">${draft?'已恢复云端草稿':'编辑后自动保存至云端'}</small><button class="link" id="retryDraft" hidden>${icon('RefreshCw',14)}重试保存</button><small id="savedAt" hidden><span>上次自动保存</span> <time></time></small></div><button id="discard" class="link">清除草稿</button></div><input id="docTitle" placeholder="请输入问卷标题" value="${esc(model.title)}" maxlength="64"><textarea id="intro" maxlength="800" placeholder="问卷说明（选填）">${esc(model.intro)}</textarea></div>
 <div class="tools115"><button id="skinOpen">${icon('Image',16)}主题设计</button><button id="check116" type="button">${icon("Check",16)}发布检查</button><button id="logicOpen">${icon('ListFilter',16)}逻辑编辑器</button><button id="flowOpen" type="button">${icon('List',16)}<span data-raw>${flow117.label()}</span></button></div><div id="editList"></div><button id="more" class="wide">${icon('Plus')}继续添加题目</button></div>
 <div class="box studioProps"><h3>问卷属性</h3><div class="btns"><button id="undo">撤销</button><button id="redo">重做</button></div>
 <p id="studioCount"></p><small id="pageCount"></small><div class="btns"><button id="allReq">全部必答</button><button id="allOpt">全部选填</button></div>
 <div class="draftRules"><label for="draftMode">填写规则</label>
 <select id="draftMode" aria-describedby="modeHint">${optionsHTML([['repeat','可重复填写'],['once','仅可填写一次'],['edit','允许修改原答卷']],model.responseMode)}</select>
 <div id="draftIdentityGroup" hidden><label for="draftIdentity">识别方式</label>
 <select id="draftIdentity" aria-describedby="modeHint browserHint">${optionsHTML([['browser','本浏览器免登录'],['account','登录账号跨设备']],model.responseIdentity)}</select></div>
 <small id="modeHint"></small>
 <small id="browserHint" hidden><span>清除 Cookie、更换浏览器或设备后可再次填写。</span><span id="sharedHint">公用设备上的其他人可能查看或修改原答卷。</span><span>指定名单或限制账号填写次数时仍需登录。</span></small>
 <label class="draftResume"><input id="draftResume" type="checkbox">允许本机续填（24 小时）</label></div>
 <h4>逻辑与内容检查</h4><div id="studioAudit"></div><h4>题目导航</h4><div id="studioOutline"></div></div></div>`
 const items=model.questions
 const cloud=studioCloud(model,key,rev,fork,revision,project)
 if(revision){
  revisionPanel(edit,project,revision,cloud)
  $('#discard').hidden=revision.shared
  $('.draftRules').hidden=revision.shared
  $('#publish').hidden=!revision.canPublish
 }
 const past=[],future=[]
 let last=JSON.stringify(model),lastInput=null,lastAt=0
 const modeInput=$('#draftMode'),resumeInput=$('#draftResume'),identityInput=$('#draftIdentity')
 function showRules(){
  modeInput.value=model.responseMode
  resumeInput.checked=model.allowResume
  const browser=model.responseIdentity==='browser'
  identityInput.value=model.responseIdentity
  $('#draftIdentityGroup').hidden=model.responseMode==='repeat'
  $('#browserHint').hidden=!browser||model.responseMode==='repeat'
  $('#sharedHint').hidden=model.responseMode!=='edit'
  $('#modeHint').textContent={
   repeat:'发布后可在收集设置中限制每个账号的填写次数。',
   once:browser?'在本浏览器中只能提交一次。':'需要登录，每个账号只能提交一次。',
   edit:browser?'在本浏览器中再次提交会更新原答卷。':'需要登录，再次提交会更新原答卷。'
  }[model.responseMode]
 }
 function syncRules(mode,resume,identity){
  model.responseIdentity=identity?.value||model.responseIdentity
  model.responseMode=mode?.value||model.responseMode
  model.allowResume=resume?.checked??model.allowResume
  showRules();save()
 }
 modeInput.onchange=resumeInput.onchange=identityInput.onchange=()=>syncRules(modeInput,resumeInput,identityInput)
 showRules()
 function inspect(){
  $('#undo').disabled=!past.length;$('#redo').disabled=!future.length
  $('#studioCount').textContent=items.length+' 题 · '+items.filter(q=>q.required).length+' 必答 · '+items.reduce((n,q)=>n+!!q.source+!!q.jumpTo,0)+' 条逻辑'
  $('#pageCount').textContent=items.length?String(1+items.filter(q=>q.pageBreak).length)+' 页':''
  const issues=studioIssues(items)
  $('#studioAudit').innerHTML=issues.length?issues.map(({i,msg})=>`<button data-jump="${i}">Q${i+1} · <span>${msg}</span></button>`).join(''):'<small>检查通过</small>'
  $('#studioOutline').innerHTML=items.map((q,i)=>`<button data-jump="${i}">Q${i+1}　<span ${q.title?'data-raw':''}>${esc(q.title||types[q.kind])}</span></button>`).join('')
  $$('[data-jump]').forEach(b=>b.onclick=()=>$('#item'+items[b.dataset.jump].uid+' .editTitle').focus())
 }
 function save(){
  const now=JSON.stringify(model)
  if(last===now)return
  const el=document.activeElement
  if(!el?.matches('input:not([type=checkbox]),textarea')||lastInput!==el||Date.now()-lastAt>750)past.push(last)
  while(past.length>50||(past.length>2&&past.reduce((n,s)=>n+s.length,0)>20*1024*1024))past.shift()
  lastInput=el;lastAt=Date.now();last=now;future.length=0
  if(!edit)setKey(cloud.key)
  inspect();cloud.change(now)
 }
 function applyDoc(doc){
  items.splice(0,items.length,...doc.questions)
  Object.assign(model,{title:doc.title,intro:doc.intro,design:doc.design,theme:doc.theme},studioRules(doc))
  showRules()
  nextId=Math.max(nextId,...items.flatMap(q=>[q.uid+1,(q.source||0)+1,(q.jumpTo||0)+1]))
  $('#docTitle').value=model.title;$('#intro').value=model.intro
  theme();render()
 }
 function step(from,to){
  if(!from.length)return
  to.push(last);last=from.pop();lastInput=null
  applyDoc(JSON.parse(last));inspect();cloud.change(last)
 }
 $('#undo').onclick=()=>step(past,future)
 $('#redo').onclick=()=>step(future,past)
 builderShortcuts($('#undo').onclick,$('#redo').onclick)
 for(const [id,value] of [['allReq',true],['allOpt',false]])$('#'+id).onclick=()=>{
  if(!items.length)return
  const n=items.filter(q=>q.required!==value).length
  if(!n)return toast('题目已经全部符合')
  popup('批量修改',`<p>将把 ${n} 道题改为${value?'必答':'选填'}。可以撤销此操作。</p><button class="primary wide" id="applyReq">确认修改</button>`)
  $('#applyReq').onclick=()=>{items.forEach(q=>q.required=value);modal.close();render();save()}
 }
 $('#docTitle').oninput=e=>{model.title=e.target.value;save()}
 $('#intro').oninput=e=>{model.intro=e.target.value;save()}
 $('#discard').onclick=()=>{
  popup('放弃草稿','<p>将删除当前云端草稿，已发布问卷不受影响。</p><button class="primary wide" id="discardNow">确认放弃</button>')
  $('#discardNow').onclick=async e=>{
   const btn=e.currentTarget;btn.disabled=true
   try{
    if(!await cloud.flush())throw Error('暂时无法同步，请稍后重试')
    if(cloud.rev)await api('studio/discard',{user:owner,key:cloud.key,rev:cloud.rev})
    cloud.clean();navigate('/mine?view=forms')
   }catch(err){btn.disabled=false;errorText(err)}
  }
 }
 let bulkText=''
 $('#bulkOpen').onclick=()=>{
  const placeholder=untouched()
  const kept=placeholder?0:items.length
  const capacity=30-kept
  if(!capacity)return toast('已达到 30 题上限，请先整理现有题目')
  popup('批量录题',`<p class="bulkHint">从 Word 或纯文本复制题目，粘贴后可预览。${kept?'保留现有 '+kept+' 题，最多再追加 '+capacity+' 题。':'最多一次导入 30 题。'}</p>
   <details class="bulkGuide"><summary>查看格式说明</summary>
   <p>每题用 1.、一、或第 1 题开头。选项每行一项，可加 A.、B.。问卷标题可在首行写成“问卷标题：活动反馈”。</p>
   <p>题目可标记【单选】【多选】【下拉】【判断】【填空】【简答】【数字】【日期】【邮箱】【评分】【推荐度】【矩阵】。默认必答，添加【选填】即可修改。未标记时，有选项识别为单选，无选项识别为填空。</p>
   <p>【量表】无选项时为五星评分，有自定义选项时按单选保留原文。【矩阵】每行写一项评价内容，采用五级同意度。数字题默认范围 0 至 100，导入后可调整。</p></details>
   <p class="hint">也支持【排序】【滑块】【签名】【附件】。图片选择请在编辑器中添加。</p>
   <div class="bulkGrid"><section><div class="spread"><b>题目文本</b><div class="btns"><button class="link" id="bulkSample">插入示例</button><button class="plain" id="bulkClear">清空</button></div></div>
   <textarea id="bulkText" aria-label="题目文本" spellcheck="false" placeholder="1. 本次服务是否满足您的需求？【单选】&#10;A. 是&#10;B. 否&#10;&#10;2. 您有哪些建议？【简答】【选填】"></textarea></section>
   <section><div class="spread"><b>实时预览</b><small id="bulkCount"></small></div>
   <div id="bulkPreview"></div></section></div>
   <div class="bulkFoot"><div id="bulkNotice" aria-live="polite"></div><div class="btns"><button id="bulkCancel">取消</button><button class="primary" id="bulkAdd">追加题目</button></div></div>`)
  modal.className='detailDialog bulkDialog'
  modal.scrollTop=0
  const input=$('#bulkText'),preview=$('#bulkPreview'),notice=$('#bulkNotice'),button=$('#bulkAdd')
  input.value=bulkText
  function update(){
   bulkText=input.value
   const {questions,errors,title}=parseBulkQuestions(bulkText,capacity)
   const valid=questions.length&&!errors.length
   $('#bulkCount').textContent=questions.length+' / '+capacity+' 题'
   button.disabled=!valid
   button.textContent=valid?(kept?'追加 ':'导入 ')+questions.length+' 题':'导入题目'
   notice.textContent=errors.length?'请先修正 '+errors.length+' 处错误':title&&model.title.trim()?'已有问卷标题将保留':kept?'仅追加，不会覆盖原题':'导入后可继续编辑'
   notice.classList.toggle('bulkBad',!!errors.length)
   if(errors.length){
    preview.innerHTML=errors.slice(0,30).map(e=>`<button class="bulkIssue" data-line="${e.line}"><span>第 ${e.line} 行</span>　<span>${esc(e.msg)}</span></button>`).join('')
    preview.querySelectorAll('button').forEach(b=>b.onclick=()=>{
     const lines=input.value.split('\n'),i=Number(b.dataset.line)-1
     const start=lines.slice(0,i).reduce((n,s)=>n+s.length+1,0)
     input.focus();input.setSelectionRange(start,start+(lines[i]||'').length)
     input.scrollTop=Math.max(0,(i-2)*parseFloat(getComputedStyle(input).lineHeight))
    })
   }else if(valid){
    preview.innerHTML=(title?`<h3 data-raw>${esc(model.title.trim()||title)}</h3>`:'')+questions.map((q,i)=>questionMarkup({...q,id:String(kept+i+1),minimum:0,maximum:100})).join('')
    questions.forEach((q,i)=>window.fill111?.mount(preview.querySelector('#q'+(kept+i+1)),q,null))
   }else preview.innerHTML=`<div class="bulkEmpty">${icon('FileText',35)}<p>粘贴后在此核对题型和选项</p></div>`
  }
  input.oninput=update
  $('#bulkSample').onclick=()=>{
   const example=isJapanese()?`1. このイベントを何で知りましたか？【単一選択】
A. 友人の紹介
B. SNS
C. その他

2. 役に立った内容を教えてください。【複数選択】
基調講演
ワークショップ
意見交換

3. イベントの満足度を教えてください。【評価】

4. 各項目にどの程度同意しますか？【マトリクス】
進行がスムーズだった
役に立つ知識が得られた

5. ほかにご意見があればご記入ください。【長文】【任意】`:isEnglish()?`1. How did you hear about this event? [Single]
A. A friend
B. Social media
C. Other

2. Which sessions helped you most? [Multiple]
Keynote
Hands-on workshop
Discussion

3. How would you rate the event? [Rating]

4. How much do you agree with each statement? [Matrix]
The event was well organized.
I learned useful skills.

5. Any other comments? [Paragraph] [Optional]`:`1. 您是通过什么渠道了解本次活动的？【单选】
A. 朋友推荐
B. 社交平台
C. 其他

2. 哪些环节对您最有帮助？【多选】
主题演讲
实践练习
交流答疑

3. 请为本次活动打分【量表】

4. 您认同以下说法吗？【矩阵】
活动安排合理
课程内容实用

5. 您还有哪些建议？【简答】【选填】`
   input.value=(input.value.trim()?input.value+'\n\n':'')+example
   update();input.focus();input.scrollTop=input.scrollHeight
  }
  $('#bulkClear').onclick=()=>{input.value='';update();input.focus()}
  $('#bulkCancel').onclick=()=>modal.close()
  button.onclick=()=>{
   const {questions,errors,title}=parseBulkQuestions(input.value,capacity)
   if(errors.length||!questions.length)return update()
   const incoming=questions.map(q=>({...blank(q.kind,q.title,q.options),factors:q.factors||[],required:q.required}))
   if(!model.title.trim()&&title)$('#docTitle').value=model.title=title
   if(placeholder)items.pop()
   items.push(...incoming)
   bulkText='';modal.close();render();save()
   $('#item'+incoming[0].uid).scrollIntoView({block:'center'})
   toast('已导入 '+incoming.length+' 道题')
  }
  update();input.focus()
 }
 $('#skinOpen').onclick=()=>design115.theme(model,()=>{theme();save()})
 $('#check116').onclick=()=>quality116.open(items)
 $('#logicOpen').onclick=()=>design115.logic(items,()=>{render();save()})
 $('#flowOpen').onclick=()=>flow117.open(items,()=>$('#logicOpen').click())
 function theme(){
  const head=$('.docHead')
  head.querySelector('.cover115')?.remove()
  if(model.design?.cover)head.insertAdjacentHTML('afterbegin','<img class="cover115" alt="" src="'+esc(model.design.cover)+'">')
  $('#skinOpen').style.borderColor=model.design?.accent||''
  $('.canvas').className='canvas theme-'+model.theme
  $$('[data-color]').forEach(b=>b.classList.toggle('picked',b.dataset.color===model.theme))
 }
 theme()
 $$('[data-color]').forEach(b=>b.onclick=()=>{model.theme=b.dataset.color;if(model.design)model.design.accent='';theme();save()})
 function untouched(){
  const q=items[0]
  return !edit&&!copy&&!tpl&&items.length===1&&q.kind==='one'&&!q.title&&!q.options.length&&!q.factors.length&&q.required&&!q.source&&q.uid===1
 }
 $('#openBank').onclick=()=>builderBank(q=>{
  if(items.length>=30)return toast('最多添加 30 道题')
  if(builderTotal([...items,q])>builderTotalMax)return toast('图片总量超过 3 MB，请删除部分图片')
  modal.close()
  if(untouched())items.pop()
  add({...blank(q.kind),...q})
 })
 function move(from,to){
  if(from===to||to<0||to>=items.length)return
  const [moving]=items.splice(from,1)
  items.splice(to,0,moving)
  render();save()
  $('#item'+moving.uid+' [draggable]').focus({preventScroll:true})
 }
 function add(q,index=items.length){
  if(items.length>=30)return toast('最多添加 30 道题')
  if(q.kind==='picture'&&builderTotal([...items,q])>builderTotalMax)return toast('图片总量超过 3 MB，请删除部分图片')
  items.splice(index,0,q);render();save()
  const card=$('#item'+q.uid);card.scrollIntoView({block:'center'});card.querySelector('.editTitle').focus({preventScroll:true})
 }
 function addType(kind){
  if(untouched())items.pop()
  add(blank(kind))
 }
 $$('[data-type]').forEach(b=>b.onclick=()=>addType(b.dataset.type))
 $('#more').onclick=()=>{popup('选择题型',`<div class="typeGrid">${$('.typeGrid').innerHTML}</div>`);$$('dialog [data-type]').forEach(b=>b.onclick=()=>{modal.close();addType(b.dataset.type)})}
 function render(){
  if(items.length)items[0].pageBreak=false
  let pageNo=1
  $('#editList').innerHTML=items.map((q,i)=>{
   const values=q.kind==='matrix'?q.factors:q.options
   return `${q.pageBreak?`<div class="breakRule">${icon("SeparatorHorizontal",18)}<span>第 ${++pageNo} 页</span></div>`:""}<section class="box editCard" id="item${q.uid}"><div class="spread"><div class="btns"><b draggable="true" tabindex="0" title="拖动题号调整顺序">${icon("GripVertical",16)}Q${i+1}</b>
   <select class="changeType" aria-label="题型">${optionsHTML(Object.keys(toolset).map(k=>[k,types[k]]),q.kind)}</select></div>
   <div class="btns">${[['up','ArrowUp','上移'],['down','ArrowDown','下移'],['copy','Copy','复制'],['delete','Trash2','删除']].map(([a,ic,t])=>`<button data-act="${a}" title="${t}" aria-label="${t}" class="plain">${icon(ic,16)}</button>`).join('')}</div></div>
   <input class="editTitle" placeholder="请输入题目" maxlength="120" value="${esc(q.title)}">
   ${q.kind==='picture'?builderPicture(q):['one','multi','dropdown','matrix','rank'].includes(q.kind)?`<textarea class="editOpts" placeholder="${q.kind==='rank'?'每行一个排序项，共 2 至 12 项':q.kind==='matrix'?'请输入矩阵评价项目，每行一项，均为五级量表':'选项每行一个，至少填写两个'}">${esc(values.join('\n'))}</textarea>`:q.kind==='number'?`<div class="btns"><label>最小值<input type="number" value="${q.minimum}" class="lo"></label><label>最大值<input type="number" value="${q.maximum}" class="hi"></label></div>`:`<p class="hint">${({slider:'滑动选择 0 至 100 的整数',file:'填写者可上传附件',signature:'填写者可手写签名',yesno:'是 / 否',rating:'1 — 5 星',nps:'0 — 10 分',date:'年 / 月 / 日',email:'校验邮箱格式',long:'最多 2000 字',text:'最多 500 字'})[q.kind]}</p>`}
   <div class="btns editBottom"><label><input type="checkbox" ${q.required?'checked':''}> 必答</label>${i?`<label><input class="pageBreak" type="checkbox" ${q.pageBreak?"checked":""}> 从此题分页</label>`:""}<button class="saveBank link">${icon("BookMarked",15)}存入题库</button>${q.jumpTo?`<span class="flowTag" data-raw>${design115.validJump(q,i,items)?esc(q.jumpValue)+' → Q'+(items.findIndex(x=>x.uid===q.jumpTo)+1):'条件失效，请重选'}</span>`:''}<div class="rules"></div></div></section>`
  }).join('')
  let dragging=null
  items.forEach((q,i)=>{
   const card=$('#item'+q.uid),el=s=>card.querySelector(s)
   const handle=el('[draggable]')
   builderTouch(handle,i,move)
   handle.onkeydown=e=>{
    if(!['ArrowUp','ArrowDown'].includes(e.key))return
    e.preventDefault();move(i,i+(e.key==='ArrowUp'?-1:1))
   }
   if(q.kind==='picture')builderBindPicture(q,card,items,render,save)
   if(i)el('.pageBreak').onchange=e=>{
    q.pageBreak=e.target.checked;render();save()
    $('#item'+q.uid+' .pageBreak').focus({preventScroll:true})
   }
   el('.saveBank').onclick=e=>builderSaveQuestion(q,e.currentTarget)
   el('[draggable]').ondragstart=e=>{dragging=i;e.dataTransfer.setData('text/plain',String(i));e.dataTransfer.effectAllowed='move'}
   el('[draggable]').ondragend=()=>{dragging=null;$$('.dropHere').forEach(c=>c.classList.remove('dropHere'))}
   card.ondragover=e=>{if(dragging!==null){e.preventDefault();card.classList.add('dropHere')}}
   card.ondragleave=e=>{if(!card.contains(e.relatedTarget))card.classList.remove('dropHere')}
   card.ondrop=e=>{
    if(dragging===null)return
    e.preventDefault();card.classList.remove('dropHere');move(dragging,i);dragging=null
   }
   el('.changeType').onchange=e=>{
    const kind=e.target.value
    if(kind==='picture'&&q.options.length>8){
     e.target.value=q.kind;return toast('请为 2 至 8 张图片填写不同的选项名称')
    }
    if(q.kind==='picture'){delete q.images;q.options=q.options.filter(Boolean)}
    if(q.kind==='yesno')q.options=[]
    if(kind==='yesno')q.options=['是','否']
    if(kind==='picture'){
     while(q.options.length<2)q.options.push('')
     q.images=q.options.map(()=>'')
    }
    q.kind=kind;q.jumpTo=0;q.jumpValue=''
    render();save()
   }
   el('.editTitle').oninput=e=>{q.title=e.target.value;save()}
   el('[type=checkbox]').onchange=e=>{q.required=e.target.checked;save()}
   if(el('.editOpts'))el('.editOpts').oninput=e=>{q[q.kind==='matrix'?'factors':'options']=e.target.value.split('\n').map(x=>x.trim()).filter(Boolean);save();rules()}
   if(el('.lo'))for(let [s,key] of [['.lo','minimum'],['.hi','maximum']])el(s).oninput=e=>{q[key]=Number(e.target.value);save()}
   card.querySelectorAll('[data-act]').forEach(b=>b.onclick=()=>{
    const action=b.dataset.act
    if(action==='copy')return add({...structuredClone(q),jumpTo:0,jumpValue:'',pageBreak:false,uid:nextId++},i+1)
    if(action==='delete')items.splice(i,1)
    else return move(i,action==='up'?i-1:i+1)
    render();save()
   })
  })
  rules()
  $$('.editTitle,.editOpts,.picRow input[type=text]').forEach(el=>el.onchange=rules)
 }
 function rules(){
  items.forEach((q,i)=>{
   const prev=items.slice(0,i).filter(x=>['one','multi','dropdown','yesno','picture'].includes(x.kind))
   const area=$('#item'+q.uid+' .rules'),src=prev.find(x=>x.uid===q.source)
   if(!prev.length&&!q.source){area.innerHTML='';return}
   area.innerHTML=`<select aria-label="显示条件">${optionsHTML([['','始终显示'],...prev.map(x=>[x.uid,'当 Q'+(items.indexOf(x)+1)+' 选择']),...(q.source&&!src?[[q.source,'条件失效，请重选']]:[])],q.source)}</select>
   ${src?`<select aria-label="触发选项">${optionsHTML([['','选择触发项']],q.value)+editorRawOptions(src.options.map(v=>[v,v]),q.value)}</select>`:''}`
   area.firstElementChild.onchange=e=>{q.source=Number(e.target.value);q.value='';save();rules()}
   if(src)area.lastElementChild.onchange=e=>{q.value=e.target.value;save()}
  })
 }
 function payload(){
  if($('.picUpload:disabled'))throw Error('正在处理图片，请稍候')
  if(!model.title.trim()||!items.length)throw Error('请填写标题，并至少添加一道题')
  if(builderTotal(items)+builderImageSize(model.design?.cover)>builderTotalMax)throw Error('问卷图片合计不能超过 3 MB')
  const issue=studioIssues(items)[0]
  if(issue)throw Error('第 '+(issue.i+1)+' 题 · '+issue.msg)
  const questions=items.map((q,i)=>{
   let entry={...q,id:String(i+1)}
   delete entry.when
   delete entry.jump
   if(q.jumpTo)entry.jump={value:q.jumpValue,to:String(items.findIndex(x=>x.uid===q.jumpTo)+1)}
   if(!q.title.trim())throw Error('请填写第 '+(i+1)+' 题标题')
   if(q.source){
    const idx=items.findIndex(x=>x.uid===q.source)
    if(idx<0||idx>=i||!items[idx].options.includes(q.value))throw Error('请检查第 '+(i+1)+' 题的显示条件')
    entry.when={id:String(idx+1),value:q.value}
   }
   return entry
  })
  return {...model,questions,edit}
 }
 $('#preview').onclick=()=>{try{studioPreview(payload())}catch(e){toast(e.message)}}
 $('#publish').onclick=()=>{
  try{payload()}catch(e){return toast(e.message)}
  const f=revision?.settings||session.forms[edit]||{}
  const checks=[[items.length,L('道题','questions','問')],[items.filter(q=>q.required!==false).length,L('必答','required','必須')],[items.reduce((n,q)=>n+!!q.source+!!q.jumpTo,0),L('条显示条件','display rules','表示条件')]]
  popup('发布前确认',`<div class="publish112"><b data-raw>${esc(model.title)}</b><div>${checks.map(([n,label])=>`<span>${icon('Check',15)}${n} ${label}</span>`).join('')}</div></div>
  ${quality116.list(items)}<form id="publishForm">
   ${revision?.shared?'<p class="hint">仅发布问卷内容，收集设置由所有者管理。</p>':`
   ${typeof scheduleFields==='function'?scheduleFields({...f,responseMode:model.responseMode,responseIdentity:model.responseIdentity,allowResume:model.allowResume}):''}
   <label>截止时间（北京时间，留空不限）<input type="datetime-local" name="deadline" value="${esc(f.deadline||'')}"></label>
   <label>在线答卷上限（0 表示不限）<input type="number" name="quota" min="0" max="1000000" value="${f.quota||0}" required></label>`}
   <button class="primary wide" id="commitPublish">${edit?'确认保存修改':'确认发布'}</button>
  </form>`)
  quality116.bind(items)
  const publishForm=$('#publishForm')
  const mode=publishForm.elements.responseMode,resume=publishForm.elements.allowResume
  const identity=publishForm.elements.responseIdentity
  const updateRules=()=>syncRules(mode,resume,identity)
  identity?.addEventListener('change',updateRules)
  mode?.addEventListener('change',updateRules)
  resume?.addEventListener('change',updateRules)
  publishForm.onsubmit=async e=>{
   updateRules()
   e.preventDefault()
   const form=e.currentTarget,button=$('#commitPublish'),editing=edit
   button.disabled=true
   try{
    const schedule=!revision?.shared&&typeof readSchedule==='function'?readSchedule(form):{}
    const publishSettings=revision?.shared?undefined:{quota:+form.elements.quota.value,deadline:form.elements.deadline.value}
    if(!await cloud.flush())throw Error('云端同步失败，请稍后重试')
    if(cloud.disposed||!modal.open||!button.isConnected)return
    if(editing!==edit)throw Error('草稿版本已变化，请返回检查副本后重新发布')
    const draft=cloud.rev?{key:cloud.key,rev:cloud.rev}:undefined
    const editVersion=revision?.editVersion||''
    const r=await api('create',{...payload(),studioUser:owner,editVersion,project:edit?project:undefined,draft,publishSettings,...schedule})
    cloud.clean()
    if(!cloud.disposed)navigate(revision?.shared?'/mine?view=teams&project='+project:'/mine?view=forms&new='+r.kind)
   }catch(err){errorText(err);button.disabled=false}
  }
 }
 render();inspect()
 if((draft&&!rev)||(!params.has('draft')&&(tpl||copy)&&!edit)){setKey(key);cloud.change(last)}
 for(const name of [...localNames,...(!params.has('draft')?[storage]:[])]){
  let originalBackup
  try{
   originalBackup=localStorage.getItem(name)
   localDraft=studioClean(JSON.parse(originalBackup),settings)
   if(draft&&rev&&JSON.stringify(localDraft)===JSON.stringify(draft)){
    if(localStorage.getItem(name)===originalBackup)localStorage.removeItem(name)
    continue
   }
  }catch{continue}
  popup('发现本机草稿',`<p><b ${localDraft.title?'data-raw':''}>${esc(localDraft.title||'未命名问卷')}</b>　共 ${localDraft.questions.length} 题。导入后保存为独立副本，原云端草稿不受影响。</p><div class="btns"><button id="skipDraft">暂不导入</button><button class="primary" id="importDraft">导入为新副本</button></div>`)
  $('#skipDraft').onclick=()=>modal.close()
  $('#importDraft').onclick=async e=>{
   const btn=e.currentTarget;btn.disabled=true
   try{
    const id=studioId()
    await api('studio/save',{user:owner,key:id,rev:'',content:localDraft})
    if(localStorage.getItem(name)===originalBackup)localStorage.removeItem(name)
    if(!cloud.disposed)navigate('/create?draft='+id)
   }catch(err){errorText(err);btn.disabled=false}
  }
  break
 }
}
