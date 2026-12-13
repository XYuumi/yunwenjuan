'use strict';
// Render locally using the browser's own CJK fonts. Only aggregated fields are drawn.
function downloadBriefPdf(s,range,layout){
 const hues=layout118.paletteOf(layout)
 const pages=[],canvas=document.createElement('canvas')
 canvas.width=1240;canvas.height=1754
 const ctx=canvas.getContext('2d'),ink='#12294e',blue=hues[0],muted='#526888'
 const tr=t=>document.documentElement.lang==='zh-CN'?t:translateText(t)
 let y=0
 function text(t,x,top,size,color=ink,bold=false){
  ctx.font=(bold?'700 ':'400 ')+size+'px system-ui,sans-serif'
  ctx.fillStyle=color
  ctx.fillText(String(t),x,top)
 }
 function box(x,top,w,h,c){ctx.fillStyle=c;ctx.fillRect(x,top,w,h)}
 function finish(){
  text(String(pages.length+1).padStart(2,'0'),1110,1695,23,muted)
  box(80,1640,1080,2,'#dfe7f5')
  const bytes=atob(canvas.toDataURL('image/jpeg',.91).split(',')[1])
  pages.push(Uint8Array.from(bytes,c=>c.charCodeAt(0)))
 }
 function next(){
  if(y)finish()
  if(pages.length>150)throw Error(tr('报告过长，请减少展示题目'))
  box(0,0,1240,1754,'#fff')
  box(80,72,9,30,blue)
  text(tr('数据看板'),110,98,25,blue,true)
  text(range,665,98,22,muted)
  y=180
 }
 function fit(n){if(y+n>1620)next()}
 function wrap(t,size,width,color,bold=false,reserve=0){
  let line=''
  ctx.font='700 '+size+'px system-ui,sans-serif'
  for(const ch of String(t)){
   if(ctx.measureText(line+ch).width>width||ch==='\n'){
    fit(size+16);text(line,80,y,size,color,bold);line='';y+=size+16
   }
   if(ch!=='\n')line+=ch
  }
  fit(size+16+reserve)
  text(line,80,y,size,color,bold)
  y+=size+16
 }
 next()
 wrap(s.title,40,1070,ink,true,120)
 box(80,y-14,1080,92,'#edf4ff')
 const metrics=[[tr('答卷总数'),s.total],[tr('活跃天数'),s.days.length],[tr('单日峰值'),Math.max(0,...s.days.map(d=>d[1]))]]
 if(s.previous!=null)metrics.push([tr('上期答卷'),s.previous])
 metrics.forEach(([k,v],i)=>{text(k,100+i*270,y+15,19,muted);text(v,100+i*270,y+56,32,blue,true)})
 y+=145
 if(layout.trend&&s.days.length){
  const max=metrics[2][1],stride=1080/s.days.length
  text(tr('仅显示有答卷的日期'),80,y,22,muted)
  y+=165
  box(80,y,1080,2,'#dfe7f5')
  s.days.forEach(([,count],i)=>{
   const h=Math.max(2,135*count/max),w=Math.min(48,Math.max(.5,stride*.78))
   box(80+(i+.5)*stride-w/2,y-h,w,h,blue)
  })
  text(s.days[0][0],80,y+36,20,muted)
  if(s.days.length>1)text(s.days.at(-1)[0],1030,y+36,20,muted)
  y+=106
 }
 for(const c of s.charts){
  const type=layout.overrides[c.id]||layout.chart
  if(layout.breaks)next()
  wrap('Q'+c.id+'   '+c.title,30,1060,ink,true,100)
  for(const g of c.groups||[c]){
   const avg=g.average!=null?'    '+tr('平均值')+' '+g.average+' '+(c.unit||''):''
   wrap((g.label?g.label+'   ':'')+tr('作答人数')+' '+g.answered+avg+(c.type==='rank'?'   '+tr('第一顺位'):''),23,1060,muted,false,60)
   const ring=c.type!=='multi'&&layout118.ring(g,type)
   if(ring){
    fit(240)
    let angle=-Math.PI/2
    ctx.lineWidth=36
    g.options.forEach((o,j)=>{
     const end=angle+Math.PI*2*o.count/g.answered
     ctx.beginPath();ctx.strokeStyle=hues[j%hues.length];ctx.arc(620,y+84,79,angle,end);ctx.stroke()
     angle=end
    })
    ctx.textAlign='center';text(g.answered,620,y+92,25,ink,true);ctx.textAlign='left';y+=236
   }
   for(const [j,o] of g.options.entries()){
    if(y+62>1620){next();wrap('Q'+c.id+'   '+(g.label||c.title),24,1060,blue,true,60)}
    wrap(o.label,23,762,ink,false,22)
    const p=g.answered?o.count/g.answered:0
    text(o.count,896,y-39,23,ink,true);text(g.answered?(100*p).toFixed(2)+'%':'—',1040,y-39,23,blue)
    if(ring)box(852,y-55,16,16,hues[j%hues.length])
    if(type==='table'||ring){box(80,y-22,1080,1,'#dce4ef');y+=9}
    else{box(80,y-22,1080,9,'#e5edfa');box(80,y-22,1080*p,9,blue);y+=26}
   }
   y+=18
  }
  y+=24
 }
 finish()
 const parts=[],pos=[0],encoder=new TextEncoder()
 let length=0
 function write(v){const a=typeof v==='string'?encoder.encode(v):v;parts.push(a);length+=a.byteLength}
 function obj(id,body,stream){
  pos[id]=length;write(id+' 0 obj\n<< '+body)
  if(stream){write(' /Length '+stream.length+' >>\nstream\n');write(stream);write('\nendstream')}
  else write(' >>')
  write('\nendobj\n')
 }
 write('%PDF-1.4\n')
 obj(1,'/Type /Catalog /Pages 2 0 R')
 obj(2,'/Type /Pages /Count '+pages.length+' /Kids ['+pages.map((_,i)=>(3+i*3)+' 0 R').join(' ')+']')
 pages.forEach((jpg,i)=>{
  const id=3+i*3
  obj(id,`/Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /I ${id+2} 0 R >> >> /Contents ${id+1} 0 R`)
  obj(id+1,'',encoder.encode('q 595 0 0 842 0 0 cm /I Do Q'))
  obj(id+2,'/Type /XObject /Subtype /Image /Width 1240 /Height 1754 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode',jpg)
 })
 const start=length
 write('xref\n0 '+pos.length+'\n0000000000 65535 f \n')
 for(const offset of pos.slice(1))write(String(offset).padStart(10,'0')+' 00000 n \n')
 write('trailer\n<< /Size '+pos.length+' /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF\n')
 saveBlob(new Blob(parts,{type:'application/pdf'}),s.title.replace(/[\\/:*?"<>|]/g,'-').slice(0,80)+'-'+(s.end||'report')+'.pdf')
}
