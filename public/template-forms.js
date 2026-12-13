'use strict'
// Catalog IDs are stable across locales. Build fresh objects on every call so
// editing a draft cannot modify the catalog or another preview.
window.templateQuestions=function templateQuestions(index){
 const i=Number(index)
 if(!Number.isInteger(i)||i<0||i>=templates.length)return []
 const [, ,first,choices,second,checks,comment]=window.portalTemplate?.(i)||templates[i]
 const local=window.L
 const make=(kind,title,required=true)=>({kind,title,required})
 const single=()=>({...make('one',first),options:choices.split('|')})
 const dropdown=()=>({...single(),kind:'dropdown'})
 const multi=(required=false)=>({...make('multi',second,required),options:checks.split('|')})
 const text=(title=comment)=>make('text',title,false)
 const notes=()=>make('long',comment,false)
 const rating=title=>make('rating',title)
 const nps=title=>make('nps',title,false)
 const date=title=>make('date',title,false)
 const email=title=>make('email',title,false)
 const number=(title,minimum,maximum,required=false)=>({...make('number',title,required),minimum,maximum})
 // Yes/no values are canonical server values. The answer page localizes labels.
 const yesno=title=>({...make('yesno',title),options:['是','否']})
 const matrix=(title,...factors)=>({...make('matrix',title),factors})
 const groupSize=()=>number(local('包括您本人，共有几位参加？','How many people are attending, including you?','ご本人を含めて何名で参加しますか？'),1,20,true)
 const nickname=()=>make('text',comment)
 const book=()=>text(local('您想推荐的书名是什么？','Which book would you recommend?','おすすめの本のタイトルを教えてください。'))
 const plans=[
  // Services, events, research and education
  ()=>[rating(first),multi(),matrix(local('请评价这次服务的具体表现','How well did the service meet your needs?','今回のサービスについてお聞かせください。'),
    local('工作人员理解了我的需求','The team understood my needs.','担当者は要望を理解していた'),
    local('我得到了及时的答复','I received a timely reply.','回答は迅速だった'),
    local('给出的建议切实可行','The advice was practical.','提案が役に立った')),
   nps(local('您有多大可能向朋友推荐这项服务？','How likely are you to recommend this service to a friend?','このサービスを友人に勧めたいと思いますか？')),notes()],
  ()=>[nickname(),single(),multi(),groupSize(),email(local('如需接收活动通知，请填写邮箱','Email address for event updates, if desired','案内を希望する場合はメールアドレスをご記入ください。'))],
  ()=>[dropdown(),multi(true),yesno(local('您是否愿意试用产品原型？','Would you try a prototype?','試作品を使ってみたいですか？')),notes()],
  ()=>[single(),rating(local('您对课程的整体满意度如何？','How satisfied are you with the course overall?','授業全体の満足度を教えてください。')),multi(),
   matrix(local('您如何评价课程安排？','How well was the course organized?','授業の構成についてお聞かせください。'),
    local('课程目标清楚','The learning objectives were clear.','学習目標が明確だった'),
    local('练习有助于理解知识点','Exercises helped me understand the material.','演習が理解に役立った'),
    local('学习进度适合我','The pace was right for me.','進度が自分に合っていた')),notes()],
  ()=>[single(),matrix(local('请评价日常工作体验','How do you feel about your day-to-day work?','日々の業務についてお聞かせください。'),
    local('我了解工作的优先级','I know which tasks to prioritize.','仕事の優先順位が明確だ'),
    local('遇到困难时我能获得支持','I can get help when I need it.','必要なときに支援が得られる'),
    local('我有机会学习新技能','I have opportunities to learn new skills.','新しい技能を学ぶ機会がある')),
   multi(),notes()],
  ()=>[text(local('社团内希望使用的昵称','Preferred club nickname','サークルでのニックネーム')),dropdown(),multi(true),yesno(local('您想参加社团体验日吗？','Would you like to attend a club trial day?','体験会に参加したいですか？')),notes()],
  ()=>[single(),text(),multi(),yesno(local('您是否能凭标志认出我们的品牌？','Can you recognize our brand by its logo?','ロゴだけで当ブランドを見分けられますか？'))],
  ()=>[multi(true),single(),number(local('每次培训多长时间比较合适（分钟）？','How many minutes should a training session last?','1回の研修は何分が適切ですか？'),10,480),notes()],
  ()=>[dropdown(),nickname(),multi(),email(local('如需接收讲座资料，请填写邮箱','Email address for the webinar materials, if desired','資料を希望する場合はメールアドレスをご記入ください。'))],
  ()=>[single(),multi(true),number(local('过去 30 天，您购买过几次这类商品？','How many times did you buy this type of product in the past 30 days?','過去30日間にこの種類の商品を何回購入しましたか？'),0,500),text()],
  ()=>[multi(true),single(),date(local('最早可以参加志愿服务的日期','Earliest date you can volunteer','参加できる最初の日付')),number(local('每次可以服务几小时？','How many hours can you volunteer per shift?','1回あたり何時間参加できますか？'),0.5,12),notes()],
  ()=>[single(),rating(local('您对本次售后服务的满意度如何？','How satisfied were you with the support you received?','今回のサポートの満足度を教えてください。')),multi(),yesno(local('处理过程中是否清楚说明了下一步？','Were the next steps clearly explained?','次の手順について明確な説明がありましたか？')),notes()],
  // Voting
  ()=>[single(),multi(true),yesno(local('你愿意协助组织这次活动吗？','Would you help organize the outing?','企画の運営に協力できますか？')),text()],
  ()=>[single(),multi(),text(local('请为所选主题拟一句宣传语','Suggest a slogan for the theme you chose.','選んだテーマのキャッチコピーをご提案ください。')),notes()],
  ()=>[dropdown(),book(),multi(),yesno(local('你愿意为推荐的书做导读吗？','Would you lead a discussion of your recommended book?','おすすめの本を紹介する役を引き受けられますか？'))],
  ()=>[single(),rating(local('你对所选作品的完成度是否满意？','How satisfied are you with the execution of your chosen entry?','選んだ作品の完成度に満足していますか？')),multi(),text()],
  // Product, shopping and campus research
  ()=>[number(local('您实际试用了多少天？','How many days did you try the product?','製品を何日間試しましたか？'),1,365),single(),multi(),nps(local('您有多大可能向他人推荐这款产品？','How likely are you to recommend the product to others?','この製品をほかの人に勧めたいと思いますか？')),notes()],
  ()=>[dropdown(),multi(true),rating(local('您对上次使用该渠道购物的体验是否满意？','How satisfied were you with your last purchase through this channel?','この購入経路を前回使った際の満足度を教えてください。')),notes()],
  ()=>[number(first,0,7,true),multi(),yesno(local('您有固定的阅读时间吗？','Do you set aside a regular time for reading?','決まった読書時間がありますか？')),notes()],
  ()=>[single(),multi(),number(local('您每周能安排多少小时在线学习？','How many hours can you spend learning online each week?','週に何時間オンライン学習ができますか？'),0,168),yesno(local('您需要离线学习资料吗？','Do you need learning materials for offline use?','オフラインで使える教材が必要ですか？')),notes()],
  ()=>[dropdown(),multi(true),matrix(local('请评价常用学习场所的条件','How well does your usual study space meet your needs?','よく使う自習場所についてお聞かせください。'),
   local('需要时能找到座位','I can find a seat when I need one.','必要なときに席が見つかる'),
   local('周围环境适合专注学习','The surroundings help me concentrate.','集中して学べる環境だ'),
   local('开放时间合适','The opening hours work for me.','利用可能な時間帯が自分に合っている')),notes()],
  ()=>[multi(true),dropdown(),date(local('希望从哪一天开始参加实践？','When would you like to start fieldwork?','実習の開始希望日を教えてください。')),notes()],
  // Service and teamwork feedback
  ()=>[date(local('本次到店日期','Date of your visit','来店日')),rating(first),multi(),
   nps(local('您有多大可能向朋友推荐这家门店？','How likely are you to recommend this store to a friend?','この店舗を友人に勧めたいと思いますか？')),notes()],
  ()=>[single(),multi(),rating(local('您对客服的沟通方式是否满意？','How satisfied were you with the way the agent communicated?','担当者の説明や対応に満足していますか？')),notes()],
  ()=>[single(),yesno(local('收到商品时，外包装是否完好？','Was the packaging intact on arrival?','届いたときに外装は無傷でしたか？')),multi(),
   rating(local('您对本次配送的整体满意度如何？','How satisfied were you with this delivery overall?','今回の配送全体の満足度を教えてください。')),notes()],
  ()=>[single(),multi(),matrix(local('请评价入职引导','How well did onboarding prepare you?','入社時の案内についてお聞かせください。'),
   local('我知道如何申请所需工具','I know how to request the tools I need.','必要なツールの申請方法が分かる'),
   local('我知道遇到问题时应该联系谁','I know whom to ask for help.','困ったときの相談先が分かる'),
   local('入职资料便于查阅','Onboarding materials are easy to find.','入社時の資料を探しやすい')),notes()],
  ()=>[single(),number(local('您认为这次会议安排多少分钟合适？','How many minutes would have been enough for this meeting?','今回の会議には何分が適切でしたか？'),5,480),yesno(local('会议结束时，后续行动是否明确？','Were the next steps clear when the meeting ended?','会議終了時に次の行動が明確でしたか？')),multi(),notes()],
  ()=>[dropdown(),matrix(local('请评价近期的协作过程','How did recent collaboration go?','最近の連携状況についてお聞かせください。'),
   local('各方对交付目标有共识','We agreed on the deliverables.','成果物の認識が一致していた'),
   local('任务负责人明确','Task ownership was clear.','各作業の担当者が明確だった'),
   local('变化能及时传达','Changes were communicated promptly.','変更が速やかに共有された')),multi(),notes()],
  // Registrations. Contact information is optional and includes a purpose.
  ()=>[single(),nickname(),multi(),email(local('如需接收会议日程，请填写邮箱','Email address for the conference schedule, if desired','日程表を希望する場合はメールアドレスをご記入ください。')),text(local('希望与嘉宾讨论的话题','A topic you would like to discuss with the speakers','登壇者と話したいテーマ'))],
  ()=>[date(local('计划来访的日期','Planned visit date','来校希望日')),dropdown(),groupSize(),multi(),notes()],
  ()=>[nickname(),dropdown(),multi(true),yesno(local('是否首次参加这类手作课程？','Is this your first time taking this type of workshop?','この種類の教室は初めてですか？'))],
  ()=>[dropdown(),multi(),number(local('您每周能为项目投入几小时？','How many hours can you dedicate to the project each week?','週に何時間プロジェクトに参加できますか？'),0,168),date(local('最早可加入项目的日期','Earliest project start date','参加できる最初の日付')),notes()],
  ()=>[make('text',local('读书会中使用的昵称','Your book club nickname','読書会でのニックネーム')),single(),multi(true),book(),yesno(local('是否愿意轮流主持读书会？','Would you take a turn hosting the book club?','持ち回りで司会を担当できますか？'))],
  ()=>[dropdown(),multi(true),yesno(local('能否参加赛前岗位培训？','Can you attend the pre-event training session?','大会前の担当者研修に参加できますか？')),number(local('单次值班最多能安排几小时？','How many hours could you cover in a single shift?','1回の当番で最大何時間参加できますか？'),0.5,12),notes()],
  // Team, community and design polls
  ()=>[single(),number(local('希望每次运动持续多少分钟？','How many minutes should each session last?','1回の運動時間は何分がよいですか？'),10,240),multi(true),text()],
  ()=>[single(),multi(),yesno(local('您愿意在分享会上进行演示吗？','Would you be willing to give a demonstration?','当日に実演を担当できますか？')),notes()],
  ()=>[single(),multi(),date(local('以上时段都不便时，您建议改在哪一天？','If none of these times work, which date would you suggest?','どの時間帯も難しい場合は、別の希望日を教えてください。')),text()],
  ()=>[single(),matrix(local('请评价您选中的海报','Rate the poster you chose.','選んだポスターについてお聞かせください。'),
   local('主题一目了然','The main message is immediately clear.','テーマがひと目で分かる'),
   local('文字容易辨认','The text is easy to read.','文字が読みやすい'),
   local('图文搭配协调','The images and text work well together.','画像と文章のバランスが良い')),multi(),yesno(local('在手机屏幕上能看清这款海报的关键信息吗？','Can you read the key information on a phone screen?','スマートフォンでも重要な情報を読み取れますか？')),notes()],
  ()=>[single(),multi(),text(local('看到所选名称，您首先想到哪个词？','What word first comes to mind when you see the name?','選んだ名前から最初に連想する言葉は何ですか？')),text()],
  ()=>[single(),multi(),matrix(local('请评价您支持的提案','Assess the proposal you support.','支持する提案についてお聞かせください。'),
   local('提案解决了实际问题','The proposal addresses a real problem.','実際の課題を解決できる'),
   local('现有资源足以推动实施','It can be implemented with available resources.','既存のリソースで実現できる'),
   local('实施效果可以衡量','Its impact can be measured.','成果を測定できる')),
   text(local('您认为首要的实施风险是什么？','What is the biggest implementation risk?','実施にあたって最も大きなリスクは何ですか？')),notes()]
 ]
 return plans[i]().map((q,j)=>({...q,id:String(j+1)}))
}
