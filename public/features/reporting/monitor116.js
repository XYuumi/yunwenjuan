'use strict';
const monitor116=(()=>{
 const burst='同一 IP 在同一分钟提交至少 3 份',matrix='矩阵至少五项全部同分'
 const filters=[['signal:multi','多项提示'],['signal:burst',burst],['signal:matrix',matrix]]
 function detect(data,questions,signals){
  const matrices=questions.filter(q=>q.kind==='matrix')
  const groups=new Map()
  data.answers.forEach((a,i)=>{
   const [ip,,time]=data.details[i]||[]
   if(ip&&/^\d{4}-\d\d-\d\d[ T]\d\d:\d\d:\d\d/.test(time)){
    const key=ip+'|'+time.slice(0,16)
    if(!groups.has(key))groups.set(key,[])
    groups.get(key).push(i)
   }
   if(matrices.some(q=>{
    const row=a[q.id]
    return Array.isArray(row)&&row.length>=5&&row.every(v=>v!=null&&v!==''&&v===row[0])
   }))signals[i].push(matrix)
  })
  for(const ids of groups.values())if(ids.length>=3)ids.forEach(i=>signals[i].push(burst))
 }
 function matches(flags,key){
  if(key==='signal:multi')return flags.length>1
  return flags.includes(filters.find(([k])=>k===key)?.[1])
 }
 function quality(target,ids,signals,reviews,open){
  const flagged=ids.filter(i=>signals[i].length),todo=flagged.filter(i=>!reviews[i+1]?.at(-1)?.state)
  const rows=[['auto','有复核提示',flagged.length],['todo','有提示且未处理',todo.length],
   ...filters.map(([k,label])=>[k,label,ids.filter(i=>matches(signals[i],k)).length])]
  target.innerHTML=`<section class="box review116"><h3>答卷复核</h3>
   <p class="hint">提示仅供人工核对，不会改变统计结果。共享网络可能产生相同 IP。</p>
   <div>${rows.map(([k,label,n])=>`<button data-signal="${k}" ${n?'':'disabled'}><span>${label}</span><b>${n}</b><small>${ratio(n,ids.length)}</small><i><em style="width:${100*n/ids.length}%"></em></i></button>`).join('')}</div></section>`
  target.querySelectorAll('[data-signal]').forEach(b=>b.onclick=()=>open(b.dataset.signal))
 }
 return {detect,filters,matches,quality}
})()
