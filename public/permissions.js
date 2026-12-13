'use strict'
words({'权限':'Permissions','问卷权限设置':'Survey permissions','发布者已关闭协作者导出':'The owner disabled collaborator exports.','问卷权限已更新':'Permissions updated'})
jaWords({'权限':'権限','问卷权限设置':'権限の設定','发布者已关闭协作者导出':'作成者が共同編集者の出力を制限しています。','问卷权限已更新':'権限を更新しました'})
function guardControls(f){
 const item=(key,label,hint)=>`<label class="guardRow"><span><b>${label}</b><small>${hint}</small></span><input role="switch" aria-label="${label}" type="checkbox" name="${key}" ${f[key]?'checked':''}></label>`
 return `<section class="guardBody">
 ${collectionFields111(f.collection)}
 <h3>${L('内容保护','Content protection','コンテンツの保護')}</h3>
 ${item('noCopy',L('禁止复制','Restrict copying','コピーを禁止'),L('限制题目和共享结果的复制、右键及打印，同时暂停协作者导出。答题者可编辑自己的回答。','Restricts copying, context menus and printing on questions and shared results. Also pauses collaborator exports. Respondents can edit their answers.','質問と共有結果のコピー、右クリック、印刷と共同編集者の出力を制限します。入力した回答は編集できます。'))}
 ${item('hideShare',L('隐藏答题页分享入口','Hide sharing on the form','回答画面の共有ボタンを隠す'),L('已发出的问卷链接仍然有效。','Existing links continue to work.','配布済みのリンクは引き続き使用できます。'))}
 <h3>${L('结果访问','Results access','集計結果へのアクセス')}</h3>
 ${item('privateResults',L('仅发布者和管理员可查看','Owner and admins only','作成者と管理者のみ閲覧可能'),L('暂停所有协作者的结果访问和新申请。关闭后恢复仍在有效期内的授权。','Pauses all grants and new requests. Turning this off restores unexpired grants.','すべての共有と新規申請を停止します。解除後、期限内の権限が復元されます。'))}
 ${item('requestsOff',L('关闭新权限申请','Block new requests','新規の権限申請を停止'),L('保留已授予的权限和待审批申请。','Existing grants and pending requests are kept.','付与済みの権限と審査中の申請は維持されます。'))}
 ${item('exportOff',L('禁止协作者导出','Block collaborator exports','共同編集者の出力を禁止'),L('已授权的协作者仍可在线查看。','Authorized collaborators can still view results online.','権限がある利用者はオンラインで閲覧できます。'))}
 <p>${icon('ShieldCheck',16)}${L('这些设置不限制发布者和管理员查看及导出结果。网页无法阻止截屏、拍照或转发已有链接。','Owners and admins retain access and export rights. Screenshots, photos and forwarding existing links cannot be prevented.','作成者と管理者は引き続き閲覧と出力ができます。スクリーンショットや撮影、既存リンクの転送は防止できません。')}</p>
 </section>`
}
function bindGuards(form){
 const c=form.elements
 const locks=()=>{
  for(const name of ['requestsOff','exportOff']){
   const toggle=c[name]
   const lock=c.privateResults.checked||name==='exportOff'&&c.noCopy.checked
   if(lock&&!toggle.disabled){toggle.dataset.saved=String(toggle.checked);toggle.checked=true}
   if(!lock&&toggle.disabled)toggle.checked=toggle.dataset.saved==='true'
   toggle.disabled=lock
  }
 }
 c.noCopy.onchange=c.privateResults.onchange=locks
 locks()
}
function readGuards(form,f){
 const guards={}
 for(const el of form.querySelectorAll('.guardBody [role=switch]'))guards[el.name]=el.disabled?el.dataset.saved==='true':el.checked
 return {...collectionData111(form,f.collection),guards,guardVersion:f.guardVersion||0}
}
function permissionPanel(k){
 const f=session.forms[k]
 popup('问卷权限设置',`<p class="guardName" data-raw>${titles[k]}</p><form id="guardSettings">${guardControls(f)}
 <div class="guardFoot"><button type="button" id="guardCancel">取消</button><button class="primary">保存设置</button></div></form>`)
 modal.className='guardDialog'
 const form=$('#guardSettings')
 bindGuards(form)
 $('#guardCancel').onclick=()=>modal.close()
 form.onsubmit=async e=>{
  e.preventDefault()
  const b=form.querySelector('.primary')
  b.disabled=true
  try{
   const updated=await api('guards',{kind:k,...readGuards(form,f)})
   Object.assign(f,updated)
   if(form.isConnected)modal.close()
   toast('问卷权限已更新')
  }catch(e){errorText(e)}finally{b.disabled=false}
 }
}
