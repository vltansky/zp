import {cleanAddress} from './changelog.mjs'

// The Windows and Mac app opens this page in the player's browser, see desktop/login.mjs. It
// signs the player in the usual way and, after a click, hands the session to the app on the same
// computer. The session is sealed with the key from the address, so only that app can read it.
const file = 'app-login/index.html'

export const page = `<!doctype html><html lang="uk"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><meta name="referrer" content="no-referrer">
${cleanAddress}<title>Вхід у застосунок · Запоріжжя</title>
<style>
body{margin:0;min-height:100vh;display:grid;place-content:center;justify-items:center;gap:16px;padding:24px;box-sizing:border-box;background:#101418;color:#fff;font:18px/1.5 system-ui;text-align:center}
h1{font-size:26px;line-height:1.25;margin:0;overflow-wrap:anywhere;max-width:22em}p{margin:0;max-width:32em;color:#c3cbd0}
a,button{box-sizing:border-box;min-width:260px;padding:12px 24px;border:1px solid #47535b;border-radius:10px;background:none;color:#fff;font:600 18px system-ui;text-decoration:none;cursor:pointer}
.main{border-color:#ffc44d;background:#ffc44d;color:#15191d}
[hidden]{display:none!important}
</style>
<h1 id="title" role="status"></h1><p id="text"></p>
<button id="go" class="main" hidden></button>
<a id="google" hidden></a><a id="facebook" hidden></a><a id="other" hidden></a>
<button id="change" hidden></button>
<script>
const uk=navigator.language.startsWith('uk')
if(!uk)document.documentElement.lang='en'
const t=uk?{
  wait:'Перевіряємо вхід…',sign:'Увійдіть, щоб грати зі своїм прогресом',how:'Після входу ви повернетеся сюди.',
  google:'Увійти через Google',facebook:'Увійти через Facebook',other:'Увійти за електронною поштою',
  as:'Увійти в застосунок як ',account:'Увійти в застосунок зі своїм обліковим записом?',only:'Продовжуйте, лише якщо ви щойно натиснули «Увійти» в застосунку «Запоріжжя» на цьому комп’ютері.',
  go:'Продовжити',change:'Інший обліковий запис',done:'Готово! Повертайтеся в гру',close:'Цю вкладку можна закрити.',
  lost:'Почніть вхід у застосунку',again:'Відкрийте застосунок «Запоріжжя» і натисніть «Увійти» ще раз.',
  fail:'Не вдалося перевірити вхід',retry:'Перевірте інтернет і спробуйте ще раз.',repeat:'Спробувати ще раз'
}:{
  wait:'Checking your sign-in…',sign:'Sign in to play with your progress',how:'You come back here after signing in.',
  google:'Sign in with Google',facebook:'Sign in with Facebook',other:'Sign in with email',
  as:'Sign in to the app as ',account:'Sign in to the app with your account?',only:'Continue only if you have just pressed “Sign in” in the Zaporizhzhia app on this computer.',
  go:'Continue',change:'Use another account',done:'Done! Go back to the game',close:'You can close this tab.',
  lost:'Start from the app',again:'Open the Zaporizhzhia app and press “Sign in” again.',
  fail:'Could not check your sign-in',retry:'Check your internet connection and try again.',repeat:'Try again'
}
document.title=uk?document.title:'App sign-in · Zaporizhzhia'
const $=id=>document.getElementById(id),saved='zp-app-login'
const say=(title,text='')=>{
  $('title').textContent=title;$('text').textContent=text
  for(const id of ['go','google','facebook','other','change'])$(id).hidden=true
}
const show=(id,label,action)=>{$(id).hidden=false;$(id).textContent=label;if(action)$(id).onclick=action}
const login=provider=>'/api/auth/login?'+new URLSearchParams({...(provider&&{idp:provider}),returnToUrl:'/zp/app-login/'})
const bytes=text=>Uint8Array.from(atob(text.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0))
const text=data=>btoa(String.fromCharCode(...data)).replaceAll('+','-').replaceAll('/','_').replaceAll('=','')

async function seal(value,key){
  const curve={name:'ECDH',namedCurve:'P-256'},{subtle}=crypto
  const pair=await subtle.generateKey(curve,false,['deriveBits'])
  const secret=await subtle.importKey('raw',await subtle.deriveBits({name:'ECDH',public:await subtle.importKey('raw',key,curve,false,[])},pair.privateKey,256),'HKDF',false,['deriveKey'])
  const lock=await subtle.deriveKey({name:'HKDF',hash:'SHA-256',salt:key,info:new TextEncoder().encode('zp-app-login')},secret,{name:'AES-GCM',length:256},false,['encrypt'])
  const iv=crypto.getRandomValues(new Uint8Array(12))
  const body=new Uint8Array(await subtle.encrypt({name:'AES-GCM',iv},lock,new TextEncoder().encode(value)))
  return text([...new Uint8Array(await subtle.exportKey('raw',pair.publicKey)),...iv,...body])
}

async function check(app,first){
  say(t.wait)
  let session
  try{
    const reply=await fetch('/api/zp/account/session',{headers:{Accept:'application/json'},cache:'no-store'})
    if(!reply.ok)throw new Error(String(reply.status))
    session=await reply.json()
  }catch{
    say(t.fail,t.retry)
    show('go',t.repeat,()=>check(app,first))
    return
  }
  if(!session.member){
    // The player has already chosen in the app. After a refusal the choice is here.
    if(first&&app.provider){location.replace(login(app.provider));return}
    say(t.sign,t.how)
    for(const id of ['google','facebook','other']){show(id,t[id]);$(id).href=login(id==='other'?'':id)}
    return
  }
  const name=session.profile?.nickname
  say(name?t.as+name+'?':t.account,t.only)
  show('go',t.go,async()=>{
    const cookie=document.cookie.split('; ').find(part=>part.startsWith('wixSession='))?.slice(11)
    if(!cookie){say(t.fail,t.again);return}
    $('go').disabled=true
    try{
      const sealed=await seal(cookie,bytes(app.key))
      sessionStorage.removeItem(saved)
      location.replace('http://127.0.0.1:'+app.port+'/?session='+sealed)
    }catch{say(t.lost,t.again)}
  })
  show('change',t.change,()=>{
    const form=document.createElement('form')
    form.method='post';form.action='/api/auth/logout?returnToUrl='+encodeURIComponent('/zp/app-login/')
    document.body.append(form);form.submit()
  })
}

const hash=location.hash.slice(1),sent=new URLSearchParams(hash)
history.replaceState(null,'',location.pathname)
if(hash==='done')say(t.done,t.close)
else{
  const fresh=sent.has('port')
  if(fresh)sessionStorage.setItem(saved,JSON.stringify(Object.fromEntries(sent)))
  let app
  try{app=JSON.parse(sessionStorage.getItem(saved))}catch{}
  if(top!==self||!app||!/^\\d{4,5}$/.test(app.port)||!/^[\\w-]{87}$/.test(app.key))say(t.lost,t.again)
  else void check({...app,provider:['google','facebook'].includes(app.provider)?app.provider:''},fresh)
}
</script></html>`

export const appLoginPage = () => ({
  name: 'game-app-login-page',
  generateBundle() {
    this.emitFile({type: 'asset', fileName: file, source: page})
  },
})
