// Exercise real form posts and cookie/session changes against an isolated loopback server.
const assert=require('node:assert/strict')
const {spawn}=require('node:child_process')
const {once}=require('node:events')
const {createInterface}=require('node:readline')
const path=require('node:path')
const engine=process.argv[2]||(process.env.QA_WEBKIT?'webkit':'chromium')
const fixture=String.raw`
import os,sys,tempfile,threading
from unittest.mock import patch
from contextlib import closing
with tempfile.TemporaryDirectory() as data:
    os.environ['DQ_DATA']=data
    import server
    from backend.platform import identity
    server.setup()
    with closing(server.connect()) as db,db:
        db.execute("UPDATE users SET salt='x',hash=? WHERE name='admin'",(server.password('test-admin-only','x'),))
    # No outbound mail. Fixed digits belong only to this disposable test process.
    identity.mail_ready=lambda:True
    identity.mail=lambda *_:None
    with server.ThreadingHTTPServer(('127.0.0.1',0),server.Handler) as httpd, patch.object(identity.secrets,'choice',return_value='5'),patch.object(identity.secrets,'randbelow',return_value=135790):
        threading.Thread(target=httpd.serve_forever,daemon=True).start()
        print('http://127.0.0.1:'+str(httpd.server_port),flush=True)
        for line in sys.stdin:
            if line.strip()=='exit':break
        httpd.shutdown()
`

function currentCode(seed){
 const bits=Array.from(seed,ch=>'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(ch).toString(2).padStart(5,'0')).join('')
 const key=Buffer.from(bits.match(/.{8}/g).map(s=>parseInt(s,2)))
 const counter=Buffer.alloc(8)
 counter.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)))
 const hash=require('node:crypto').createHmac('sha1',key).update(counter).digest()
 return String((hash.readUInt32BE(hash[19]&15)&0x7fffffff)%1000000).padStart(6,'0')
}

