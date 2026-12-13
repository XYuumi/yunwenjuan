'use strict';
const logic119=(()=>{
 const copy={
  shuffle:'题目随机|題目隨機|Shuffle questions|質問をランダムに表示|질문 무작위 정렬|Mélanger les questions|Mezclar preguntas',
  order:'仅在同一页内随机，保留前置关系和跳题边界。|僅在同一頁內隨機，保留前置關係和跳題邊界。|Shuffle within each page, preserving dependencies and skip targets.|ページ内でのみ並べ替え、依存関係と分岐先を維持します。|같은 페이지에서만 섞으며 선행 질문과 분기 대상을 유지합니다.|Chaque page conserve ses dépendances et ses sauts.|Cada página conserva sus dependencias y saltos.',
  options:'选项随机|選項隨機|Shuffle options|選択肢をランダムに表示|선택지 무작위 정렬|Mélanger les choix|Mezclar opciones',
  add:'添加条件|新增條件|Add condition|条件を追加|조건 추가|Ajouter une condition|Añadir condición',
  remove:'移除条件|移除條件|Remove condition|条件を削除|조건 삭제|Retirer la condition|Quitar condición',
  all:'且 · 全部满足|且 · 全部滿足|AND · Match all|かつ · すべて一致|그리고 · 모두 일치|ET · Toutes les conditions|Y · Todas las condiciones',
  any:'或 · 任一满足|或 · 任一滿足|OR · Match any|または · いずれか一致|또는 · 하나 이상 일치|OU · Au moins une condition|O · Cualquier condición',
  quota:'选项配额|選項配額|Option quotas|選択肢ごとの上限|선택지별 할당량|Quotas par choix|Cupos por opción',
  hint:'每项最多收集的答卷数，留空不限。多选题按选中的每一项计数。|每項最多收集的答卷數，留空不限。多選題按選取的每一項計數。|Maximum responses for each option. Blank means unlimited. Each checked option counts.|各選択肢の回答上限。空欄は無制限。複数選択は各項目を数えます。|선택지별 최대 응답 수입니다. 비워 두면 제한이 없으며 선택한 항목마다 집계됩니다.|Réponses par choix. Laissez vide pour ne pas limiter. Chaque choix coché compte.|Máximo por opción. En blanco, sin límite. Cada opción marcada cuenta.',
  full:'选项配额已满|選項配額已滿|Option quota reached|選択肢の上限に達しました|선택지 할당량 마감|Quota atteint|Cupo agotado',
  invalid:'请检查选项配额|請檢查選項配額|Check option quotas|選択肢の上限を確認してください|선택지 할당량 확인|Vérifiez les quotas|Revisa los cupos',
  conflict:'请检查重复或矛盾的条件|請檢查重複或矛盾的條件|Check duplicate or conflicting conditions|重複または矛盾する条件を確認してください|중복되거나 상충하는 조건 확인|Vérifiez les conditions en double ou incompatibles|Revisa las condiciones repetidas o incompatibles'
 }
 const t=key=>copy[key].split('|')[Math.max(0,['zh-CN','zh-TW','en-US','ja-JP','ko-KR','fr-FR','es-ES'].indexOf(document.documentElement.lang))]
 const choice=q=>['one','multi','dropdown','yesno','picture'].includes(q.kind)
 const rules=q=>q.source?[{source:q.source,value:q.value},...(q.extraRules||[])]:[]
 const refs=q=>[q.uid,q.jumpTo||0,...rules(q).map(r=>r.source)]
 function fromSchema(when){
  const list=when?.rules||(when?[when]:[])
  return {source:Number(list[0]?.id)||0,value:list[0]?.value||'',match:when?.match||'all',
   extraRules:list.slice(1).map(r=>({source:Number(r.id),value:r.value}))}
 }
 function condition(q,items){
  const list=rules(q).map(r=>({id:String(items.findIndex(x=>x.uid===r.source)+1),value:r.value}))
  return list.length>1?{match:q.match||'all',rules:list}:list[0]
 }
 function valid(q,i,items){
  const list=rules(q)
  if(list.length>30)return false
  return list.every(({source,value},j)=>{
   const src=items.slice(0,i).find(p=>p.uid===source)
   return src&&choice(src)&&value&&src.options.includes(value)&&
    !list.slice(0,j).some(r=>r.source===source&&(r.value===value||q.match!=='any'&&src.kind!=='multi'))
  })
 }
 function validQuota(q){
  return (q.quotas||[]).every(({value,limit},i)=>choice(q)&&q.options.includes(value)&&
   Number.isInteger(limit)&&limit>=1&&limit<=1000000&&q.quotas.findIndex(x=>x.value===value)===i)
 }
 function matches(when,active,has){
  const test=r=>active.has(r.id)&&has(r.id,r.value)
  if(!when.rules)return test(when)
  return when.match==='any'?when.rules.some(test):when.rules.every(test)
 }

 // A response token is restored with a local draft. Derive presentation order
 // from it without changing the signed schema, canonical IDs or response values.
 function random(seed){
  let state=typeof seed==='number'?seed:2166136261
  if(typeof seed==='string')for(const c of seed)state=Math.imul(state^c.charCodeAt(0),16777619)
  return count=>{
   state=(state+0x6d2b79f5)|0
   let x=Math.imul(state^(state>>>15),1|state)
   x^=x+Math.imul(x^(x>>>7),61|x)
   return Math.floor(((x^(x>>>14))>>>0)*count/4294967296)
  }
 }
 function arrange(steps,shuffle,token){
  const next=random(token),all=steps.flatMap(s=>s.questions)
  const anchors=new Set(all.filter(q=>q.jump).flatMap(q=>[q.id,q.jump.to]))
  let number=0
  return steps.map(step=>{
   const ordered=[],pending=new Map()
   function flush(){
    // Pick only questions whose prerequisites have left this segment.
    while(pending.size){
     const ready=[...pending.values()].filter(q=>!q.when||!(q.when.rules||[q.when]).some(r=>pending.has(r.id)))
     const q=ready[next(ready.length)]
     ordered.push(q);pending.delete(q.id)
    }
   }
   for(const q of step.questions){
    if(shuffle&&!anchors.has(q.id))pending.set(q.id,q)
    else{flush();ordered.push(q)}
   }
   flush()
   const questions=ordered.map(q=>{
    const view=shuffle?{...q,displayNumber:++number}:q
    if(!q.shuffleOptions)return view
    const index=q.options.map((_,i)=>i)
    for(let i=index.length-1;i>0;i--){
     const j=next(i+1)
     ;[index[i],index[j]]=[index[j],index[i]]
    }
    return {...view,optionIndex:index,options:index.map(i=>q.options[i]),...(q.images?{images:index.map(i=>q.images[i])}:{})}
   })
   return {...step,questions}
  })
 }
 function translated(q,text){
  if(!q.optionIndex)return text
  const data={...text},key=q.id+'.options.'
  q.optionIndex.forEach((original,i)=>data[key+i]=text[key+original])
  return data
 }

 function open(model,commit){
  const items=model.questions
  popup('逻辑编辑器',`<div id="flow115">
   <label class="logicToggle" data-raw><input type="checkbox" id="shuffleQuestions" ${model.shuffleQuestions?'checked':''}>${t('shuffle')}</label>
   <small data-raw>${t('order')}</small>
   <p class="hint">跳题会略过中间题目，目标题仍按显示条件判断。</p>
   <div id="logicCards"></div><button id="saveLogic" class="primary wide">保存设置</button></div>`)
  modal.classList.add('logic119')
  const rows=items.map(q=>({...q,match:q.match||'all',
   extraRules:structuredClone(q.extraRules||[]),quotas:structuredClone(q.quotas||[])}))
  const root=$('#logicCards')
  const name=q=>'Q'+(rows.indexOf(q)+1)+' · '+(q.title||types[q.kind])
  const opts=list=>list.map(q=>[q.uid,name(q)])
  const block=(key,label,first,list,val)=>`<label>${label}<select data-key="${key}">${optionsHTML([['',first]],val)}${editorRawOptions(list,val)}${val&&!list.some(([k])=>k===val)?'<option selected disabled value="">条件失效，请重选</option>':''}</select></label>`
  rows.forEach((q,i)=>{
   const card=document.createElement('section')
   root.append(card)
   const before=rows.slice(0,i).filter(choice),after=rows.slice(i+2)
   const accepts=choice(q),options=q.options||[]
   const values=[...new Set([...options,...q.quotas.map(r=>r.value)])]
   card.innerHTML=`<strong data-raw>${esc(name(q))}</strong>
    ${accepts||q.kind==='rank'?`<label class="logicToggle" data-raw><input type="checkbox" data-key="shuffleOptions" ${q.shuffleOptions?'checked':''}>${t('options')}</label>`:''}
    <div class="conditions119"></div><div class="jump119"></div>
    ${(accepts&&values.length)||q.quotas.length?`<details class="quota119" data-raw ${!validQuota(q)?'open':''}><summary>${t('quota')} <b></b></summary><small>${t('hint')}</small>
     ${values.map((v,j)=>`<label ${options.includes(v)?'':'class="invalid119"'}><span>${esc(v)}${options.includes(v)?'':' ⚠'}</span>
     <input type="number" min="1" max="1000000" step="1" inputmode="numeric" placeholder="∞" data-quota="${j}" value="${esc(q.quotas.find(r=>r.value===v)?.limit??'')}"></label>`).join('')}</details>`:''}`
   const show=card.querySelector('.conditions119'),jump=card.querySelector('.jump119')
   function draw(){
    const list=[q,...q.extraRules]
    show.innerHTML=before.length||q.source?`
     ${list.length>1?`<select data-key="match" data-raw aria-label="${t('all')} / ${t('any')}">${editorRawOptions([['all',t('all')],['any',t('any')]],q.match)}</select>`:''}
     ${list.map((r,j)=>{
      const src=before.find(x=>x.uid===r.source)
      return `<div class="skinLine" data-rule="${j}">${block('source','显示条件',j?'选择触发项':'始终显示',opts(before),r.source)}
       ${src?block('value','触发选项','选择触发项',src.options.map(v=>[v,v]),r.value):''}
       ${j?`<button type="button" data-remove="${j}" title="${t('remove')}" aria-label="${t('remove')}">×</button>`:''}</div>`
     }).join('')}
     ${q.source&&before.length&&list.length<30?`<button class="link" data-add-rule data-raw>＋ ${t('add')}</button>`:''}`:''
    jump.innerHTML=accepts&&after.length||q.jumpTo?`<div class="skinLine">${block('jumpTo','跳至','顺序作答',accepts?opts(after):[],q.jumpTo)}${q.jumpTo?block('jumpValue','触发选项','选择触发项',options.map(v=>[v,v]),q.jumpValue):''}</div>`:''
   }
   function count(){
    const badge=card.querySelector('summary b')
    if(badge)badge.textContent=q.quotas.length||''
   }
   draw();count()
   card.oninput=e=>{
    const input=e.target
    if(!input.hasAttribute('data-quota'))return
    const value=values[input.dataset.quota]
    q.quotas=q.quotas.filter(r=>r.value!==value)
    if(input.value||input.validity.badInput)q.quotas.push({value,limit:input.valueAsNumber})
    count()
   }
   card.onclick=e=>{
    const b=e.target.closest('button')
    if(!b)return
    if(b.hasAttribute('data-add-rule')){
     const src=before.find(p=>!rules(q).some(r=>r.source===p.uid))||before[0]
     q.extraRules.push({source:src.uid,value:''})
     draw();show.querySelector('[data-rule="'+q.extraRules.length+'"] select').focus()
    }else if(b.dataset.remove){
     q.extraRules.splice(Number(b.dataset.remove)-1,1);draw()
     show.querySelector('select')?.focus()
    }
   }
   card.onchange=e=>{
    const el=e.target,key=el.dataset.key
    if(!key)return
    if(key==='shuffleOptions'){q.shuffleOptions=el.checked;return}
    const j=Number(el.closest('[data-rule]')?.dataset.rule||0)
    const rule=j?q.extraRules[j-1]:q
    if(key==='source'||key==='jumpTo'){
     rule[key]=Number(el.value);rule[key==='source'?'value':'jumpValue']=''
     if(key==='source'&&!j&&!rule.source)q.extraRules=[]
     draw()
     card.querySelector((key==='source'?'[data-rule="'+j+'"] ':'')+'[data-key="'+key+'"]').focus({preventScroll:true})
    }else rule[key]=el.value
   }
  })
  $('#saveLogic').onclick=()=>{
   for(const [i,q] of rows.entries()){
    const error=!validQuota(q)?t('invalid'):!valid(q,i,rows)?(q.extraRules.length?t('conflict'):translateText('条件失效，请重选')):q.jumpTo&&!design115.validJump(q,i,rows)?translateText('条件失效，请重选'):''
    if(error){
     modal.querySelector('.error').textContent='Q'+(i+1)+' · '+error
     root.children[i].scrollIntoView({block:'center'});return
    }
   }
   model.shuffleQuestions=$('#shuffleQuestions').checked
   rows.forEach((row,i)=>Object.assign(items[i],row));modal.close();commit()
  }
 }
 return {t,open,rules,refs,fromSchema,condition,valid,validQuota,matches,arrange,translated}
})()
