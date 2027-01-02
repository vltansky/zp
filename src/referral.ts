// The first link that brought this browser wins and is kept for 30 days. The code
// stays in the address, so "open in browser" from a messenger does not lose it.
import {referralStep} from './referralFunnel.ts'
import {accountPath,hostedAccounts,saveScope} from './playerSave.ts'

const key='zp-ref'
const keep=30*86400000
const report=120

export function referral(now=Date.now()){
  try{
    const [code,until]=localStorage.getItem(key)?.split(':')??[]
    if(/^[a-f0-9]{10}$/.test(code??'')&&Number(until)>now)return code
  }catch{/* Storage blocked. */}
  return undefined
}

const guestKey='zp-invite-browser'
export function guestId(){
  try{return localStorage.getItem(guestKey)??undefined}catch{return undefined}
}

export function rememberReferral(now=Date.now()){
  try{
    const code=new URLSearchParams(location.search).get('ref')
    if(code===null)return
    if(!/^[a-f0-9]{10}$/.test(code))return referralStep('landing','invalid')
    const first=referral(now)
    if(first)return referralStep('landing',first===code?'repeat':'other')
    localStorage.setItem(key,code+':'+(now+keep))
    // Only the first referral before this browser has ever reached play can
    // start the guest clock. Keep the same ID across sign-in and network changes.
    if(hostedAccounts&&!saveScope&&!navigator.webdriver&&!localStorage.getItem('zp-played')&&!guestId())
      localStorage.setItem(guestKey,crypto.randomUUID())
    referralStep('landing','stored')
    // Once per browser. Test browsers do not count.
    if(hostedAccounts&&!navigator.webdriver)void fetch(accountPath+'/open',{method:'POST',keepalive:true,
      headers:{'Content-Type':'application/json'},body:JSON.stringify({code})})
      .then(response=>referralStep('open',response.ok?'ok':'http'),()=>referralStep('open','network'))
  }catch{referralStep('landing','blocked')}
}

// Active seconds: a visible page with input within the last minute.
export function playClock(){
  let input=-Infinity,seconds=0
  return {
    input(now:number){input=now},
    tick(dt:number,now:number,visible:boolean){if(visible&&now-input<60000)seconds+=dt},
    retry(dt:number){seconds+=dt},
    due:(limit=report)=>seconds>=Math.min(report,limit),
    take(){const all=Math.round(seconds);seconds=0;return all},
  }
}

function gamepadUsed(){
  try{return navigator.getGamepads().some(pad=>pad&&(pad.buttons.some(b=>b.pressed)||pad.axes.some(a=>Math.abs(a)>.3)))}catch{return false}
}

/** Keep one clock per signed-in tab, including when the account dialog reopens. */
export function countPlay(send:(seconds:number)=>Promise<void>,active:()=>boolean,limit:()=>number){
  const clock=playClock(),stop=new AbortController()
  const input=()=>clock.input(performance.now())
  for(const type of ['keydown','pointerdown','pointermove','touchmove'])window.addEventListener(type,input,{passive:true,signal:stop.signal})
  let pending=Promise.resolve()
  function flush(){
    const seconds=clock.take()
    if(seconds)pending=pending.then(()=>send(seconds)).catch(error=>{
      clock.retry(seconds)
      console.warn('Play time report:',error)
    })
    return pending
  }
  const timer=setInterval(()=>{
    if(gamepadUsed())input()
    clock.tick(5,performance.now(),active()&&!document.hidden)
    if(clock.due(limit()))void flush()
  },5000)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)void flush()},{signal:stop.signal})
  window.addEventListener('pagehide',()=>void flush(),{signal:stop.signal})
  return {flush,stop(){stop.abort();clearInterval(timer)}}
}
