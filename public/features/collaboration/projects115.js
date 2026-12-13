'use strict';
const projects115=(()=>{
 const library=(p,f,action,opts={})=>api('library',{project:p.id,kind:f.kind,action,...opts})
 function publish(p,f){
  popup('团队模板库',`<form id="libPublish"><h3 data-raw>${esc(f.title)}</h3><p class="hint">项目成员可以将最新发布的题目和外观复制到个人草稿。不会复制答卷或收集设置。</p>
   <label>模板分类<input name="category" required maxlength="24" value="${esc(f.template?.category||'')}"></label>
   <button type="submit" class="primary wide">保存到模板库</button></form>`)
  $('#libPublish').onsubmit=async e=>{
   e.preventDefault()
   const form=e.target,b=form.querySelector('button');b.disabled=true
   try{
    await library(p,f,'publish',{category:form.elements.category.value.trim()})
    if(form.isConnected){modal.close();refreshView()}
   }catch(err){if(form.isConnected){b.disabled=false;modal.querySelector('.error').textContent=err.message}}
  }
 }
 function templates(p,body,owner){
  const all=p.forms.filter(f=>f.template)
  const tags=[...new Set(all.map(f=>f.template.category))]
  body.innerHTML=`<div class="libFilters"><input type="search" id="libQuery" aria-label="搜索模板" placeholder="搜索模板" maxlength="64">
   <select id="libCategory" aria-label="模板分类">${optionsHTML([['','全部分类']])}${editorRawOptions(tags.map(t=>[t,t]))}</select>
   <button id="libFavorites" aria-pressed="false">${icon('Star',16)}只看收藏</button></div>
   <div id="libGrid"></div>`
  const grid=$('#libGrid'),starred=$('#libFavorites')
  function draw(){
   const cat=$('#libCategory').value,term=$('#libQuery').value.trim().toLowerCase()
   grid.innerHTML=all.map((f,i)=>{
    const t=f.template
    if(cat&&cat!==t.category||starred.ariaPressed==='true'&&!t.favorite||!f.title.toLowerCase().includes(term))return ''
    const blocked=f.paused||f.noCopy
    return `<article data-lib="${i}"><div class="spread"><small data-raw>${esc(t.category)}</small>
      ${blocked?'':`<button class="plain" data-lib-star aria-label="收藏模板" aria-pressed="${!!t.favorite}">${icon('Star')}</button>`}</div>
      <h3 data-raw>${esc(f.title)}</h3><div class="btns">
      ${blocked?'<small>暂不可用</small>':`<button data-lib-preview>预览</button><button class="primary" data-lib-copy>使用模板</button>`}
      ${owner?'<button class="plain" data-lib-remove aria-label="移除团队模板">'+icon('Trash2')+'</button>':''}</div></article>`
   }).join('')||empty(all.length?'未找到匹配的模板':'项目所有者可从项目问卷添加模板')
  }
  $('#libQuery').oninput=$('#libCategory').onchange=draw
  starred.onclick=()=>{starred.ariaPressed=String(starred.ariaPressed!=='true');draw()}
  grid.onclick=async e=>{
   const b=e.target.closest('button'),card=b?.closest('article')
   if(!card)return
   const f=all[+card.dataset.lib]
   b.disabled=true
   try{
    if(b.hasAttribute('data-lib-preview')){
     const schema=await api('teams',{action:'preview',project:p.id,kind:f.kind})
     if(!schema.noCopy&&b.isConnected)studioPreview({...schema,questions:qsOf(schema)})
     else if(b.isConnected)refreshView()
    }else if(b.hasAttribute('data-lib-star')){
     const value=!f.template.favorite
     await library(p,f,'star',{value})
     if(b.isConnected){
      f.template.favorite=value
      if(starred.ariaPressed==='true')draw()
      else b.ariaPressed=String(value)
     }
    }else if(b.hasAttribute('data-lib-copy')){
     const result=await library(p,f,'copy')
     if(b.isConnected)navigate('/create?draft='+result.key)
    }else{
     popup('移除团队模板',`<p data-raw>${esc(f.title)}</p><p>已创建的草稿不受影响。</p><button id="libRemove" class="primary wide">确认移除</button>`)
     $('#libRemove').onclick=async ev=>{
      const btn=ev.currentTarget;btn.disabled=true
      try{await library(p,f,'remove');if(btn.isConnected){modal.close();refreshView()}}
      catch(err){btn.disabled=false;toast(err.message)}
     }
    }
   }catch(err){toast(err.message)}
   finally{b.disabled=false}
  }
  draw()
 }
 async function alerts(kind,button){
  button.disabled=true
  try{
   const d=await api('reminders',{kind,action:'read'})
   if(!button.isConnected)return
   popup('收集提醒',`<form id="alert115"><h3 data-raw>${esc(session.forms[kind].title)}</h3>
    <p><span>在线答卷</span> · ${d.total} <span>截止时间</span> · ${esc(fmt(d.deadline))}</p>
    <label>收集目标<input id="goal115" type="number" min="0" max="1000000" required value="${d.goal}"></label>
    <small>达到目标时提醒，不会停止收集。填 0 关闭。</small>
    <label>提前提醒<select id="lead115">${optionsHTML([[0,'关闭'],[1,'1 h'],[24,'24 h'],[72,'72 h'],[168,'168 h']],d.hours)}</select></label>
    <p class="hint">站内提醒仅发给自己。提前提醒需要先设置截止时间。</p>
    <button class="primary wide">保存设置</button></form>`)
   $('#alert115').onsubmit=async e=>{
    e.preventDefault()
    const form=e.target,b=form.querySelector('button');b.disabled=true
    try{
     await api('reminders',{kind,action:'save',goal:+$('#goal115').value,hours:+$('#lead115').value,version:d.version})
     if(form.isConnected){modal.close();refreshView()}
    }catch(err){if(form.isConnected){modal.querySelector('.error').textContent=err.message;b.disabled=false}}
   }
  }catch(err){toast(err.message)}
  finally{button.disabled=false}
 }
 const buckets=[['short','少于 30 秒'],['normal','30 秒至 2 分钟'],['long','超过 2 分钟'],['missing','未记录']]
 const bucket=n=>n==null?'missing':n<30?'short':n<=120?'normal':'long'
 function audience(target,ids,answers,questions,details,state){
  const times=ids.map(i=>details[i]?.[3]).filter(n=>Number.isFinite(n)).sort((a,b)=>a-b)
  const n=times.length
  const median=n?(times[Math.floor(n/2)]+times[Math.floor((n-1)/2)])/2:0
  const metrics=[['匹配答卷',ids.length],['已记录时长',n],['平均用时',n?Math.round(times.reduce((a,b)=>a+b,0)/n)+' s':'—'],['时长中位数',n?median+' s':'—']]
  const region=questions.filter(q=>['one','dropdown','yesno','picture'].includes(q.kind))
  const defaultRegion=region.find(q=>/地区|区域|常住|常驻|居住|城市|省份|region|city|location|province/i.test(q.title))||region[0]
  target.innerHTML=`<section class="box brMetrics">${metrics.map(([k,v])=>`<div><span>${k}</span><b>${v}</b></div>`).join('')}</section>
   <div class="brGrid"><section class="box brCard"><h3>填写时长分布</h3><div id="durBars"></div></section>
   <section class="box brCard"><h3>地区与选项分布</h3><p class="hint">按问卷选项统计，不使用 IP 定位。</p>
   <select id="region115" aria-label="分组题目">${optionsHTML([['','选择分组题目']])}${editorRawOptions(region.map(q=>[q.id,q.title]),state.region??defaultRegion?.id)}</select>
   <div id="regionBars"></div></section></div>`
  const bars=(items,raw)=>items.map(([label,count])=>`<div class="brOption"><span ${raw?'data-raw':''}>${esc(label)}</span><b>${count}</b>
   <span>${ratio(count,ids.length)}</span><i><em style="width:${100*count/ids.length}%"></em></i></div>`).join('')
  $('#durBars').innerHTML=bars(buckets.map(([key,name])=>[name,ids.filter(i=>bucket(details[i]?.[3])===key).length]))
  function draw(){
   const q=region.find(q=>q.id===$('#region115').value)
   if(!q){$('#regionBars').innerHTML=region.length?'':empty('暂无可分组的选择题');return}
   const counts=q.options.map(label=>[label,ids.filter(i=>answers[i][q.id]===label).length])
   const missing=ids.length-counts.reduce((total,c)=>total+c[1],0)
   $('#regionBars').innerHTML=bars(counts,true)+(missing?bars([['未答或跳过',missing]]):'')
  }
  $('#region115').onchange=e=>{state.region=e.target.value;draw()};draw()
 }
 return {publish,templates,alerts,audience,buckets,bucket}
})()

