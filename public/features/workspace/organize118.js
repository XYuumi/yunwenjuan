'use strict';
const organize118=(()=>{
 const phrases={
  manage:'管理分类|管理分類|Categories|分類を管理|분류 관리|Catégories|Categorías',
  batch:'批量整理|批次整理|Organize|一括整理|일괄 정리|Organiser|Organizar',
  done:'退出批量|退出批次|Done|終了|완료|Terminer|Listo',
  all:'全选|全選|Select all|すべて選択|전체 선택|Tout sélectionner|Seleccionar todo',
  move:'移动到文件夹|移至資料夾|Move to folder|フォルダに移動|폴더 이동|Déplacer|Mover a carpeta',
  add:'添加标签|新增標籤|Add tags|タグを追加|태그 추가|Ajouter des étiquettes|Añadir etiquetas',
  remove:'移除标签|移除標籤|Remove tags|タグを外す|태그 제거|Retirer les étiquettes|Quitar etiquetas',
  pin:'置顶|置頂|Pin|固定|고정|Épingler|Fijar',
  unpin:'取消置顶|取消置頂|Unpin|固定解除|고정 해제|Désépingler|Desfijar',
  folder:'文件夹|資料夾|Folder|フォルダ|폴더|Dossier|Carpeta',
  tags:'标签|標籤|Tag|タグ|태그|Étiquette|Etiqueta',
  create:'新建|新增|Create|作成|만들기|Créer|Crear',
  rename:'重命名|重新命名|Rename|名前を変更|이름 변경|Renommer|Renombrar',
  delete:'删除|刪除|Delete|削除|삭제|Supprimer|Eliminar',
  apply:'确认|確認|Confirm|確認|확인|Confirmer|Confirmar',
  selected:'已选择|已選擇|Selected|選択済み|선택됨|Sélection|Selección',
  saved:'整理完成|整理完成|Saved|整理しました|저장됨|Enregistré|Guardado',
  hint:'填写或选择文件夹，留空移至未分类。|輸入或選擇資料夾，留空移至未分類。|Enter or choose a folder. Leave blank to unfile.|空欄で未分類に移します。|비워 두면 미분류로 이동합니다.|Champ vide pour retirer du dossier.|Deja en blanco para quitar de la carpeta.',
  limit:'用逗号分隔，每份问卷最多 8 个标签。|用逗號分隔，每份問卷最多 8 個標籤。|Comma-separated, up to 8 tags per survey.|カンマ区切りで最大8件。|쉼표로 구분하여 설문당 최대 8개.|Séparez par des virgules, 8 par enquête.|Separa con comas, máximo 8 por encuesta.',
  confirm:'只移除分类，问卷和答卷均保留。|只移除分類，問卷和答卷均保留。|All surveys and responses will be kept.|アンケートと回答は保持されます。|설문과 응답은 유지됩니다.|Les enquêtes et réponses seront conservées.|Las encuestas y respuestas se conservan.',
  empty:'暂无分类|暫無分類|No categories yet|分類がありません|분류 없음|Aucune catégorie|Sin categorías',
  search:'搜索问卷、文件夹或标签|搜尋問卷、資料夾或標籤|Search surveys, folders or tags|アンケート・フォルダ・タグを検索|설문, 폴더 또는 태그 검색|Enquêtes, dossiers, étiquettes|Encuestas, carpetas o etiquetas',
  cap:'每次最多 500 份|每次最多 500 份|Maximum 500 per batch|一度に500件まで|최대 500개|500 maximum|Máximo 500',
  duplicate:'名称已存在|名稱已存在|Name already exists|同名の項目があります|이미 있는 이름입니다|Nom déjà utilisé|Nombre ya utilizado'
 }
 const t=k=>phrases[k].split('|')[Math.max(0,['zh-CN','zh-TW','en-US','ja-JP','ko-KR','fr-FR','es-ES'].indexOf(document.documentElement.lang))]
 const names=field=>session.studio?.labels?.[field]||studioValues(field)
 const normalize=v=>v.normalize('NFKC').trim().toLowerCase()
 function match(k,q){
  const f=session.forms[k],m=studioInfo(k)
  return !q||[k,f.title,f.author||'',m.folder,...m.tags.map(v=>'#'+v)].some(v=>normalize(v).includes(normalize(q)))
 }
 function mount(refresh){
  const tools=$('.studioTools'),user=session.user
  const input=$('.search input')
  input.placeholder=t('search');input.setAttribute('aria-label',t('search'))
  tools.querySelector('#studioCards').insertAdjacentHTML('beforebegin',`<button id="orgManage">${t('manage')}</button><button id="orgBatch" aria-expanded="false" aria-controls="orgBar">${t('batch')}</button>`)
  const actions=['move','add','remove','pin','unpin']
  const actionButton=action=>`<button disabled data-org-action="${action}" id="org${action[0].toUpperCase()+action.slice(1)}">${t(action)}</button>`
  tools.insertAdjacentHTML('afterend',`<div id="orgBar" hidden><label><input id="orgAll" type="checkbox">${t('all')}</label><output data-raw aria-live="polite"></output>${actions.map(actionButton).join('')}</div>`)
  const bar=$('#orgBar'),toggle=$('#orgBatch'),all=$('#orgAll'),picks=new Set()
  let visible=[]
  const fields={folder:$('#studioFolder'),tags:$('#studioTag')}
  function syncFilters(){
   for(const [key,select] of Object.entries(fields)){
    const folder=key==='folder',value=select.value
    select.innerHTML=optionsHTML(folder?[['','全部文件夹'],[':','未分类']]:[['','全部标签']])+editorRawOptions(names(key).map(v=>[folder?':'+v:v,v]))
    if([...select.options].some(opt=>opt.value===value))select.value=value
   }
  }
  syncFilters()
  function update(){
   all.disabled=!visible.length
   all.checked=!!picks.size&&picks.size===visible.length
   all.indeterminate=!!picks.size&&!all.checked
   bar.querySelector('output').textContent=picks.size+' / '+visible.length+(picks.size>500?' · '+t('cap'):'')
   bar.querySelectorAll('button').forEach(b=>b.disabled=!picks.size||picks.size>500)
  }
  function rows(keys){
   visible=keys
   const allowed=new Set(keys)
   for(const k of picks)if(!allowed.has(k))picks.delete(k)
   if(bar.hidden)return
   $$('#formList .formRow').forEach((row,i)=>{
    const k=keys[i]
    const box=document.createElement('input')
    box.type='checkbox';box.className='orgPick';box.value=k;box.checked=picks.has(k)
    box.setAttribute('aria-label',session.forms[k].title)
    box.onchange=()=>{if(box.checked)picks.add(k);else picks.delete(k);update()}
    row.prepend(box)
   })
   update()
  }
  all.onchange=()=>{
   picks.clear()
   $$('#formList .orgPick').forEach(el=>{el.checked=all.checked;if(el.checked)picks.add(el.value)})
   update()
  }
  function mode(active){
   bar.hidden=!active
   toggle.setAttribute('aria-expanded',String(active))
   toggle.textContent=active?t('done'):t('batch')
   picks.clear()
  }
  toggle.onclick=()=>{mode(bar.hidden);refresh()}
  function form(action,field,old=''){
   const kinds=[...picks],batch=actions.includes(action),tag=field==='tags',multi=batch&&tag
   const control=!['pin','unpin','delete'].includes(action)
   const options=multi&&action==='remove'?[...new Set(kinds.flatMap(k=>studioInfo(k).tags))]:names(field)
   const note=action==='delete'?t('confirm'):multi?t('limit'):action==='move'?t('hint'):''
   popup(t(action),`<form id="orgForm">
    ${batch?`<p>${t('selected')} · ${kinds.length}</p>`:''}
    ${old?`<strong data-raw>${esc(old)}</strong>`:''}
    ${control?`<label>${t(field)}<input id="orgValue" maxlength="${multi?150:tag?12:24}" autocomplete="off" value="${esc(action==='rename'?old:'')}" ${action==='move'?'':'required'}></label>`:''}
    ${note?`<p class="hint">${note}</p>`:''}
    ${batch&&control?`<div class="orgChoices">${options.map((value,i)=>`<button type="button" data-org-option="${i}" data-raw>${esc(value)}</button>`).join('')}</div>`:''}
    <button id="orgApply" class="primary wide">${t('apply')}</button></form>`)
   const el=$('#orgForm'),value=$('#orgValue'),apply=$('#orgApply')
   const tags=()=>value.value.split(/[,，、]/).map(v=>v.trim()).filter(Boolean)
   el.querySelectorAll('[data-org-option]').forEach(b=>b.onclick=()=>{
    const v=options[Number(b.dataset.orgOption)]
    if(!multi)value.value=v
    else{
     const prev=tags()
     value.value=(prev.includes(v)?prev.filter(n=>n!==v):prev.concat(v)).join('，')
    }
    value.focus()
   })
   el.onsubmit=async e=>{
    e.preventDefault()
    if(apply.disabled)return
    apply.disabled=true
    try{
     const payload={action,user,...(batch?{kinds}:{field,old})}
     if(control){
      if(multi)payload.values=tags()
      else payload.value=value.value.trim()
     }
     const result=await api('organize',payload)
     if(!bar.isConnected||session.user!==user)return
     Object.assign(session.studio,result)
     syncFilters()
     if(batch)mode(false)
     refresh()
     if(el.isConnected&&modal.open){
      if(batch)modal.close()
      else manage(field)
     }
     toast(t('saved'))
    }catch(err){
     if(el.isConnected&&modal.open)errorText(err.message==='名称已存在'?Error(t('duplicate')):err)
    }finally{apply.disabled=false}
   }
   value?.focus()
  }
  bar.querySelectorAll('button').forEach(b=>b.onclick=()=>{
   const act=b.dataset.orgAction
   form(act,act==='move'?'folder':'tags')
  })
  function manage(field='folder'){
   const values=names(field),counts=new Map(values.map(v=>[v,0]))
   Object.values(session.studio.items).forEach(m=>{
    for(const name of field==='tags'?m.tags:[m.folder])counts.set(name,(counts.get(name)||0)+1)
   })
   popup(t('manage'),`<div id="orgManager"><div class="btns">${['folder','tags'].map(k=>`<button data-org-field="${k}" class="${field===k?'soft':''}" aria-pressed="${field===k}">${t(k)}</button>`).join('')}
    <button id="orgCreate" class="primary">${icon('Plus',16)}${t('create')}</button></div>
    ${values.map((v,i)=>`<div class="orgLine"><b data-raw>${esc(v)} <small>· ${counts.get(v)}</small></b>
     <button data-org-rename="${i}">${t('rename')}</button><button data-org-delete="${i}">${t('delete')}</button></div>`).join('')||`<p class="hint">${t('empty')}</p>`}</div>`)
   $$('[data-org-field]').forEach(b=>b.onclick=()=>manage(b.dataset.orgField))
   $('#orgCreate').onclick=()=>form('create',field)
   $$('[data-org-rename]').forEach(b=>b.onclick=()=>form('rename',field,values[+b.dataset.orgRename]))
   $$('[data-org-delete]').forEach(b=>b.onclick=()=>form('delete',field,values[+b.dataset.orgDelete]))
  }
  $('#orgManage').onclick=()=>manage()
  return {rows}
 }
 return {mount,match,names}
})()
