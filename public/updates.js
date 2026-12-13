'use strict'
words({'版本管理':'Release notes','外观与语言':'Appearance & language','产品沿革':'Product history','保存版本公告':'Saved release note','发布版本公告':'Published release note','撤回版本公告':'Withdrew release note','显示偏好无效':'Invalid display settings','账号已变更，请重新登录':'Account changed. Sign in again.','请输入有效版本号':'Enter a valid version number','版本号已存在':'That version already exists','请完整填写英文标题和内容，或均留空':'Fill both English fields or leave both blank','内容已更新，请刷新重试':'This note has changed. Refresh and try again.','请填写标题与内容并检查长度':'Check the title and content lengths','已发布':'Published','开发计划':'Roadmap','新建公告':'New note','撤回公告':'Withdraw','编辑草稿':'Edit draft','发布公告':'Publish','保存草稿':'Save draft','草稿':'Draft','查看公告':'Preview','版本更新':'Updates','当前版本':'Current version','待安排':'Planned'})
function releaseCopy(row){
 const suffix=isJapanese()&&row.title_ja?'_ja':(isEnglish()||extraLanguage())&&row.title_en?'_en':''
 const display=key=>{
  if(document.documentElement.lang==='zh-TW')return traditional(row[key])
  return (extraLanguage()&&window.builtinReleaseText?.(row,key))||row[key+suffix]
 }
 return `<div class="releaseText" data-raw><b>${esc(display('title'))}</b><p>${esc(display('content'))}</p></div>`
}
function releaseDate(row){
 if(!row.released)return ''
 const date=esc(row.released),clock=esc(row.displayTime||'')
 return `<time datetime="${date}${clock?'T'+clock:''}">${date.replaceAll('-','.')} ${clock?'<small>'+clock+'</small>':''}</time>`
}
function releaseArchive(){
 const host=$('#guideText')
 host.innerHTML=`<div class="notesTabs" role="group">${['已发布','产品沿革','开发计划'].map((s,i)=>`<button data-feed="${i}">${s}</button>`).join('')}</div><div id="archiveBody"></div>`
 const body=$('#archiveBody')
 let turn=0,archive
 async function show(i){
  const id=++turn
  host.querySelectorAll('[data-feed]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.feed===i))
  if(i===1&&archive)return plannedArchive(archive)
  if(i===2){
   const items=[
    ['1.13','团队协作','Team collaboration','计划支持按项目邀请协作者，并集中管理成员角色与访问期限。','Invite collaborators to projects and manage roles and expiration dates in one place.']]
   body.innerHTML=`<h2>开发计划</h2><p class="archiveNote">${L('以下为拟开发方向，具体功能和发布时间可能调整。','Proposed features and timing may change.')}</p>`+items.map(([v,cn,en,desc,detail])=>`<article class="releaseItem"><div><span>v${v}</span></div><div class="releaseText"><b>${L(cn,en)}</b><p>${L(desc,detail)}</p></div></article>`).join('')
   return
  }
  body.innerHTML=`<p role="status">正在加载…</p>`
  try{
   const data=archive||await api('releases')
   if(turn!==id||!body.isConnected)return
   archive=data
   if(i===1)return plannedArchive(data)
   const list=data.items.filter(r=>r.state==='published')
   body.innerHTML=`<div class="releaseTop"><h2>版本更新</h2><small>${L('当前版本','Current version')} v${esc(data.version)}</small></div><p class="archiveNote">${L('以下日期与产品沿革一致。','Dates follow the product history.','日付は製品の沿革に準じます。')}</p>`+(list.map(r=>`<article class="releaseItem ${r.version===data.version?'isLatest':''}"><div>${releaseDate(r)}<span>v${esc(r.version)}</span></div>${releaseCopy(r)}</article>`).join('')||empty(L('暂无公告','No published notes')))
  }catch(e){if(id===turn)body.textContent=e.message}
 }
 for(const b of host.querySelectorAll('[data-feed]'))b.onclick=()=>show(+b.dataset.feed)
 body.redraw=()=>show(+host.querySelector('[data-feed][aria-pressed=true]').dataset.feed)
 show(0)
}
window.addEventListener('languagechange',()=>{
 $('#archiveBody')?.redraw?.()
 $('#notesAdmin')?.redraw?.()
})
async function releaseManager(){
 const {version,items}=await api('releases')
 if(view!=='releases')return
 work().innerHTML=heading('版本管理','<button class="primary" id="addNote">'+icon('Plus',17)+'新建公告</button>')+'<section class="box" id="notesAdmin"></section>'
 const list=$('#notesAdmin')
 $('#addNote').onclick=()=>edit({})
 function edit(r){
  const published=r.state==='published'
  opDialog(published?L('编辑公告','Edit note','お知らせを編集'):r.id?'编辑草稿':'新建公告',`<div class="noteFields">
   <label>${L('版本号','Version')}<input name="version" required pattern="[0-9]{1,3}[.][0-9]{1,3}[.][0-9]{1,3}" placeholder="1.12.0" value="${esc(r.version||'')}" ${r.id?'readonly':''}></label>
   <label>${L('展示日期','Display date','表示日')}<input name="released" type="date" required max="${opsDate()}" value="${esc(r.released||opsDate())}"></label>
   <label>${L('时间（选填）','Time (optional)','時刻（任意）')}<input name="displayTime" type="time" value="${esc(r.displayTime||'')}"></label>
   </div><p class="noteHint">${L('北京时间，留空只显示日期。','Beijing time. Leave blank for date only.','北京時間です。空欄の場合は日付のみ表示します。')}${published?L('保存后官网立即更新。',' Changes go live on save.','保存すると即時に反映されます。'):''}</p>
   <label>${L('中文标题','Chinese title')}<input name="title" required maxlength="80" value="${esc(r.title||'')}"></label>
   <label>${L('更新内容','Chinese note')}<textarea rows="5" name="content" required maxlength="1500">${esc(r.content||'')}</textarea></label>
   <details><summary>${L('英文版（可选）','English translation (optional)')}</summary>
   <label>English title<input name="title_en" maxlength="120" value="${esc(r.title_en||'')}"></label>
   <label>English note<textarea rows="5" name="content_en" maxlength="2400">${esc(r.content_en||'')}</textarea></label></details>
   <details><summary>${L('日文版（可选）','Japanese translation (optional)','日本語版（任意）')}</summary><label>日本語タイトル<input name="title_ja" maxlength="120" value="${esc(r.title_ja||'')}"></label><label>日本語本文<textarea rows="5" name="content_ja" maxlength="2400">${esc(r.content_ja||'')}</textarea></label></details>`,
    v=>api('releases',{action:'save',id:r.id||0,revision:r.revision,...v}),published?L('保存并更新公告','Save and update','保存して更新'):'保存草稿')
 }
 list.redraw=()=>{
  list.innerHTML=`<div class="spread"><h3>${L('运行版本','Running version')}　v${esc(version)}</h3><a class="link" href="/about?guide=4">${L('查看官网','Public updates')} ↗</a></div><p>${L('可直接编辑已发布的公告。展示时间同步至产品沿革，实际发布时间和操作记录保留。','Edit published notes directly. Display dates sync with product history. Publication and activity records are preserved.','公開中のお知らせを直接編集できます。表示日時は製品の沿革にも反映され、公開日と操作履歴は保持されます。')}</p>`+
  [...items].sort((a,b)=>a.state.localeCompare(b.state)).map(r=>`<article class="noteRow"><div><b>v${esc(r.version)}</b> ${badge(r.state==='draft'?'草稿':'已发布')}${releaseDate(r)}</div>${releaseCopy(r)}
   <div class="btns"><button class="soft" data-note="edit" data-id="${r.id}">${icon('Pencil',15)}${r.state==='draft'?'编辑草稿':L('编辑公告','Edit note','編集')}</button>${r.state==='draft'?`<button data-note="publish" data-id="${r.id}">发布公告</button>`:`<button data-note="withdraw" data-id="${r.id}">撤回公告</button>`}</div></article>`).join('')
 }
 list.redraw()
 list.onclick=e=>{
  const b=e.target.closest('[data-note]')
  if(!b)return
  const r=items.find(x=>x.id===+b.dataset.id),action=b.dataset.note
  if(action==='edit')return edit(r)
  const label=action==='publish'?'发布公告':'撤回公告'
  opDialog(label+' · v'+esc(r.version),['','_en','_ja'].filter(k=>r['title'+k]).map(k=>`<div class="releaseText" data-raw><b>${esc(r['title'+k])}</b><p>${esc(r['content'+k])}</p></div>`).join('')+'<p>'+(action==='publish'?L('确认向所有访客公开这条公告？','Publish this note for everyone?'):L('撤回后仅管理员可以看到这条公告。','After withdrawal, only admins can see this note.'))+'</p>',()=>api('releases',{action,id:r.id,revision:r.revision}),label)
 }
}
jaWords({
 '版本号':'バージョン番号','中文标题':'中国語タイトル','更新内容':'中国語の本文','英文版（可选）':'英語版（任意）','运行版本':'稼働中のバージョン','查看官网':'公開ページを開く','新建公告':'お知らせを作成','发布公告':'公開','撤回公告':'公開を取り消す','编辑草稿':'下書きを編集','暂无公告':'お知らせはありません','版本号已存在':'同じバージョン番号が存在します','请完整填写日文标题和内容，或均留空':'日本語のタイトルと本文は両方入力するか、両方空欄にしてください。','请输入有效版本号':'正しいバージョン番号を入力してください。','请完整填写英文标题和内容，或均留空':'英語のタイトルと本文は両方入力するか、両方空欄にしてください。','保存版本公告':'お知らせを保存','发布版本公告':'お知らせを公開','撤回版本公告':'お知らせの公開を取り消し','当前版本':'現行バージョン',
 '确认向所有访客公开这条公告？':'すべての訪問者に公開しますか？','撤回后仅管理员可以看到这条公告。':'非公開にすると管理者のみ閲覧できます。','公告发布后对所有访客可见。编辑前请先撤回，首次发布日期会保留。此处操作不更改运行版本。':'公開したお知らせはどなたでも閲覧できます。編集するには公開を取り消してください。初回公開日と稼働中のバージョンは変わりません。','以下为拟开发方向，具体功能和发布时间可能调整。':'今後の開発予定です。内容と公開時期は変更になる場合があります。','交叉分析':'クロス集計','协作权限':'共同作業の権限','按渠道、时间和选项组合筛选，比较不同群体的选择。':'配布経路、期間、選択肢を組み合わせてグループごとの回答を比較します。','分别配置统计查看、原始答卷访问和导出权限，支持设置到期日。':'集計の閲覧、個別回答の閲覧、出力の権限と有効期限を個別に設定できます。'
})
words({'请完整填写日文标题和内容，或均留空':'Complete both Japanese fields or leave both blank.'})
words({'请填写有效的展示日期和时间':'Enter a valid date and time.','展示时间不能晚于当前时间':'The display date and time cannot be in the future.'})
jaWords({'请填写有效的展示日期和时间':'正しい表示日時を入力してください。','展示时间不能晚于当前时间':'未来の日時は指定できません。'})
