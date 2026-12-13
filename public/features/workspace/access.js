'use strict'
function passwordInput(name,label,create=false){
 return `<label>${label}<div class="passLine"><input type="password" minlength="8" maxlength="128" name="${name}" autocomplete="${create?'new-password':'current-password'}" required placeholder="至少 8 位"><button type="button" class="plain" tabindex="-1" data-eye aria-label="显示或隐藏密码">${icon('Eye')}</button></div></label>`
}
document.addEventListener('click',e=>{
 const button=e.target.closest('[data-eye]')
 if(button){
  const input=button.previousElementSibling
  input.type=input.type==='password'?'text':'password'
  button.setAttribute('aria-pressed',input.type==='text')
 }
})
function loadChallenge(el,scope){
 el.hidden=false
 el.innerHTML=`<label>图片验证码<div class="codeLine"><input name="captcha" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" autocomplete="off" placeholder="4 位数字" required><button type="button" class="imageCode" title="更换一张验证码">加载中…</button></div></label><input type="hidden" name="captchaId"><div class="codeFoot"><button type="button" class="link" data-sound>语音播放</button><button class="link" type="button" data-refresh>换一张</button></div>`
 const btn=el.querySelector('.imageCode'),proof=el.querySelector('[name=captchaId]'),field=el.querySelector('[name=captcha]')
 let audio
 const refresh=async()=>{
  if(btn.disabled)return
  btn.disabled=true
  audio?.pause()
  field.value=''
  try{
   const r=await api('captcha',{scope,previous:proof.value})
   proof.value=r.captchaId
   btn.innerHTML=`<img src="data:image/png;base64,${r.png}" alt="验证码图片，点击更换">`
   el.dataset.expires=Date.now()+120000
  }catch{btn.textContent='点击重试'}
  finally{btn.disabled=false}
 }
 el.refresh=refresh
 btn.onclick=el.querySelector('[data-refresh]').onclick=refresh
 el.querySelector('[data-sound]').onclick=async()=>{
  audio?.pause()
  audio=new Audio(apiRoot+'audio/'+proof.value+(isEnglish()?'?lang=en':''))
  try{await audio.play()}catch{toast('语音暂不可用，请更换验证码')}
 }
 refresh()
}
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden)for(const el of $$('[data-expires]'))if(+el.dataset.expires<Date.now()&&el.refresh)el.refresh()
})
function challengeAnswer(callback){
 popup('请完成验证','<form id="retryAuth"><div id="cv"></div><button class="primary wide">验证并继续提交</button></form>')
 loadChallenge($('#cv'),'submit')
 $('#retryAuth').onsubmit=e=>{e.preventDefault();modal.close();callback(Object.fromEntries(new FormData(e.target)))}
}
function login(reg=false){
 const o=session.ops
 const title=reg?'创建账号':platform?'管理员登录':'登录工作台'
 const fields=`<form id="login"><label>${platform?'管理员':'用户'}账号<input name="name" required minlength="2" maxlength="32" placeholder="${!reg&&!platform?'请输入账号或手机号':'请输入账号'}" autocomplete="username"></label>
 ${passwordInput('password','密码',reg)}
 ${reg?'<div id="strength"></div>'+passwordInput('repeat','确认密码',true):''}
 ${platform?'<label>动态口令或恢复码（未启用可留空）<input name="factor" autocomplete="one-time-code" maxlength="12"></label>':''}
 ${!reg&&!platform?'<details class="loginFactor119"><summary>使用二次验证</summary><label>动态口令或恢复码<input name="factor" autocomplete="one-time-code" maxlength="12"></label></details>':''}
 <div id="cv" hidden></div>
 ${reg?'<label class="consent"><input type="checkbox" required>我已阅读并同意<a target="_blank" href="/privacy">隐私说明</a></label>':''}
 <button type="submit" class="primary wide">${reg?'注册并继续':'登 录'} ${icon('ArrowRight',16)}</button></form>
 <div class="loginLinks">${platform?'<a href="/mine">用户工作台</a>':reg||o.register?`<button class="link" id="switch">${reg?'已有账号，去登录':'注册新账号'}</button>`:''}
 ${!reg&&!platform?'<button class="link" id="recover">忘记密码</button>':''}</div>`
 if(platform||page==='mine'||page==='create'){
  document.body.className='gateway'
  $('header').innerHTML=''
  main.innerHTML=`<div class="accessShell"><div class="accessHero">${logo}<div><span>${platform?'平台管理中心':'用户工作台'}</span><h1>${platform?'掌握平台动态，<br>管理每一次收集。':'让每一份反馈，<br>都有清晰的答案。'}</h1><p>${platform?'问卷运营　 /　 访问审批　 /　 数据管理':'问卷设计　 /　 多端收集　 /　 统计分析'}</p></div><div class="accessWave">${Array.from({length:37},(_,i)=>`<i style="height:${30+20*Math.cos(.35*i)+i*1.1}%"></i>`).join('')}</div><small data-raw>${esc(site.company||site.name)}</small></div>
  <section class="accessPanel"><a href="/" class="link">${icon('ArrowLeft',15)} 返回官网</a><h2>${title}</h2>${fields}<div role="alert" class="error"></div></section></div>`
 }else popup(title,fields)
 if(!platform)experience119.login()
 const f=$('#login'),cv=$('#cv'),scope=platform?'admin':reg?'register':'login'
 if(reg||platform||o.always)loadChallenge(cv,scope)
 if(reg)f.elements.password.oninput=e=>{
  const v=e.target.value
  $('#strength').textContent=v.length<8?'还需 '+(8-v.length)+' 位':v.length>=12&&/[a-z]/i.test(v)&&/\d/.test(v)?'密码强度较好':'建议混用字母和数字，并增加长度'
 }
 if($('#switch'))$('#switch').onclick=()=>login(!reg)
 if($('#recover'))$('#recover').onclick=()=>mailForm(true)
 f.onsubmit=async e=>{
  e.preventDefault()
  const btn=f.querySelector('[type=submit]'),data=Object.fromEntries(new FormData(f))
  const err=modal.open?$('dialog .error'):$('main .error')
  if(reg&&data.password!==data.repeat){err.textContent='两次密码输入不一致';return}
  btn.disabled=true
  try{
   await api(reg?'register':'login',data)
   location.replace(!page||page==='templates'?'/mine':location.href)
  }catch(e){
   err.textContent=e.message
   if(e.factorRequired&&f.elements.factor){
    if(f.querySelector('details'))f.querySelector('details').open=true
    f.elements.factor.select();f.elements.factor.focus()
   }
   if(cv.hidden&&e.status===428)loadChallenge(cv,scope)
   else if(!cv.hidden)await cv.refresh()
   btn.disabled=false
  }
 }
}
function mailForm(reset){
 if(!session.ops.mail)return popup('账号帮助',`<p>本站尚未启用邮箱找回服务。请联系网站运营方核验身份。</p>${contacts(site)||`<span data-raw>${esc(site.company||site.name)}</span>`}`)
 popup(reset?'找回密码':'验证邮箱',`<form id="mailbox">${reset?'<label>账号<input name="name" required></label>':''}<label>邮箱<input type="email" name="address" required></label><div id="mailstep"></div><button class="primary wide">发送邮箱验证码</button></form>`)
 const f=$('#mailbox')
 const btn=f.querySelector('button.primary')
 const step=()=>f.querySelector('#mailstep')
 const restart=()=>{
  step().replaceChildren()
  btn.textContent='发送邮箱验证码'
  if(reset)loadChallenge(step(),'reset')
 }
 restart()
 f.onsubmit=async e=>{
  e.preventDefault()
  const data=Object.fromEntries(new FormData(f))
  btn.disabled=true
  modal.querySelector('.error').textContent=''
  try{
   await api(reset?'reset':'mail',data)
   if(!f.isConnected||!modal.open)return
   if(data.code){modal.close();if(reset)login();else refreshView();toast('验证成功');return}
   step().replaceWith(Object.assign(document.createElement('div'),{id:'mailstep'}))
   step().innerHTML=`<label>邮箱验证码<input name="code" required maxlength="6" pattern="[0-9]{6}" autocomplete="one-time-code" inputmode="numeric"></label>${passwordInput('password',reset?'新密码':'当前密码',reset)}`
   btn.textContent='确认提交'
   toast('若信息匹配，验证码将发送至邮箱')
  }catch(e){
   if(!f.isConnected||!modal.open)return
   errorText(e)
   // The server consumes the code on the first verification attempt.
   if(data.code&&e.status===400)restart()
   else step().refresh?.()
  }
  finally{btn.disabled=false}
 }
}
function sendFeedback(kind=''){
 popup('反馈与举报',`<form id="reportIssue"><label>反馈类型<select name="topic"><option value="使用问题">使用问题</option><option value="产品建议">产品建议</option>${kind?'<option value="问卷举报">问卷举报</option>':''}</select></label><label>说明<textarea name="text" required minlength="5" maxlength="500" rows="5" placeholder="请描述具体情况，避免包含密码或答卷内容"></textarea></label><button class="primary wide">提交反馈</button></form>`)
 $('#reportIssue').onsubmit=async e=>{
  e.preventDefault()
  try{await api('feedback',{kind,...Object.fromEntries(new FormData(e.target))});modal.close();toast('反馈已提交')}catch(e){errorText(e)}
 }
}
words({'请输入账号或手机号':'Enter your account or phone number'})
jaWords({'请输入账号或手机号':'アカウント名または携帯番号を入力'})