async function test(browser,base){
 const ios=engine==='webkit'
 const ua=ios?'Mozilla/5.0 (iPhone; CPU iPhone OS 17_6 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148':'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/124.0 Mobile Safari/537.36'
 const opts={locale:'zh-CN',isMobile:true,hasTouch:true,viewport:{width:ios?375:320,height:690},userAgent:ua+' MicroMessenger/8.0.55'}
 const p=await browser.newPage(opts),errors=[]
 p.on('pageerror',e=>{console.error(e);errors.push(e.message)})
 p.setDefaultTimeout(8000)
 p.setDefaultNavigationTimeout(30000)
 const tap=s=>p.locator(s).tap()
 const show=s=>p.locator(s).waitFor({state:'visible'})
 const fill=(s,t)=>p.locator(s).fill(t)
 const shot=async tag=>{
  if(process.env.QA_SHOTS)await p.screenshot({path:path.join(process.env.QA_SHOTS,engine+'-'+tag+'.png'),animations:'disabled'})
  const overflow=await p.evaluate(()=>[document.documentElement,...document.querySelectorAll('dialog[open]')].map(el=>el.scrollWidth-el.clientWidth))
  assert(overflow.every(n=>n<=1),tag+' overflow '+overflow)
 }
 const pwd='local-only-749'
 async function challenge(prefix){
  if(await p.locator(prefix+' .codeLine').isVisible()){
   await show(prefix+' .imageCode img')
   await fill(prefix+' [name=captcha]','5555')
  }
 }
 const submit='#login [type=submit]'
 async function login(name,password){
  await fill('#login [name=name]',name)
  await fill('#login [name=password]',password)
  await challenge('#login')
  await tap(submit)
 }
 async function mail(reset){
  await tap(reset?'#recover':'#mailSetup')
  if(reset)await fill('#mailbox [name=name]','sampleperson')
  await fill('#mailbox [name=address]','qa@example.invalid')
  await challenge('#mailbox')
  await tap('#mailbox .primary')
  await show('#mailstep [name=code]')
  if(reset){
   assert.equal(await p.locator('#mailstep[data-expires]').count(),0)
   await fill('#mailstep [name=code]','000000')
   await fill('#mailstep [name=password]',pwd+'2')
   await tap('#mailbox .primary')
   await show('#mailstep .imageCode img')
   assert.equal(await p.inputValue('#mailbox [name=address]'),'qa@example.invalid')
   await challenge('#mailbox')
   await tap('#mailbox .primary')
   await show('#mailstep [name=code]')
  }
  await fill('#mailstep [name=code]','135790')
  await fill('#mailstep [name=password]',reset?pwd+'2':pwd)
  await tap('#mailbox .primary')
  await p.waitForSelector('#mailbox',{state:'hidden'})
 }
 await p.goto(base+'/mine')
 await show(submit)
 await shot('login')
 await tap('#switch')
 await show('.imageCode img')
 await shot('register')
 await fill('#login [name=name]','sampleperson')
 await fill('#login [name=password]',pwd)
 await tap('#login [data-eye]:first-of-type >> nth=0')
 assert.equal(await p.locator('[name=password]').getAttribute('type'),'text')
 await fill('#login [name=repeat]',pwd)
 const old=await p.inputValue('[name=captchaId]')
 await tap('[data-refresh]')
 await show('.imageCode:enabled img')
 assert.notEqual(await p.inputValue('[name=captchaId]'),old)
 await challenge('#login')
 await tap('.consent input')
 await tap(submit)
 await show('#work')
 await tap('.touchNav [data-item=account]')
 await show('#mailSetup')
 await shot('account')
 await mail(false)
 await p.getByText('qa@example.invalid').waitFor({state:'visible'})
 await tap('#accountPrefs')
 await show('#appearancePanel')
 await shot('settings')
 await tap('#prefApply')
 await show('.toast.on')
 assert(await p.evaluate(()=>document.querySelector('.toast').getBoundingClientRect().bottom<=document.querySelector('.touchNav').getBoundingClientRect().top))
 await tap('#logout')
 await show('#sign')
 await p.goto(base+'/mine')
 await mail(true)
 await login('sampleperson',pwd+'2')
 await show('#work')
 await tap('#menu')
 await show('aside')
 await tap('aside [data-view=account]')
 await show('#factorSetup')
 await fill('#passwd [name=old]',pwd+'2')
 await fill('#passwd [name=password]',pwd+'3')
 await fill('#passwd [name=repeat]',pwd+'3')
 await tap('#passwd .primary')
 await p.locator('#passwd [name=old]:invalid').waitFor()
 assert.equal(await p.inputValue('#passwd [name=old]'),'')
 await tap('#factorSetup')
 await fill('#opDialog [name=password]',pwd+'3')
 await tap('#opDialog .primary')
 await show('#otp119')
 await tap('#close')
 await p.locator('.seed119').waitFor({state:'detached'})
 await tap('#factorSetup')
 await fill('#opDialog [name=password]',pwd+'3')
 await tap('#opDialog .primary')
 await show('#otp119')
 await fill('#opDialog [name=code]',currentCode(await p.innerText('.seed119')))
 await tap('#opDialog .primary')
 await show('#factorDone')
 const codes=(await p.innerText('.recovery119')).trim().split(/\s+/)
 assert.equal(codes.length,8)
 await tap('#factorDone')
 await p.locator('.recovery119').waitFor({state:'detached'})
 await tap('#logout')
 await show('#sign')
 await p.goto(base+'/mine')
 await login('sampleperson',pwd+'3')
 await show('#login [name=factor]')
 await fill('#login [name=factor]',codes[0])
 await challenge('#login')
 await tap(submit)
 await show('#work')
 await tap('.touchNav [data-item=account]')
 await tap('#factorSetup')
 await fill('#opDialog [name=password]',pwd+'3')
 await fill('#opDialog [name=code]',codes[1])
 await tap('#opDialog .primary')
 await p.locator('dialog[open]').waitFor({state:'hidden'})
 await p.goto(base+'/admin')
 await show('#login')
 await shot('admin-login')
 await login('admin','test-admin-only')
 await show('#work')
 await tap('#menu')
 await tap('aside [data-view=users]')
 await show('#users')
 await shot('admin-users')
 await p.goto(base+'/mine?view=account')
 await show('#factorSetup')
 assert.equal(await p.locator('.accountBox h3 span[data-raw]').first().textContent(),'sampleperson')
 assert.deepEqual(errors,[])
 console.log('PASS',engine,'WeChat UA, registration, cookies, CAPTCHA refresh, email verification and reset, sign-in/out, password, TOTP, recovery codes, admin and user isolation')
}

;(async()=>{
 const b=await require('playwright')[engine].launch(engine==='chromium'?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined}:{})
 const child=spawn('python',['-X','utf8','-B','-c',fixture],{cwd:path.join(__dirname,'..'),stdio:['pipe','pipe','inherit']})
 const lines=createInterface({input:child.stdout})
 try{
  const [base]=await Promise.race([once(lines,'line'),once(child,'exit').then(()=>{throw Error('fixture stopped')})])
  assert.match(base,/^http:\/\/127\.0\.0\.1:\d+$/)
  await test(b,base)
 }finally{child.stdin.end('exit\n');lines.close();await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
