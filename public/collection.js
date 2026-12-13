'use strict'
function collectionFields111(r){
 if(!r)return ''
 return `<details class="rules111" ${r.locked||r.maximum||r.users.length?'open':''}>
 <summary>${icon('ShieldCheck',18)} ${L('填写限制','Access to the form','回答の制限')}<small>${r.locked||r.maximum||r.users.length?L('已设置','Active','有効'):L('公开填写','Public','公開')}</small></summary>
 <label>${L('问卷口令','Survey passcode','回答用パスコード')}
 <input name="fillPin" type="password" minlength="6" maxlength="64" autocomplete="new-password" placeholder="${r.locked?L('已设置，留空不修改','Leave blank to keep','空欄で変更なし'):L('可选，6–64 位','Optional, 6–64 characters','任意、6～64文字')}"></label>
 ${r.locked?`<label class="ds-check"><input type="checkbox" name="removePin">${L('移除已有口令','Remove passcode','パスコードを解除')}</label>`:''}
 <label>${L('限定填写人','Allowed users','回答者を指定')}<textarea name="fillNames" rows="2" placeholder="${L('普通用户名，用逗号或换行分隔，留空不限','Usernames, separated by commas or lines','ユーザー名を改行またはカンマで区切る')}" data-raw>${esc(r.users.join('\n'))}</textarea></label>
 <label>${L('每个账号可填写次数','Responses per account','アカウントごとの回答上限')}<input type="number" min="0" max="1000" name="fillCap" value="${r.maximum}"></label>
 <small>${L('0 表示不限。指定填写人或设置次数后需登录，按账号统计，不追溯匿名答卷。','0 means unlimited. Allow lists and limits require login. Anonymous responses are excluded.','0 は無制限。回答者の指定と回数制限にはログインが必要です。匿名の回答は含みません。')}</small></details>`
}
function collectionData111(form,r){
 const f=form.elements
 if(!r||!f.fillPin)return {}
 const users=[...new Set(f.fillNames.value.split(/[\s,，、;；]+/).filter(Boolean))]
 const code=f.fillPin.value,remove=!!f.removePin?.checked,maximum=+f.fillCap.value
 if(!code&&!remove&&JSON.stringify(users)===JSON.stringify(r.users)&&maximum===r.maximum)return {}
 return {collection:{rev:r.rev,users,maximum,code,remove}}
}
function signIn111(){
 message('ShieldCheck',L('需要登录','Sign in required','ログインが必要です'),L('请使用获准填写的普通账号登录。','Use an account with access to this form.','許可されたアカウントでログインしてください。'),L('登录','Sign in','ログイン'),()=>login())
 return null
}
function unlockSurvey111(url,signal){
 main.innerHTML=`<section class="box unlock111"><div>${icon('ShieldCheck',30)}</div><h1>${L('输入问卷口令','Enter survey passcode','パスコードを入力')}</h1><p>${L('请向问卷发布者获取口令，验证后可继续填写。','Ask the survey owner for the passcode to continue.','作成者から受け取ったパスコードを入力してください。')}</p>
 <form><input type="password" autocomplete="off" aria-label="Passcode" required maxlength="64" placeholder="${L('问卷口令','Passcode','パスコード')}"><p role="alert" class="error"></p><button class="primary wide">${L('验证并填写','Continue','回答に進む')}</button></form></section>`
 const form=$('.unlock111 form'),field=form.querySelector('input'),button=form.querySelector('button')
 return new Promise((resolve,reject)=>{
  form.onsubmit=async e=>{
   e.preventDefault()
   button.disabled=true
   try{
    await api('unlock',{kind:page,code:field.value},signal)
    field.value=''
    resolve(api(url,null,signal))
   }catch(err){form.querySelector('[role=alert]').textContent=err.message;button.disabled=false;field.focus()}
  }
  signal?.addEventListener('abort',()=>reject(signal.reason),{once:true})
 })
}
function brandFields111(card){
 const brand=card.brand||{}
 return `<details class="rules111"><summary>${icon('Image',17)} ${L('答题页外观','Form branding','回答画面の外観')}</summary>
 <label>${L('品牌标志','Brand logo','ロゴ')}<input type="file" accept="image/jpeg,image/png,image/webp" id="brandFile"></label>
 <div class="brandRow111"><img alt="Logo" id="brandSample" ${brand.logo?'src="'+esc(brand.logo)+'"':'hidden'}><button type="button" id="brandRemove" class="link">${L('移除标志','Remove logo','ロゴを削除')}</button></div>
 <label class="ds-check"><input type="checkbox" id="brandBanner" ${brand.banner?'checked':''}>${L('将分享封面展示在答题页顶部','Show sharing cover on the form','共有画像を回答画面にも表示')}</label>
 <label class="ds-check"><input type="checkbox" id="brandTint" ${brand.accent?'checked':''}>${L('自定义强调色','Custom accent','テーマ色')}<input type="color" aria-label="Color" id="brandHex" value="${esc(brand.accent||'#2758e9')}"></label></details>`
}
function bindBrand111(editor){
 const file=$('#brandFile'),img=$('#brandSample'),btn=editor.querySelector('.primary')
 $('#brandHex').oninput=()=>$('#brandTint').checked=true
 $('#brandRemove').onclick=()=>{file.value='';img.removeAttribute('src');img.hidden=true}
 file.onchange=async()=>{
  const src=file.files[0]
  if(!src)return
  if(!['image/png','image/jpeg','image/webp'].includes(src.type)||src.size>10485760)return toast('请选择 10 MB 以内的 JPG、PNG 或 WebP')
  btn.disabled=true
  const url=URL.createObjectURL(src)
  try{
   const photo=new Image();photo.src=url;await photo.decode()
   if(file.files[0]!==src)return
   const canvas=document.createElement('canvas'),scale=Math.min(1,360/photo.width,100/photo.height)
   canvas.width=Math.max(1,Math.round(photo.width*scale));canvas.height=Math.max(1,Math.round(photo.height*scale))
   canvas.getContext('2d').drawImage(photo,0,0,canvas.width,canvas.height)
   img.src=canvas.toDataURL();img.hidden=false
  }catch{toast('无法读取图片，请换一张封面')}finally{URL.revokeObjectURL(url);btn.disabled=false}
 }
 return ()=>({logo:img.hidden?'':img.src,banner:$('#brandBanner').checked,accent:$('#brandTint').checked?$('#brandHex').value:''})
}
window.showBrand111=card=>{
 const b=card?.brand
 if(!b)return ''
 if(b.accent){
  const rgb=b.accent.slice(1).match(/../g).map(n=>parseInt(n,16))
  const lum=rgb.reduce((s,c,i)=>s+[.2126,.7152,.0722][i]*((c/255+.055)/1.055)**2.4,0)
  const shade=lum>.17?'color-mix(in srgb,'+b.accent+' 45%,#000)':b.accent
  queueMicrotask(()=>{const el=$('.narrow .form');if(el){el.style.setProperty('--action',shade);el.style.setProperty('--brand',document.documentElement.dataset.theme==='dark'?'color-mix(in srgb,'+b.accent+' 38%,#fff)':shade)}})
 }
 return (b.banner?`<div class="surveyBanner111"><img alt="" src="${esc(card.cover)}"></div>`:'')+(b.logo?`<img alt="Logo" class="brand111" src="${esc(b.logo)}">`:'')
}
