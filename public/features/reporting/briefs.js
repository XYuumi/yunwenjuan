'use strict';
const briefsUI=(()=>{
 const raw=s=>`<span data-raw>${esc(s)}</span>`
 const tr=s=>document.documentElement.lang==='zh-CN'?s:translateText(s)
 function chart(c){
  return `<article class="box brCard"><h3><small data-raw>Q${esc(c.id)}</small>${raw(c.title)}</h3>
   ${c.type==='rank'?'<small>第一顺位</small>':''}
   ${(c.groups||[c]).map(g=>`<div class="brGroup">
    ${g.label?raw(g.label):''} <span>作答人数</span> <b>${g.answered}</b>
    ${g.average!=null?` · <span>平均值</span> <b>${g.average}</b> ${raw(c.unit)}`:''}</div>
    ${g.options.map(o=>`<div class="brOption">${raw(o.label)}<b>${o.count}</b>
     <span>${ratio(o.count,g.answered)}</span><i><em style="width:${100*o.count/(g.answered||1)}%"></em></i></div>`).join('')}`).join('')}
   </article>`
 }
 function configure(data,save){
  const {settings:s,questions:q}=data,ids=[...s.pins]
  popup('自定义看板',`<form id="brForm">
   <div class="spread"><b>展示题目</b><small id="brCount"></small></div>
   <div id="brPins"></div>
   <label>定期报告<select id="brCadence">${optionsHTML([['off','关闭'],['week','周报'],['month','月报'],['both','周报和月报']],s.cadence)}</select></label>
   <p class="hint">按北京时间统计。开启时生成上期报告，此后每周一或每月一日更新，各保留最近 12 期。</p>
   <label class="brCheck"><input type="checkbox" id="brShared" ${s.shared?'checked':''}>向有统计权限的团队成员开放往期报告</label>
   <button type="submit" class="primary wide">保存设置</button></form>`)
  const list=$('#brPins')
  function draw(focus){
   const ordered=[...ids.map(id=>q.find(c=>c.id===id)),...q.filter(c=>!ids.includes(c.id))]
   $('#brCount').textContent=ids.length+' / 8'
   list.innerHTML=ordered.map(({id,title},i)=>`<div><label class="brCheck"><input type="checkbox" value="${esc(id)}"
    ${i<ids.length?'checked':ids.length>=8?'disabled':''}>${raw('Q'+id+'  '+title)}</label>
    ${i<ids.length?[-1,1].map(d=>`<button type="button" class="plain" data-step="${d}" aria-label="${d<0?'上移':'下移'}" ${i+d<0||i+d>=ids.length?'disabled':''}>${d<0?'↑':'↓'}</button>`).join(''):''}</div>`).join('')
   const inputs=[...list.querySelectorAll('input')]
   inputs.find(el=>el.value===focus)?.focus()
   inputs.forEach((el,i)=>{
    el.onchange=()=>{
     if(el.checked)ids.push(el.value)
     else ids.splice(i,1)
     draw(el.value)
    }
    el.closest('div').querySelectorAll('button').forEach(b=>b.onclick=()=>{
     ids.splice(i+Number(b.dataset.step),0,ids.splice(i,1)[0]);draw(el.value)
    })
   })
   $('#brForm [type=submit]').disabled=!ids.length
  }
  draw()
  $('#brForm').onsubmit=async e=>{
   e.preventDefault()
   const form=e.target,button=form.querySelector('[type=submit]')
   button.disabled=true
   try{
    await save({pins:ids,cadence:$('#brCadence').value,shared:$('#brShared').checked,version:s.version})
    if(form.isConnected)modal.close()
   }catch(err){if(form.isConnected){modal.querySelector('.error').textContent=err.message;button.disabled=false}}
  }
 }
 function timeline(s){
  const peak=Math.max(0,...s.days.map(d=>d[1]))
  const metrics=[['答卷总数',s.total],['活跃天数',s.days.length],['单日峰值',peak]]
  if(s.previous!=null)metrics.push(['上期答卷',s.previous])
  return `<section class="box brTrend"><div class="brMetrics">${metrics.map(([k,v])=>`<div><span>${k}</span><b>${v}</b></div>`).join('')}</div>
   ${s.days.length?`<div class="brTrack"><div class="brDays">${s.days.map(([day,n])=>`<button type="button" data-raw aria-label="${esc(day)} · ${n}" style="--brHeight:${100*n/peak}%"><i></i></button>`).join('')}</div><output hidden data-raw></output></div>
    <div class="spread"><small data-raw>${esc(s.days[0][0])}</small><small>仅显示有答卷的日期</small><small data-raw>${esc(s.days.at(-1)[0])}</small></div>`:empty('暂无回答')}</section>`
 }
 function mount(root,scope){
  let edition,pair,calendar,seq=0
  const layout=layout118.read(scope.kind)
  const team=!!scope.project,stop=new AbortController()
  if(team){
   const prior=disposeView
   const timer=setInterval(()=>{if(root.isConnected)load();else clearInterval(timer)},60000)
   disposeView=()=>{stop.abort();clearInterval(timer);prior()}
  }
  root.innerHTML='<p class="hint" role="status">正在加载…</p>'
  const request=(action,extra={})=>api('briefs',{...scope,edition,action,...extra},stop.signal)
  async function load(update){
   const id=++seq
   const oldPdf=root.querySelector('#brPdf')
   if(oldPdf)oldPdf.disabled=true
   root.setAttribute('aria-busy','true')
   try{
    const selection=pair
    // Read both snapshots with the current project scope and the same access
    // checks as a single edition. Keep the existing view until both resolve.
    const live=calendar
    const getPeriod=async id=>{
     if(!live)return request('read',{edition:id})
     const {mode,start}=live.find(e=>e.id===id)
     const result=await request('period',{mode,start})
     return {...result,editions:live}
    }
    const [d,other]=selection
     ?await Promise.all(selection.map(getPeriod))
     :[await request(update?'configure':'read',update)]
    if(id!==seq||!root.isConnected)return
    if(team&&(d.noCopy||other?.noCopy)&&!root.classList.contains('guardedReport'))protectReport(stop.signal,root)
    if(selection){
     return compare117.render(root,d,other,selection,next=>{pair=next;if(!next)calendar=undefined;load()},!!live)
    }
    const s=d.summary,options=[['',scope.serials?'当前筛选结果':'全部在线答卷'],...d.editions.map(e=>[e.id,tr(e.mode==='week'?'周报':'月报')+' · '+e.start+' – '+e.end])]
    const periods=!team&&!edition&&!scope.serials?compare117.calendar(s.days):[]
    root.innerHTML=`<div class="brHead"><h2>${raw(s.title)}</h2><div class="btns">
     <select id="brEdition" aria-label="报告范围">${optionsHTML(options,edition||'')}</select>
     ${periods.length?'<button id="brInstant">收集期对比</button>':''}
     ${d.editions.length>=2?'<button id="brCompare">跨期对比</button>':''}
     ${!team&&!edition&&!scope.serials?'<button id="liveScreen">数据大屏</button>':''}
     ${team?'<button id="brLink">复制看板链接</button>':''}
     <button id="brLayout">图表与排版</button>
     ${d.manage?`<button id="brSettings">${icon('Settings',16)}自定义看板</button>`:''}
     ${d.canExport?`<button class="primary" id="brPdf">${icon('Download',16)}导出 PDF</button>`:''}</div></div>
     <p class="hint">${edition?'往期报告包含当期全部在线答卷，不受当前筛选影响。':'看板仅展示汇总数据，不含答卷原文。'}</p>
     ${timeline(s)}<div class="brGrid">${s.charts.map(chart).join('')}</div>`
    layout118.decorate(root,s,layout)
    root.querySelector('#brLayout').onclick=()=>layout118.edit(root,s,scope.kind,layout)
    const screen=root.querySelector('#liveScreen')
    if(screen)screen.onclick=()=>wall117.screen(scope.kind)
    const instant=root.querySelector('#brInstant')
    if(instant)instant.onclick=()=>{calendar=periods;pair=compare117.defaultPair(periods);load()}
    const compare=root.querySelector('#brCompare')
    if(compare)compare.onclick=()=>{calendar=undefined;pair=compare117.defaultPair(d.editions,edition);load()}
    const track=root.querySelector('.brTrack')
    if(track){
     const tip=track.querySelector('output')
     const show=e=>{
      const col=e.target.closest('button')
      if(!col)return
      tip.hidden=false
      tip.textContent=col.getAttribute('aria-label')
      const center=col.getBoundingClientRect().left-track.getBoundingClientRect().left+col.clientWidth/2
      tip.style.left=Math.max(0,Math.min(center-tip.offsetWidth/2,track.clientWidth-tip.offsetWidth))+'px'
     }
     track.onpointerover=track.onfocusin=track.onclick=show
     track.onpointerleave=track.onfocusout=track.querySelector('.brDays').onscroll=()=>{tip.hidden=true}
    }
    root.querySelector('#brEdition').onchange=e=>{calendar=pair=undefined;edition=Number(e.target.value)||undefined;load()}
    if(d.manage)root.querySelector('#brSettings').onclick=()=>configure(d,u=>{calendar=pair=edition=undefined;return load(u)})
    if(team)root.querySelector('#brLink').onclick=()=>copyLink(location.pathname+location.search)
    if(d.canExport)root.querySelector('#brPdf').onclick=async e=>{
     const b=e.currentTarget;b.disabled=true
     try{
      const data=await request('pdf')
      if(b.isConnected)downloadBriefPdf(data.summary,edition?s.start+' – '+s.end:tr(options[0][1]),layout)
     }catch(err){toast(err.message);if(err.status===403)load()}
     finally{b.disabled=false}
    }
   }catch(err){
    if(update){if(oldPdf)oldPdf.disabled=false;throw err}
    if(root.isConnected&&seq===id){
     root.innerHTML='<p class="error"></p><button>刷新</button>'
     root.querySelector('p').textContent=err.message
     root.querySelector('button').onclick=()=>{calendar=pair=edition=undefined;load()}
    }
   }finally{if(seq===id)root.removeAttribute('aria-busy')}
  }
  return load()
 }
 return {mount}
})()

