'use strict';
;(()=>{
 const translations=new Map(`报告对比、逻辑视图与大屏设置|Report comparisons, logic maps and display settings|レポート比較・分岐図・表示設定|보고서 비교, 분기 지도 및 화면 설정|Comparaison, parcours et affichage|Comparación, rutas y visualización
并排查看两期报告，试走问卷分支，自定义大屏布局与轮播，在团队动态中定位问卷。|Compare two reports, trace survey paths, customize the live dashboard and find surveys in team activity.|2期間の比較、分岐の確認、モニター設定とチーム履歴からの移動に対応しました。|기간 비교, 설문 경로 확인, 대시보드 설정 및 팀 활동 검색을 지원합니다.|Comparez deux périodes, testez les parcours, configurez le tableau et retrouvez les enquêtes de votre équipe.|Compara dos períodos, prueba rutas, configura el panel y encuentra encuestas en la actividad del equipo.
大屏设置|Display settings|モニター設定|화면 설정|Affichage|Pantalla
大屏布局|Dashboard layout|レイアウト|레이아웃|Disposition|Diseño
趋势与题目|Trend and question|推移と質問|추이 및 질문|Tendance et question|Tendencia y pregunta
聚焦题目|Question only|質問のみ|질문만|Question seule|Solo pregunta
大屏配色|Color palette|配色|색상|Palette|Paleta
海蓝|Ocean|海色|바다|Océan|Océano
青绿|Jade|翡翠|청록|Jade|Jade
鸢紫|Iris|菖蒲|보라|Iris|Iris
收集日|Days with responses|回答日数|응답일|Jours de collecte|Días de recogida
自动轮播|Slide rotation|自動切替|자동 전환|Défilement|Rotación
刷新间隔|Refresh interval|更新間隔|새로고침 간격|Intervalle|Intervalo
设置保存在当前浏览器|Saved in this browser|このブラウザーに保存|이 브라우저에 저장|Enregistré dans ce navigateur|Guardado en este navegador
恢复默认|Reset to defaults|初期設定に戻す|기본값 복원|Réinitialiser|Restablecer
暂停轮播|Pause slides|切替を停止|전환 일시 중지|Mettre en pause|Pausar
继续轮播|Resume slides|切替を再開|전환 재개|Reprendre|Reanudar
最近 7 个收集日|Last 7 days with responses|直近の回答日（7日分）|최근 응답일 7일|7 derniers jours avec réponses|Últimos 7 días con respuestas
报告订阅|Report subscriptions|レポート購読|보고서 구독|Abonnements|Suscripciones
按项目选择想接收的报告和提醒。|Choose reports and reminders per project.|プロジェクト別にレポートと通知を選択します。|프로젝트별 보고서와 알림을 선택합니다.|Choisissez les rapports et rappels par projet.|Elige informes y avisos por proyecto.
发布检查|Preflight checks|公開前チェック|게시 전 확인|Vérifier avant publication|Comprobar antes de publicar
题目标题重复|Duplicate question title|質問のタイトルが重複しています|질문 제목 중복|Titre en double|Título de pregunta duplicado
文字较长，请检查手机预览|Check long text on mobile|長文をスマホで確認してください|긴 텍스트를 모바일에서 확인하세요|Vérifiez les textes longs sur mobile|Comprueba el texto largo en móvil
单页题目较多，建议分页|Consider splitting this page|ページの分割をおすすめします|페이지 분할 권장|Pensez à diviser cette page|Considera dividir la página
触发条件会跳过本题|The condition skips this question|表示条件によりこの質問がスキップされます|조건에 따라 이 질문을 건너뜁니다|La condition saute cette question|La condición omite esta pregunta
需修正|Needs attention|要修正|수정 필요|À corriger|Por corregir
优化建议|Suggestions|改善案|개선 제안|Suggestions|Sugerencias
未发现明显问题|No issues found|問題は見つかりませんでした|문제 없음|Aucun problème détecté|Sin problemas detectados
复制邀请语|Copy invitation|招待文をコピー|초대 문구 복사|Copier l’invitation|Copiar invitación
邀请语|Invitation|招待文|초대 문구|Invitation|Invitación
系统分享|Share via device|端末で共有|기기로 공유|Partager|Compartir
长按保存海报|Show poster to save|長押し保存用ポスター|길게 눌러 포스터 저장|Afficher l’affiche à enregistrer|Mostrar cartel para guardar
同一 IP 在同一分钟提交至少 3 份|3+ responses from one IP in the same minute|同一IPから同じ分に3件以上|같은 IP에서 같은 분에 3건 이상|Au moins 3 réponses par IP dans la même minute|3 o más respuestas por IP en el mismo minuto
矩阵至少五项全部同分|Same score on all 5+ matrix rows|5項目以上の全行が同じ点数|5개 이상 모든 행에 같은 점수|Même note sur les 5 lignes ou plus|Misma nota en las 5 filas o más
多项提示|Multiple signals|複数の注意点|여러 신호|Plusieurs signaux|Varias señales
有复核提示|Flagged for review|要確認|검토 권장|À vérifier|Por revisar
有提示且未处理|Pending review|未確認|검토 대기|En attente|Pendientes
提示仅供人工核对，不会改变统计结果。共享网络可能产生相同 IP。|Signals do not change counts. Shared networks can use the same IP.|確認用の目安で集計には影響しません。共有回線ではIPが同じ場合があります。|검토용이며 집계에 영향이 없습니다. 공유망에서는 IP가 같을 수 있습니다.|Les signaux ne modifient pas les résultats. Un réseau peut partager une IP.|Las señales no alteran los resultados. Una red puede compartir IP.
数据大屏|Live dashboard|ライブモニター|실시간 대시보드|Tableau en direct|Panel en vivo
自动刷新|Auto-refresh|自動更新|자동 새로고침|Actualisation auto|Actualizar automáticamente
最近 14 个收集日|Last 14 days with responses|直近の回答日（14日分）|최근 응답일 14일|14 derniers jours avec réponses|Últimos 14 días con respuestas
全部操作|All events|すべての操作|모든 작업|Toutes les actions|Todas las acciones
操作人|Actor|操作者|작업자|Auteur|Usuario
操作类型|Event|操作種別|작업 유형|Action|Acción
导出 CSV|Export CSV|CSV出力|CSV 내보내기|Exporter en CSV|Exportar CSV
导出操作日志|Export activity log|操作ログ出力|작업 로그 내보내기|Exporter le journal|Exportar registro
最多导出 5000 条，请缩小范围|Narrow your search to 5,000 entries or fewer.|5,000件以内に絞ってください。|5,000개 이하로 필터링하세요.|Limitez la recherche à 5 000 lignes.|Limita la búsqueda a 5000 filas.
发布检查、答卷复核与数据大屏|Preflight checks, reviews and live dashboards|公開前チェック、回答確認とモニター|게시 전 확인, 응답 검토 및 대시보드|Vérifications, réponses et suivi en direct|Validación, revisión y panel en vivo
检查题目与跳题路径，按提示复核答卷。新增自动刷新大屏、多语言分享链接和日志筛选导出。|Check branching, review flagged responses and monitor results. Share localized links and export filtered activity logs.|分岐の確認、回答の再確認、自動更新モニター、多言語リンクと操作ログ出力に対応しました。|질문 분기와 응답을 검토하고 실시간 결과를 확인하세요. 다국어 링크와 로그 내보내기를 지원합니다.|Vérifiez les branchements et les réponses. Suivez la collecte, partagez des liens multilingues et exportez le journal filtré.|Revisa los saltos y las respuestas. Sigue la recopilación, comparte enlaces multilingües y exporta registros filtrados.`.split('\n').map(row=>{
  const [key,...values]=row.split('|')
  return [key,values]
 }))
 words(Object.fromEntries([...translations].map(([k,v])=>[k,v[0]])))
 jaWords(Object.fromEntries([...translations].map(([k,v])=>[k,v[1]])))
 const prior=window.extraText
 window.extraText=text=>{
  if(typeof text==='string'){
   const [key,...tail]=text.trim().split(' · ')
   const locale=['en-US','ja-JP','ko-KR','fr-FR','es-ES'].indexOf(document.documentElement.lang)
   const value=translations.get(key)?.[locale]
   if(value)return [value,...tail].join(' · ')
  }
  return prior?.(text)
 }
})()