;(()=>{
 const terms=new Map(`主题设计|Theme designer|テーマ設定|테마 디자인|Personnalisation|Diseño del tema
字体|Font|フォント|글꼴|Police|Fuente
系统字体|System font|標準フォント|기본 글꼴|Système|Sistema
宋体|Serif|明朝体|명조체|Avec empattements|Serif
等宽字体|Monospace|等幅|고정폭|Chasse fixe|Monoespaciada
背景|Background|背景|배경|Fond|Fondo
纯色|Solid|単色|단색|Uni|Sólido
点阵|Dots|ドット|도트|Points|Puntos
渐变|Gradient|グラデーション|그라데이션|Dégradé|Degradado
横纹|Lines|横線|줄무늬|Lignes|Líneas
主题色|Accent|テーマカラー|테마 색|Couleur|Color
上传封面|Upload cover|表紙を追加|표지 업로드|Ajouter une couverture|Subir portada
移除封面|Remove cover|表紙を削除|표지 삭제|Retirer la couverture|Quitar portada
封面建议使用横图。主题色会按明暗模式自动调整。|Use a landscape image. Colors adapt to the current light or dark mode.|横長の画像がおすすめです。配色は表示モードに合わせて調整します。|가로 사진을 권장합니다. 색상은 화면 모드에 맞게 조정됩니다.|Utilisez une image horizontale. Les couleurs suivent le mode clair ou sombre.|Usa una imagen horizontal. Los colores se adaptan al modo claro u oscuro.
应用主题|Apply theme|テーマを適用|테마 적용|Appliquer|Aplicar tema
恢复默认|Reset|初期設定|기본값|Réinitialiser|Restablecer
逻辑编辑器|Branching logic|分岐設定|분기 설정|Branchement|Lógica de salto
跳题会略过中间题目，目标题仍按显示条件判断。|A jump skips intermediate questions. The destination still follows its display rule.|途中の設問を飛ばし、移動先の表示条件は引き続き適用されます。|중간 질문을 건너뜁니다. 대상 질문의 표시 조건은 유지됩니다.|Les questions intermédiaires sont ignorées. Les conditions de la cible restent actives.|Se omiten las preguntas intermedias. Se respeta la condición de destino.
跳至|Jump to|移動先|이동 대상|Aller à|Saltar a
顺序作答|In sequence|順番どおり|순서대로|Dans l’ordre|En orden
跳题目标或选项无效|Invalid target or choice|移動先または選択肢が無効です|잘못된 대상 또는 선택지|Cible ou choix invalide|Destino u opción no válidos
存为模板|Save template|テンプレートに保存|템플릿 저장|Créer un modèle|Guardar plantilla
编辑分类|Edit category|分類を編集|분류 편집|Modifier la catégorie|Editar categoría
移除团队模板|Remove team template|共有テンプレートを削除|팀 템플릿 삭제|Retirer le modèle|Quitar plantilla
更新团队模板|Team template updated|テンプレートを更新|템플릿 갱신|Modèle actualisé|Plantilla actualizada
从团队模板创建草稿|Draft created from team template|テンプレートから下書きを作成|팀 템플릿에서 초안 생성|Brouillon créé à partir du modèle|Borrador creado con plantilla
模板已移除|Template removed|テンプレートを削除しました|템플릿 삭제됨|Modèle retiré|Plantilla eliminada
模板分类|Category|カテゴリー|분류|Catégorie|Categoría
保存到模板库|Save to library|ライブラリに保存|라이브러리에 저장|Enregistrer le modèle|Guardar en biblioteca
项目成员可以将最新发布的题目和外观复制到个人草稿。不会复制答卷或收集设置。|Members can copy the latest published questions and design into personal drafts. Responses and collection settings stay private.|メンバーは公開中の設問と外観を下書きに複製できます。回答や収集設定は含まれません。|멤버는 게시된 질문과 디자인만 복사할 수 있습니다. 응답과 수집 설정은 포함되지 않습니다.|Les membres peuvent copier les questions publiées et leur apparence. Les réponses et paramètres restent privés.|Los miembros pueden copiar las preguntas publicadas y su diseño. No se copian respuestas ni ajustes de recogida.
项目所有者可从项目问卷添加模板|Owners can add templates from project surveys.|所有者はプロジェクトのアンケートから追加できます。|소유자가 프로젝트 설문에서 추가할 수 있습니다.|Le propriétaire peut ajouter des modèles depuis les enquêtes.|El propietario puede añadir plantillas desde las encuestas.
只看收藏|Favorites|お気に入りのみ|즐겨찾기|Favoris|Favoritas
收藏模板|Favorite template|お気に入り|즐겨찾기|Ajouter aux favoris|Favorita
全部分类|All categories|すべて|전체 분류|Toutes les catégories|Todas las categorías
未找到匹配的模板|No matching templates|該当するテンプレートはありません|일치하는 템플릿 없음|Aucun modèle trouvé|Sin resultados
已创建的草稿不受影响。|Existing drafts are kept.|既存の下書きには影響しません。|기존 초안은 유지됩니다.|Les brouillons sont conservés.|Se conservan los borradores.
收集提醒|Alerts|収集通知|수집 알림|Alertes|Avisos
收集目标|Response goal|目標回答数|응답 목표|Objectif de réponses|Objetivo de respuestas
达到目标时提醒，不会停止收集。填 0 关闭。|Notify at the goal and keep collecting. Set 0 to disable.|目標到達後も収集を続けます。0 で通知を停止します。|목표에 도달해도 계속 수집합니다. 0으로 알림을 끕니다.|La collecte continue après l’alerte. Saisissez 0 pour désactiver.|La recogida continúa. Introduce 0 para desactivar.
提前提醒|Lead time|事前通知|사전 알림|Préavis|Antelación
站内提醒仅发给自己。提前提醒需要先设置截止时间。|Sent to your inbox only. Advance reminders require a deadline.|自分の受信箱にのみ届きます。事前通知には期限が必要です。|본인에게만 알림이 전송됩니다. 사전 알림에는 기한이 필요합니다.|Alertes dans votre boîte uniquement. Le préavis nécessite une échéance.|Solo en tu bandeja. El aviso anticipado requiere una fecha límite.
收集目标已达成|Response goal reached|回答目標を達成|응답 목표 달성|Objectif atteint|Objetivo alcanzado
问卷即将截止|Survey closing soon|まもなく締切|설문 마감 예정|Clôture imminente|Cierre próximo
只看未读|Unread only|未読のみ|읽지 않음|Non lus|Sin leer
暂无未读消息|No unread messages|未読はありません|읽지 않은 메시지 없음|Aucun message non lu|Sin mensajes no leídos
样本分析|Sample analysis|回答分析|표본 분석|Échantillon|Muestra
全部时长|All durations|全所要時間|전체 시간|Toutes durées|Toda duración
少于 30 秒|Under 30 s|30秒未満|30초 미만|Moins de 30 s|Menos de 30 s
30 秒至 2 分钟|30 s – 2 min|30秒～2分|30초~2분|30 s à 2 min|30 s a 2 min
超过 2 分钟|Over 2 min|2分超|2분 초과|Plus de 2 min|Más de 2 min
匹配答卷|Matches|該当回答|일치 응답|Réponses retenues|Coincidencias
已记录时长|Timed responses|時間記録済み|시간 기록 수|Durées connues|Con duración
平均用时|Mean time|平均時間|평균 시간|Temps moyen|Tiempo medio
时长中位数|Median time|時間中央値|중앙값|Temps médian|Mediana
填写时长分布|Response duration|所要時間分布|응답 시간 분포|Durée de réponse|Tiempo de respuesta
地区与选项分布|Regions and choices|地域と選択肢|지역 및 선택지|Régions et options|Regiones y opciones
按问卷选项统计，不使用 IP 定位。|Uses answers only. No IP geolocation.|回答のみを使用し、IP で地域を特定しません。|응답만 사용하며 IP 위치 추적은 하지 않습니다.|Basé sur les réponses, sans géolocalisation IP.|Según las respuestas, sin geolocalización por IP.
分组题目|Group by question|集計設問|그룹 질문|Question de regroupement|Pregunta de agrupación
选择分组题目|Select a question|設問を選択|질문 선택|Choisir une question|Seleccionar pregunta
暂无可分组的选择题|No eligible choice questions|対象設問はありません|해당 질문 없음|Aucune question applicable|Sin preguntas compatibles
未答或跳过|Skipped|未回答|건너뜀|Sans réponse|Omitidas
问卷质量检查|Survey quality checks|品質チェック|품질 검사|Contrôle qualité|Control de calidad
发布前检查逻辑路径和移动端可读性。|Check paths and mobile readability before publishing.|公開前に分岐とモバイル表示を確認します。|게시 전 분기와 모바일 가독성을 확인합니다.|Vérifier les parcours et la lisibilité sur mobile avant publication.|Comprobar rutas y legibilidad móvil antes de publicar.
团队模板、问卷设计与收集提醒|Team templates, design and alerts|チームテンプレート・デザイン・通知|팀 템플릿, 디자인 및 알림|Modèles, thèmes et alertes|Plantillas, diseño y avisos
复用项目模板，自定义问卷封面与跳题逻辑。支持收集提醒、地区分组和填写时长分析。|Reuse templates, customize covers and skip logic, set collection alerts and analyze regions and response times.|テンプレートの再利用、表紙と分岐の設定、収集通知、地域と回答時間の分析に対応しました。|템플릿 재사용, 표지와 분기 편집, 수집 알림, 지역 및 응답 시간 분석.|Modèles réutilisables, couvertures et parcours personnalisés, alertes et analyse des régions et durées.|Plantillas, portadas, saltos, alertas y análisis por región y duración.`.split('\n').map(row=>{
  const [key,...languages]=row.split('|')
  return [key,languages]
 }))
 words(Object.fromEntries([...terms].map(([key,v])=>[key,v[0]])))
 jaWords(Object.fromEntries([...terms].map(([key,v])=>[key,v[1]])))
 const prior=window.extraText
 const lookup=s=>{
  const [key,...rest]=s.trim().split(' · ')
  const value=terms.get(key)?.[['en-US','ja-JP','ko-KR','fr-FR','es-ES'].indexOf(document.documentElement.lang)]
  if(value)return [value,...rest].join(' · ')
 }
 window.extraText=s=>typeof s==='string'?lookup(s)??prior?.(s):prior?.(s)
 const notice=/^(收集目标已达成|问卷即将截止) · (.+)$/
 wordsPattern(notice,s=>lookup(s))
 jaPattern(notice,s=>lookup(s))
})()