;(()=>{
 const terms=new Map(`数据看板|Dashboard|ダッシュボード|대시보드|Tableau de bord|Panel
自定义看板|Customize dashboard|表示設定|대시보드 설정|Personnaliser|Personalizar
复制看板链接|Copy dashboard link|リンクをコピー|링크 복사|Copier le lien|Copiar enlace
导出 PDF|Export PDF|PDF 出力|PDF 내보내기|Exporter en PDF|Exportar PDF
报告范围|Report scope|対象期間|보고서 범위|Périmètre|Alcance
展示题目|Displayed questions|表示する設問|표시할 질문|Questions affichées|Preguntas visibles
定期报告|Scheduled reports|定期レポート|정기 보고서|Rapports périodiques|Informes periódicos
周报|Weekly|週報|주간|Hebdomadaire|Semanal
月报|Monthly|月報|월간|Mensuel|Mensual
周报和月报|Weekly and monthly|週報と月報|주간 및 월간|Les deux|Ambos
按北京时间统计。开启时生成上期报告，此后每周一或每月一日更新，各保留最近 12 期。|Beijing time. Generates the last period on activation, then every Monday or first day of the month. Keeps 12 of each.|北京時間。設定時に前期分を作成し、毎週月曜または毎月1日に更新。各12期分を保存します。|베이징 시간 기준입니다. 설정 시 지난 기간의 보고서를 생성하고 매주 월요일 또는 매월 1일에 갱신합니다. 각각 12개씩 보관합니다.|Heure de Pékin. Première édition à l’activation, puis chaque lundi ou le premier du mois. Les 12 dernières de chaque série sont conservées.|Hora de Pekín. Se genera el período anterior al activar y luego cada lunes o el primer día del mes. Se guardan 12 de cada tipo.
向有统计权限的团队成员开放往期报告|Let members with statistics access view past reports|集計の閲覧権限を持つメンバーに過去のレポートを公開|통계 권한이 있는 팀원에게 이전 보고서 공개|Partager les archives avec les membres autorisés à voir les statistiques|Mostrar informes anteriores a miembros con acceso a estadísticas
往期报告包含当期全部在线答卷，不受当前筛选影响。|Past reports include all online responses for the period and ignore current filters.|過去のレポートには期間内の全オンライン回答が含まれ、現在の絞り込みは適用されません。|이전 보고서에는 현재 필터와 관계없이 해당 기간의 모든 온라인 응답이 포함됩니다.|Les archives incluent toutes les réponses en ligne de la période, sans les filtres actuels.|Los informes anteriores incluyen todas las respuestas en línea del período sin aplicar los filtros actuales.
看板仅展示汇总数据，不含答卷原文。|Only aggregate data is shown. Written responses are excluded.|集計のみ表示し、回答原文は含みません。|집계만 표시하며 답변 원문은 포함하지 않습니다.|Seules les données agrégées sont affichées, sans réponses libres.|Solo se muestran datos agregados, sin texto libre.
作答人数|Respondents|回答者数|응답자 수|Répondants|Participantes
活跃天数|Active days|回答があった日数|활성 일수|Jours actifs|Días activos
答卷总数|Responses|回答総数|응답 수|Réponses|Respuestas
单日峰值|Daily peak|1日の最多回答数|일일 최대|Pic journalier|Máximo diario
上期答卷|Prior period|前期回答数|지난 기간 응답|Période précédente|Período anterior
仅显示有答卷的日期|Days with responses|回答日のみ|응답일만 표시|Jours avec réponses|Días con respuestas
第一顺位|First choice|第1位|1순위|Premier choix|Primera opción
平均值|Average|平均|평균|Moyenne|Promedio
分组条形图|Grouped bars|グループ別棒グラフ|그룹별 막대|Barres groupées|Barras agrupadas
显示表格|Show table|表を表示|표 보기|Afficher le tableau|Ver tabla
隐藏空分组|Hide empty groups|空のグループを隠す|빈 그룹 숨기기|Masquer les groupes vides|Ocultar grupos vacíos
问卷周报已生成|Weekly report ready|週報が完成しました|주간 보고서 생성 완료|Rapport hebdomadaire prêt|Informe semanal listo
问卷月报已生成|Monthly report ready|月報が完成しました|월간 보고서 생성 완료|Rapport mensuel prêt|Informe mensual listo
更新报告设置|Report settings updated|レポート設定を更新|보고서 설정 변경|Paramètres mis à jour|Configuración actualizada
报告不存在|Report not found|レポートがありません|보고서 없음|Rapport introuvable|Informe no encontrado
报告过长，请减少展示题目|Report too long. Select fewer questions.|設問を減らしてください。|질문 수를 줄여 주세요.|Réduisez le nombre de questions.|Reduce el número de preguntas.
团队模板库|Team templates|チームテンプレート|팀 템플릿|Modèles d’équipe|Plantillas del equipo
计划支持按项目整理和复用问卷模板。|Organize and reuse templates for each project.|プロジェクトごとにテンプレートを整理して再利用します。|프로젝트별 템플릿 정리 및 재사용|Classer et réutiliser les modèles par projet.|Organizar y reutilizar plantillas por proyecto.
数据看板与定期报告|Dashboards and scheduled reports|ダッシュボードと定期レポート|대시보드와 정기 보고서|Tableaux de bord et rapports périodiques|Paneles e informes periódicos
自选展示题目，生成周报和月报，按权限导出 PDF。交叉分析支持分组条形图。|Choose questions, generate weekly and monthly reports and export PDFs with permission. Compare groups with bar charts.|設問を選び、週報・月報を作成して権限に応じて PDF を出力できます。クロス集計にグループ別棒グラフを追加しました。|질문 선택, 주간 및 월간 보고서, 권한별 PDF 내보내기 및 교차 분석 그룹별 막대 차트를 지원합니다.|Choisissez vos questions, créez des rapports hebdomadaires et mensuels, exportez les PDF selon vos droits et comparez les groupes par barres.|Elige preguntas, genera informes semanales y mensuales, exporta PDF según tus permisos y compara grupos con barras.`.split('\n').map(line=>{
  const [key,...row]=line.split('|')
  return [key,row]
 }))
 words(Object.fromEntries([...terms].map(([key,row])=>[key,row[0]])))
 jaWords(Object.fromEntries([...terms].map(([key,row])=>[key,row[1]])))
 const prior=window.extraText
 window.extraText=s=>terms.get(s)?.[['en-US','ja-JP','ko-KR','fr-FR','es-ES'].indexOf(document.documentElement.lang)]??prior?.(s)
})()
