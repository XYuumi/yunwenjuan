'use strict';
;(()=>{
 const translations=new Map(`批量编辑、分组分析与账号安全|Bulk editing, group reports and account security|一括編集・グループ比較・アカウント保護|일괄 편집, 그룹 보고서와 계정 보안|Édition groupée, rapports et sécurité|Edición por lotes, informes y seguridad
支持题组编辑、组合条件、随机顺序和选项配额。新增分组报表、品牌页面与二次验证，优化手机填写与暂存体验。|Edit groups of questions, combine conditions, shuffle items and set quotas. Compare groups, customize branding and enable two-factor authentication. Improved mobile forms and autosave.|複合条件、ランダム表示、選択肢別の定員、グループ別レポート、ブランド設定と二要素認証に対応。スマホでの回答と一時保存を改善しました。|일괄 편집, 복합 조건, 무작위 표시, 할당량, 그룹 보고서, 브랜드 설정 및 2단계 인증을 지원합니다. 모바일 응답과 임시 저장을 개선했습니다.|Édition groupée, conditions multiples, ordre aléatoire, quotas, rapports par groupe, personnalisation et double authentification. Amélioration du formulaire mobile.|Edición por lotes, condiciones combinadas, orden aleatorio, cupos, informes por grupos, marca y verificación en dos pasos. Mejoras para móviles y autoguardado.
接下来将集中修复已知问题，逐项检查手机和电脑上的操作体验。|Maintenance will focus on known issues and testing desktop and mobile workflows.|既知の問題の修正とスマホ・パソコンの動作確認に集中します。|알려진 문제 해결과 모바일 및 PC 테스트에 집중합니다.|Priorité aux correctifs et aux tests sur mobile et ordinateur.|Prioridad a las correcciones y las pruebas en móviles y ordenadores.
等待填写|Ready to save|入力待ち|입력 대기|En attente|En espera
未开启暂存|Autosave off|一時保存オフ|자동 저장 꺼짐|Sauvegarde désactivée|Autoguardado desactivado
使用二次验证|Use two-factor authentication|二要素認証を使う|2단계 인증 사용|Utiliser la double authentification|Usar verificación en dos pasos
退出此设备|Sign out device|この端末からログアウト|기기 로그아웃|Déconnecter|Cerrar sesión
从新的浏览器或网络登录时，消息中心会提醒你。|Your inbox will alert you to sign-ins from a new browser or network.|新しいブラウザやネットワークからのログインは受信箱に通知されます。|새 브라우저나 네트워크에서 로그인하면 알림이 전송됩니다.|Votre messagerie vous avertira en cas de nouveau navigateur ou réseau.|Recibirás un aviso al acceder desde otro navegador o red.
检测到新的登录环境，请核对登录设备|New sign-in environment. Check your devices.|新しい環境からのログインです。端末を確認してください。|새 로그인 환경입니다. 기기를 확인하세요.|Nouvelle connexion. Vérifiez vos appareils.|Nuevo entorno de acceso. Revisa los dispositivos.
动态口令或恢复码|Authenticator or recovery code|認証コードまたは復旧コード|인증 코드 또는 복구 코드|Code de vérification ou de secours|Código de autenticación o recuperación
请输入动态口令或恢复码|Enter your authenticator or recovery code|認証コードまたは復旧コードを入力してください|인증 코드 또는 복구 코드를 입력하세요|Saisissez un code de vérification ou de secours|Introduce el código de autenticación o recuperación
动态口令或恢复码无效|Invalid authenticator or recovery code|認証コードまたは復旧コードが無効です|잘못된 인증 코드 또는 복구 코드|Code incorrect|Código no válido
扫码或将密钥手动录入验证器，10 分钟内有效。|Scan or enter the key in your authenticator within 10 minutes.|10分以内に認証アプリで読み取るかキーを入力してください。|10분 이내에 스캔하거나 인증 앱에 키를 입력하세요.|Scannez ou saisissez la clé dans votre application sous 10 minutes.|Escanea o introduce la clave en la aplicación en 10 minutos.
品牌页面|Branded pages|ブランド設定|브랜드 페이지|Personnalisation|Páginas de marca
登录页标题|Sign-in heading|ログイン見出し|로그인 제목|Titre de connexion|Título de acceso
登录页说明|Sign-in description|ログイン説明|로그인 안내|Description de connexion|Descripción de acceso
问卷页署名|Survey signature|アンケート署名|설문 서명|Signature du questionnaire|Firma de la encuesta
提交成功标题|Confirmation heading|送信後の見出し|제출 완료 제목|Titre de confirmation|Título de confirmación
提交成功说明|Confirmation message|送信後の説明|제출 완료 메시지|Message de confirmation|Mensaje de confirmación
品牌色|Brand color|ブランドカラー|브랜드 색상|Couleur de marque|Color de marca
运营数据|Platform analytics|運営データ|운영 데이터|Statistiques du site|Estadísticas del sitio
平台现状|Platform overview|プラットフォーム概要|플랫폼 현황|Vue d’ensemble|Resumen de la plataforma
已开启定期报告|Scheduled reports|定期レポート有効|정기 보고서 활성|Rapports planifiés|Informes programados
填写转化|Response funnel|回答の転換率|응답 전환|Parcours de réponse|Conversión de respuestas
按首次打开时间统计访问记录，同一填写记录只计一次。|Each session is counted once, by first open date.|初回アクセス日を基準に各回答セッションを1回だけ集計します。|처음 연 날짜를 기준으로 세션당 한 번만 집계합니다.|Chaque session est comptée une seule fois à sa date d’ouverture.|Cada sesión se cuenta una vez según la fecha de apertura.
问卷回收排行|Top surveys by responses|回答数ランキング|응답 수 순위|Enquêtes les plus renseignées|Encuestas con más respuestas
运营待办|Pending actions|対応待ち|처리 대기|Actions en attente|Acciones pendientes
较上期|vs. prior period|前期比|이전 기간 대비|Par rapport à la période précédente|Frente al periodo anterior
导出 CSV|Export CSV|CSV 出力|CSV 내보내기|Exporter en CSV|Exportar CSV
近 90 天|Last 90 days|過去90日間|최근 90일|90 derniers jours|Últimos 90 días
报告订阅|Report subscriptions|レポート購読|보고서 구독|Abonnements aux rapports|Suscripciones a informes
周报和月报|Weekly and monthly|週次・月次|주간 및 월간|Hebdomadaire et mensuel|Semanal y mensual
订阅只更改本人的站内提醒。生成周期由问卷发布者设置。|Only your in-app alerts change. The survey owner sets the report schedule.|ご自身のサイト内通知のみ変更します。配信周期は作成者が設定します。|내 사이트 알림만 변경됩니다. 보고서 주기는 게시자가 정합니다.|Seules vos notifications sur le site changent. Le propriétaire définit la fréquence des rapports.|Solo cambian tus avisos en la web. El autor define la frecuencia del informe.
搜索问卷或项目|Search surveys or projects|アンケート・プロジェクト検索|설문 또는 프로젝트 검색|Rechercher une enquête ou un projet|Buscar encuesta o proyecto
生成周期|Report frequency|作成周期|생성 주기|Fréquence des rapports|Frecuencia del informe
前往看板设置|Dashboard settings|ダッシュボード設定へ|대시보드 설정|Paramètres du tableau de bord|Ajustes del panel
搜索消息|Search messages|メッセージ検索|메시지 검색|Rechercher des messages|Buscar mensajes
消息类型|Message type|メッセージの種類|메시지 유형|Type de message|Tipo de mensaje
全部消息|All messages|全メッセージ|모든 메시지|Tous les messages|Todos los mensajes
团队任务|Team tasks|チームタスク|팀 작업|Tâches d’équipe|Tareas del equipo
其他通知|Other alerts|その他の通知|기타 알림|Autres notifications|Otros avisos
暂无匹配的消息|No matching messages|一致するメッセージなし|일치하는 메시지 없음|Aucun message trouvé|No hay mensajes coincidentes
图表与排版|Charts and layout|グラフとレイアウト|차트 및 레이아웃|Graphiques et mise en page|Gráficos y diseño
默认图表|Default chart|既定のグラフ|기본 차트|Graphique par défaut|Gráfico predeterminado
数据表|Data table|データ表|데이터 표|Tableau de données|Tabla de datos
报告配色|Report colors|レポート配色|보고서 색상|Couleurs du rapport|Colores del informe
看板排版|Dashboard layout|表示レイアウト|대시보드 레이아웃|Disposition du tableau|Diseño del panel
自动分栏|Automatic columns|自動段組み|자동 열|Colonnes automatiques|Columnas automáticas
单列|Single column|1列|한 열|Une colonne|Una columna
显示回收趋势|Show response trend|回答推移を表示|응답 추이 표시|Afficher la tendance|Mostrar tendencia
PDF 每题另起一页|New PDF page per question|PDF で設問ごとに改ページ|PDF 질문별 새 페이지|Nouvelle page PDF par question|Nueva página PDF por pregunta
逐题图表|Chart by question|設問別グラフ|질문별 차트|Graphique par question|Gráfico por pregunta
跟随默认|Use default|既定に従う|기본값 사용|Par défaut|Predeterminado
多选题保留条形图或数据表。设置仅保存在当前浏览器。|Multiple answers use bars or tables. Settings are saved only in this browser.|複数回答は棒グラフまたは表で表示します。設定はこのブラウザにのみ保存されます。|복수 응답은 막대나 표로 표시합니다. 설정은 이 브라우저에만 저장됩니다.|Les réponses multiples utilisent des barres ou un tableau. Réglages enregistrés dans ce navigateur uniquement.|Las respuestas múltiples usan barras o tablas. Los ajustes se guardan solo en este navegador.
应用设置|Apply settings|設定を適用|설정 적용|Appliquer les réglages|Aplicar ajustes
讨论与任务|Discussion and tasks|議論とタスク|토론 및 작업|Discussions et tâches|Debates y tareas
分派任务|Assign task|タスクを割り当てる|작업 배정|Attribuer une tâche|Asignar tarea
执行人|Assignee|担当者|담당자|Responsable|Responsable
重开任务|Reopen task|再開|다시 열기|Rouvrir la tâche|Reabrir tarea
完成任务|Complete task|完了にする|완료 처리|Terminer la tâche|Completar tarea
发表评论|Post a comment|コメント投稿|댓글 작성|Commenter|Comentar
仅评论|Comments only|コメントのみ|댓글만|Commentaires seuls|Solo comentarios
我的待办|My pending tasks|未完了の担当タスク|내 대기 작업|Mes tâches en cours|Mis tareas pendientes
讨论内容|Discussion|内容|토론 내용|Discussion|Debate
写下讨论内容或工作要求|Write a comment or task description|コメントや作業内容を入力|댓글 또는 작업 내용 작성|Votre commentaire ou description de tâche|Escribe un comentario o una tarea
项目成员可见，请勿填写答卷隐私信息。|Visible to project members. Omit private response data.|メンバーに公開されます。個人情報は入力しないでください。|프로젝트 멤버에게 공개됩니다. 개인정보를 입력하지 마세요.|Visible par les membres. Évitez toute donnée personnelle.|Visible para el equipo. Omite los datos personales.
提交内容|Post|投稿|게시|Publier|Publicar
暂无相关讨论或任务|No discussions or tasks found|関連する議論やタスクはありません|관련 토론이나 작업 없음|Aucune discussion ou tâche|No hay debates ni tareas
项目中还没有问卷|No surveys in this project yet|アンケートがまだありません|설문이 아직 없습니다|Aucune enquête dans ce projet|Este proyecto no tiene encuestas
问卷整理、团队任务与报告订阅|Survey folders, tasks and subscriptions|アンケート整理・チームタスク・レポート購読|설문 정리, 팀 작업 및 보고서 구독|Classement, tâches et abonnements|Organización, tareas y suscripciones
批量整理问卷，分派团队任务，订阅周报和月报。新增报告排版、问卷主题预设和管理员运营数据。|Organize surveys in bulk, assign team tasks, subscribe to reports and customize layouts. New survey themes and platform metrics.|一括整理、タスクの割り当て、週報と月報の購読、レポートの書式、テーマと運営指標に対応しました。|일괄 관리, 작업 배정, 보고서 구독, 레이아웃, 설문 테마 및 운영 지표를 지원합니다.|Gérez les enquêtes par lots, attribuez des tâches et abonnez-vous aux rapports. Nouveaux thèmes, mises en page et indicateurs.|Organiza encuestas por lotes, asigna tareas y suscríbete a informes. Nuevos temas, diseños e indicadores.
报告对比、逻辑视图与大屏设置|Report comparisons, logic maps and display settings|レポート比較・分岐図・表示設定|보고서 비교, 분기 지도 및 화면 설정|Comparaison, parcours et affichage|Comparación, rutas y visualización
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
