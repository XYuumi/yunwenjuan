'use strict'
// Selection is transient. Only changes to the ordered question list enter draft history.
const editor119=(()=>{
 const labels={
  select:'选择题目|選擇題目|Select question|質問を選択|질문 선택|Sélectionner|Seleccionar',
  all:'全选|全選|Select all|すべて選択|전체 선택|Tout sélectionner|Seleccionar todo',
  clear:'取消选择|取消選擇|Clear selection|選択解除|선택 해제|Désélectionner|Desmarcar',
  edit:'批量编辑|批次編輯|Bulk edit|一括編集|일괄 편집|Modifier en lot|Editar en lote',
  keys:'快捷键|快速鍵|Shortcuts|ショートカット|단축키|Raccourcis|Atajos',
  help:'聚焦题号后可使用快捷键。拖动题号可移动选中的题目，也可以拖入新题型。|聚焦題號後可使用快速鍵。拖曳題號可移動選取的題目，也可以拖入新題型。|Focus a question number to use shortcuts. Drag the number to move the selection, or drag in a new question type.|番号にフォーカスして操作します。番号をドラッグして選択した質問を移動したり、新しい種類を追加できます。|문항 번호에 초점을 맞춰 단축키를 사용하세요. 번호를 끌어 선택 항목을 옮기거나 새 유형을 끌어 넣으세요.|Placez le focus sur un numéro. Faites glisser le numéro pour déplacer la sélection ou glissez un type pour l’ajouter.|Enfoca un número para usar los atajos. Arrástralo para mover la selección o arrastra un tipo para añadirlo.',
  insert:'在下方插入|在下方插入|Insert below|下に挿入|아래에 삽입|Insérer après|Insertar debajo',
  move:'移动|移動|Move|移動|이동|Déplacer|Mover',
  before:'移到此题之前|移到此題之前|Move before|この質問の前へ|이 질문 앞으로|Déplacer avant|Mover antes de',
  end:'末尾|末尾|End|末尾|맨 끝|Fin|Final',
  warning:'题目顺序或引用有误，请检查逻辑。可撤销本次操作。|題目順序或引用有誤，請檢查邏輯。可復原本次操作。|Check the order and rule references. You can undo this change.|順序と参照を確認してください。操作は元に戻せます。|순서와 규칙 참조를 확인하세요. 실행 취소할 수 있습니다.|Vérifiez l’ordre et les références. Vous pouvez annuler cette action.|Revisa el orden y las referencias. Puedes deshacer este cambio.',
  remove:'删除所选题目？|刪除所選題目？|Delete selected questions?|選択した質問を削除しますか？|선택한 질문을 삭제할까요?|Supprimer la sélection ?|¿Eliminar la selección?',
  linked:'以下题目的逻辑会失效|以下題目的邏輯會失效|Rules affected by deletion|削除で無効になるルール|삭제 시 영향을 받는 규칙|Règles affectées|Reglas afectadas',
  bank:'插入所选题目|插入所選題目|Insert selected|選択した質問を挿入|선택 항목 삽입|Insérer la sélection|Insertar selección'
 }
 function t(key){
  const lang=['zh-CN','zh-TW','en-US','ja-JP','ko-KR','fr-FR','es-ES'].indexOf(document.documentElement.lang)
  return labels[key].split('|')[Math.max(0,lang)]
 }
 function init({items,blank,untouched,render,save,cover,uid}){
  const list=$('#editList'),selected=new Set()
  const card=q=>$('#item'+q.uid)
  const chosen=()=>items.filter(q=>selected.has(q.uid))
  let drag=null
  list.insertAdjacentHTML('beforebegin',`<div class="bar119">
   <button id="all119" class="link" data-raw></button>
   <button id="edit119" class="soft" data-raw aria-live="polite"></button>
   <button id="keys119" class="link" data-raw>${t('keys')}</button></div>`)
  function sync(){
   for(const id of selected)if(!items.some(q=>q.uid===id))selected.delete(id)
   items.forEach(q=>{
    card(q).classList.toggle('selected119',selected.has(q.uid))
    card(q).querySelector('.pick119').setAttribute('aria-pressed',selected.has(q.uid))
   })
   $('#all119').textContent=t(selected.size?'clear':'all')
   $('#all119').disabled=!items.length
   $('#edit119').disabled=!selected.size
   $('#edit119').textContent=t('edit')+' · '+selected.size
  }
  function toggle(q){
   if(selected.has(q.uid))selected.delete(q.uid)
   else selected.add(q.uid)
   sync()
  }
  function commit(focus,title=false){
   render();save()
   if(focus){
    const target=card(focus).querySelector(title?'.editTitle':'[draggable]')
    target.scrollIntoView({block:'nearest'});target.focus({preventScroll:true})
   }
   if(items.some((q,i)=>q.jumpTo&&!design115.validJump(q,i,items)||!logic119.valid(q,i,items)))toast(t('warning'))
  }
  function insert(group,index,replace=false){
   const placeholder=replace&&untouched()
   if(items.length+group.length-Number(placeholder)>30)return errorText(Error('最多添加 30 道题'))
   if(builderTotal([...items,...group])+cover()>builderTotalMax)return errorText(Error('问卷图片合计不能超过 3 MB'))
   if(modal.open)modal.close()
   if(placeholder)items.pop()
   selected.clear()
   items.splice(index,0,...group)
   commit(group[0],true)
  }
  function bank(index){
   builderBank(questions=>insert(questions.map(q=>({...blank(q.kind),...q})),index,true))
  }
  function picker(index){
   popup('选择题型',`<button id="pickBank119" class="soft wide">常用题库</button><div class="typeGrid">${$('.palette .typeGrid').innerHTML}</div>`)
   $('#pickBank119').onclick=()=>bank(index)
   $$('dialog [data-type]').forEach(b=>{
    b.draggable=false
    b.onclick=()=>insert([blank(b.dataset.type)],index,true)
   })
  }
  $('#openBank').onclick=()=>bank(items.length)
  $('#more').onclick=()=>picker(items.length)
  function duplicate(group){
   const ids=new Map(group.map(q=>[q.uid,uid()]))
   const copies=structuredClone(group)
   copies.forEach(q=>{
    q.uid=ids.get(q.uid)
    delete q.id;delete q.when;delete q.jump
    for(const rule of [q,...(q.extraRules||[])])if(ids.has(rule.source))rule.source=ids.get(rule.source)
    if(ids.has(q.jumpTo))q.jumpTo=ids.get(q.jumpTo)
    if(group.length===1)q.pageBreak=false
   })
   insert(copies,items.indexOf(group.at(-1))+1)
  }
  function remove(group,confirm){
   const ids=new Set(group.map(q=>q.uid))
   const affected=items.filter(q=>!ids.has(q.uid)&&logic119.refs(q).some(id=>ids.has(id)))
   function apply(){
    if(modal.open)modal.close()
    const index=items.indexOf(group[0])
    items.splice(0,items.length,...items.filter(q=>!ids.has(q.uid)))
    commit(items[index]||items.at(-1))
   }
   if(!confirm&&!affected.length)return apply()
   const numbers=rows=>rows.map(q=>'Q'+(items.indexOf(q)+1)).join(', ')
   popup(t('remove'),`<p data-raw>${numbers(group)}</p>${affected.length?`<p data-raw>${t('linked')} · ${numbers(affected)}</p>`:''}
    <div class="btns"><button id="cancel119">取消</button><button class="primary" id="delete119">确认删除</button></div>`)
   $('#cancel119').onclick=()=>modal.close()
   $('#delete119').onclick=apply
  }
  // Destination is a gap in the original list. Remove the selected rows before computing the new offset.
  function relocate(group,gap,focus=group[0]){
   const ids=new Set(group.map(q=>q.uid))
   const remaining=q=>!ids.has(q.uid)
   const next=items.filter(remaining)
   next.splice(items.slice(0,gap).filter(remaining).length,0,...group)
   if(next.every((q,i)=>items[i]===q))return
   items.splice(0,items.length,...next)
   commit(focus)
  }
  function move(from,to){
   if(to<0||to>=items.length||to===from)return
   const q=items[from],group=selected.has(q.uid)?chosen():[q]
   if(!group.includes(items[to]))relocate(group,to+Number(to>from),q)
  }
  $('#all119').onclick=()=>{
   if(selected.size)selected.clear()
   else items.forEach(q=>selected.add(q.uid))
   sync()
  }
  $('#edit119').onclick=()=>{
   const group=chosen()
   popup(t('edit')+' · '+group.length,`<p data-raw>${group.map(q=>'Q'+(items.indexOf(q)+1)).join(', ')}</p>
    <div class="btns"><button id="req119">必答</button><button id="opt119">选填</button><button id="copy119">复制</button><button id="remove119">删除</button></div>
    <label for="position119" data-raw>${t('before')}</label><select id="position119" data-raw>
    ${items.map((q,i)=>selected.has(q.uid)?'':`<option value="${i}">Q${i+1}　${esc(q.title.slice(0,45))}</option>`).join('')}
    <option value="${items.length}">${t('end')}</option></select>
    <button id="move119" class="primary wide" data-raw>${t('move')}</button>`)
   $('#req119').onclick=$('#opt119').onclick=e=>{
    group.forEach(q=>q.required=e.currentTarget.id==='req119')
    modal.close();commit()
   }
   $('#copy119').onclick=()=>duplicate(group)
   $('#remove119').onclick=()=>remove(group,true)
   $('#move119').onclick=()=>{const gap=Number($('#position119').value);modal.close();relocate(group,gap)}
  }
  $('#keys119').onclick=()=>popup(t('keys'),`<p data-raw>${t('help')}</p>`+
   [['↑ ↓',t('move')],['Space',t('select')],['Esc',t('clear')],['Enter',t('insert')],['Ctrl / ⌘ + D','复制'],['Delete','删除'],['Ctrl / ⌘ + Z','撤销'],['Ctrl / ⌘ + Shift + Z','重做']].map(([key,label])=>`<p class="spread"><kbd data-raw>${key}</kbd><span>${label}</span></p>`).join(''))
  function endDrag(){
   drag=null
   list.querySelectorAll('.dropHere').forEach(c=>c.classList.remove('dropHere','after119'))
  }
  function start(e,data){
   drag=data
   e.dataTransfer.setData('application/x-survey-question',String(data.kind??data.from))
   e.dataTransfer.effectAllowed=data.kind?'copy':'move'
  }
  $$('.palette [data-type]').forEach(b=>{
   b.draggable=true
   b.title=t('help')
   b.onclick=()=>insert([blank(b.dataset.type)],items.length,true)
   b.ondragstart=e=>start(e,{kind:b.dataset.type})
   b.ondragend=endDrag
  })
  function bind(){
   endDrag()
   items.forEach((q,i)=>{
    const el=card(q),handle=el.querySelector('[draggable]')
    handle.insertAdjacentHTML('beforebegin',`<button class="plain pick119" aria-label="${t('select')} Q${i+1}" title="${t('select')}">${icon('Check',16)}</button>`)
    el.querySelector('.pick119').onclick=()=>toggle(q)
    el.querySelector('[data-act=up]').insertAdjacentHTML('beforebegin',`<button class="plain insert119" title="${t('insert')}" aria-label="${t('insert')}">${icon('Plus',17)}</button>`)
    el.querySelector('.insert119').onclick=()=>picker(i+1)
    el.querySelectorAll('[data-act]').forEach(b=>b.onclick=()=>{
     const act=b.dataset.act
     if(act==='copy')return duplicate([q])
     if(act==='delete')return remove([q],false)
     relocate([q],act==='up'?Math.max(0,i-1):i+2)
    })
    handle.onkeydown=e=>{
     if(e.defaultPrevented||e.altKey||e.shiftKey||e.isComposing||modal.open)return
     const group=selected.has(q.uid)?chosen():[q]
     if(e.ctrlKey||e.metaKey){
      if(e.key.toLowerCase()!=='d')return
      e.preventDefault();if(!e.repeat)duplicate(group)
      return
     }
     const action={
      ArrowUp:()=>relocate(group,Math.max(0,items.indexOf(group[0])-1),q),
      ArrowDown:()=>relocate(group,items.indexOf(group.at(-1))+2,q),
      ' ':()=>toggle(q),Escape:()=>{selected.clear();sync()},
      Enter:()=>picker(i+1),Delete:()=>remove(group,true)
     }
     if(!Object.hasOwn(action,e.key))return
     e.preventDefault();if(!e.repeat||e.key.startsWith('Arrow'))action[e.key]()
    }
    builderTouch(handle,i,move)
    handle.ondragstart=e=>start(e,{from:i})
    handle.ondragend=endDrag
    const after=e=>drag.kind?e.clientY>el.getBoundingClientRect().top+el.offsetHeight/2:drag.from<i
    el.ondragover=e=>{
     if(!drag)return
     e.preventDefault()
     e.dataTransfer.dropEffect=drag.kind?'copy':'move'
     el.classList.add('dropHere');el.classList.toggle('after119',after(e))
    }
    el.ondragleave=e=>{if(!el.contains(e.relatedTarget))el.classList.remove('dropHere','after119')}
    el.ondrop=e=>{
     if(!drag)return
     e.preventDefault()
     const {kind,from}=drag,gap=i+Number(after(e))
     endDrag()
     if(kind)insert([blank(kind)],gap,true)
     else move(from,i)
    }
   })
   sync()
  }
  return {bind}
 }
 init.t=t
 return init
})()
