'use strict';
const quality116=(()=>{
 function advice(items){
  const titles=new Set(),index=new Map(items.map((q,i)=>[q.uid,i])),tips=[]
  let run=0
  const unreachable=new Set()
  items.forEach((q,i)=>{
   const add=msg=>tips.push({i,msg})
   const title=q.title.normalize('NFKC').replace(/\s/g,'').toLowerCase()
   if(title&&titles.has(title))add('题目标题重复')
   titles.add(title)
   if(q.title.length>60||q.options?.some(v=>v.length>35))add('文字较长，请检查手机预览')
   if(q.pageBreak)run=0
   if(++run===13)add('单页题目较多，建议分页')
   function blocked(child){
    const rules=logic119.rules(child)
    if(!rules.length)return false
    const conflict=r=>{
     const pos=index.get(r.source)
     if(!(pos<index.get(child.uid)))return false
     const parent=items[pos]
     return parent.jumpValue===r.value&&index.get(parent.jumpTo)>index.get(child.uid)||unreachable.has(parent.uid)
    }
    return child.match==='any'?rules.every(conflict):rules.some(conflict)
   }
   if(blocked(q)){unreachable.add(q.uid);add('触发条件会跳过本题')}
  })
  return tips
 }
 function list(items,all=false){
  const errors=all?studioIssues(items):[],tips=advice(items)
  const rows=(arr,label)=>arr.length?`<h4>${label} · ${arr.length}</h4>${arr.map(({i,msg})=>`<button type="button" data-fix="${i}"><b>Q${i+1}</b><span>${esc(msg)}</span>${icon('ChevronRight',15)}</button>`).join('')}`:''
  return `<section class="check116">${rows(errors,'需修正')}${rows(tips,'优化建议')||(!errors.length?'<p>未发现明显问题</p>':'')}</section>`
 }
 function bind(items){
  modal.querySelectorAll('[data-fix]').forEach(b=>b.onclick=()=>{
   const q=items[Number(b.dataset.fix)]
   modal.close()
   const title=$('#item'+q.uid+' .editTitle')
   title?.focus({preventScroll:true})
   title?.scrollIntoView({block:'center'})
  })
 }
 function open(items){
  popup('发布检查',list(items,true))
  bind(items)
 }
 return {open,list,bind,advice}
})()
