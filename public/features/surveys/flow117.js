'use strict';
const flow117=(()=>{
 const labels={
  title:'逻辑视图|邏輯檢視|Logic map|分岐マップ|분기 지도|Parcours|Mapa lógico',
  help:'点选下方选项试走作答路径，不会修改问卷。|點選下方選項試走作答路徑，不會修改問卷。|Try a route by selecting options. Your survey stays unchanged.|選択肢を押して回答経路を確認できます。アンケートは変更されません。|선택지를 눌러 경로를 확인하세요. 설문은 변경되지 않습니다.|Testez un parcours en sélectionnant des options. Le questionnaire reste inchangé.|Prueba las rutas seleccionando opciones. La encuesta no se modifica.',
  empty:'请先添加题目|請先新增題目|Add a question first|質問を追加してください|먼저 질문을 추가하세요|Ajoutez une question|Añade una pregunta',
  reset:'重置路径|重設路徑|Reset path|経路をリセット|경로 재설정|Réinitialiser|Reiniciar ruta',
  active:'当前路径|目前路徑|On this path|現在の経路|현재 경로|Parcours actuel|Ruta actual',
  skip:'已跳过|已跳過|Skipped|スキップ|건너뜀|Ignorée|Omitida',
  show:'显示条件|顯示條件|Shown if|表示条件|표시 조건|Afficher si|Mostrar si',
  jump:'跳转条件|跳轉條件|Skip to|分岐条件|이동 조건|Aller à|Saltar a',
  page:'页|頁|Page|ページ|페이지|Page|Página',
  edit:'编辑规则|編輯規則|Edit rules|分岐を編集|규칙 편집|Modifier les règles|Editar reglas',
  fix:'定位题目|定位題目|Find question|質問へ移動|질문으로 이동|Voir la question|Ver pregunta',
  invalid:'规则失效，请重新设置|規則失效，請重新設定|Invalid rule. Check the settings.|無効なルールを修正してください|잘못된 규칙을 수정하세요|Règle invalide à corriger|Corrige la regla no válida',
  conflict:'显示条件与跳题路径冲突|顯示條件與跳題路徑衝突|The display condition skips this question|表示条件と分岐が矛盾しています|표시 조건과 이동 경로가 충돌합니다|Condition incompatible avec le saut|La condición y el salto se contradicen',
  check:'检查题目设置|檢查題目設定|Check question settings|質問設定を確認|질문 설정 확인|Vérifier la question|Revisa la pregunta',
  multi:'多选|多選|Multiple|複数選択|복수 선택|Choix multiples|Varias opciones'
 }
 function t(key){
  const lang=['zh-CN','zh-TW','en-US','ja-JP','ko-KR','fr-FR','es-ES'].indexOf(document.documentElement.lang)
  return labels[key].split('|')[Math.max(0,lang)]
 }
 function open(items,edit){
  if(!items.length)return toast(t('empty'))
  const positions=new Map(items.map((q,i)=>[q.uid,i+1]))
  const sources=new Set(items.flatMap(q=>logic119.rules(q).map(r=>r.source)))
  const errors=new Set(studioIssues(items).map(v=>v.i))
  const conflicts=new Set(quality116.advice(items).filter(v=>v.msg==='触发条件会跳过本题').map(v=>v.i))
  const path=[],answers=new Map()
  let page=1
  const cards=items.map((q,i)=>{
   const id=i+1,jump=positions.get(q.jumpTo)
   const canShow=q.source&&logic119.valid(q,i,items)
   const canJump=q.jumpTo&&design115.validJump(q,i,items)
   const invalid=q.source&&!canShow||q.jumpTo&&!canJump
   const issue=invalid?'invalid':conflicts.has(i)?'conflict':errors.has(i)?'check':''
   const options=(sources.has(q.uid)||canJump)?q.options||[]:[]
   path.push({
    id:String(id),
    when:canShow?logic119.condition(q,items):null,
    jump:canJump?{to:String(jump),value:q.jumpValue}:null
   })
   if(i&&q.pageBreak)page++
   return `<li data-flow-node="${id}" tabindex="-1">
    <div class="flowHead"><b>Q${id}</b><strong>${esc(q.title||'—')}</strong><small>${t('page')} ${page}</small></div>
    ${canShow?logic119.rules(q).map(r=>`<button data-flow-link="${positions.get(r.source)}">${t('show')} · Q${positions.get(r.source)} → ${esc(r.value)}</button>`).join(`<small>${logic119.t(q.match||'all')}</small>`):''}
    ${q.shuffleOptions?`<small>${logic119.t('options')}</small>`:''}
    ${q.quotas?.length?`<small>${logic119.t('quota')} · ${q.quotas.map(r=>esc(r.value)+' × '+r.limit).join(' / ')}</small>`:''}
    ${canJump?`<button data-flow-link="${jump}">${t('jump')} · ${esc(q.jumpValue)} → Q${jump}</button>`:''}
    ${options.length?`<div class="flowChoices">${q.kind==='multi'?`<small>${t('multi')}</small>`:''}
     ${options.map((v,j)=>`<button data-flow-choice="${id}:${j}">${esc(v||'—')}</button>`).join('')}</div>`:''}
    <div class="flowBottom"><small class="flowSkip">${t('skip')}</small>
     ${issue?`<strong class="flowIssue">${t(issue)}</strong>`:''}
     <button data-flow-fix="${id}" class="link">${t('fix')}</button></div>
   </li>`
  }).join('')
  popup(t('title'),`<div id="flow117" data-raw>
   <p>${t('help')}</p><div class="flowHead"><strong aria-live="polite"></strong><button id="flowReset">${t('reset')}</button></div>
   <ol>${cards}</ol><button id="flowEdit" class="primary wide">${t('edit')}</button></div>`)
  modal.className='flowDialog117'
  const root=$('#flow117'),nodes=[...root.querySelectorAll('[data-flow-node]')]
  function draw(){
   const active=design115.visible(path,(id,value)=>answers.get(id)?.has(value))
   root.querySelector('strong').textContent=t('active')+' · '+active.size+' / '+items.length
   nodes.forEach((node,i)=>{
    const id=String(i+1),show=active.has(id)
    if(!show)answers.delete(id)
    node.dataset.path=show?'active':'skip'
    node.querySelectorAll('[data-flow-choice]').forEach((button,j)=>{
     button.disabled=!show
     button.setAttribute('aria-pressed',String(!!answers.get(id)?.has(items[i].options[j])))
    })
   })
   $('#flowReset').disabled=!answers.size
  }
  root.onclick=e=>{
   const b=e.target.closest('button')
   if(!b)return
   if(b.id==='flowEdit')return edit()
   if(b.id==='flowReset'){answers.clear();draw();return}
   if(b.dataset.flowLink){
    const node=nodes[Number(b.dataset.flowLink)-1]
    node.focus({preventScroll:true})
    node.scrollIntoView({block:'center'})
   }
   if(b.dataset.flowFix){
    const q=items[Number(b.dataset.flowFix)-1]
    modal.close()
    const title=$('#item'+q.uid+' .editTitle')
    title?.focus({preventScroll:true})
    title?.scrollIntoView({block:'center'})
   }
   if(b.dataset.flowChoice){
    const [id,j]=b.dataset.flowChoice.split(':'),q=items[Number(id)-1]
    const value=q.options[Number(j)],values=answers.get(id)||new Set()
    if(values.has(value))values.delete(value)
    else{
     if(q.kind!=='multi')values.clear()
     values.add(value)
    }
    if(values.size)answers.set(id,values)
    else answers.delete(id)
    draw()
   }
  }
  draw()
 }
 return {label:()=>t('title'),open}
})()
