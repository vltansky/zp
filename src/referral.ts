// The first link that brought this browser wins and is kept for 30 days. The code
// stays in the address, so "open in browser" from a messenger does not lose it.
import {accountPath,hostedAccounts} from './playerSave.ts'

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

export function rememberReferral(now=Date.now()){
  try{
    const code=new URLSearchParams(location.search).get('ref')
    if(code&&/^[a-f0-9]{10}$/.test(code)&&!referral(now)){
      localStorage.setItem(key,code+':'+(now+keep))
      // Once per browser. Test browsers do not count.
      if(hostedAccounts&&!navigator.webdriver)void fetch(accountPath+'/open',{method:'POST',keepalive:true,
        headers:{'Content-Type':'application/json'},body:JSON.stringify({code})}).catch(()=>{})
    }
  }catch{/* Storage blocked. */}
}

// Active seconds: a visible page with input within the last minute.
export function playClock(){
  let input=-Infinity,seconds=0
  return {
    input(now:number){input=now},
    tick(dt:number,now:number,visible:boolean){if(visible&&now-input<60000)seconds+=dt},
    due:()=>seconds>=report,
    take(){const all=Math.round(seconds);seconds=0;return all},
  }
}

function gamepadUsed(){
  try{return navigator.getGamepads().some(pad=>pad&&(pad.buttons.some(b=>b.pressed)||pad.axes.some(a=>Math.abs(a)>.3)))}catch{return false}
}

let counting=false
/** Reports play time of an invited member while the page is open. */
export function countPlay(send:(seconds:number)=>Promise<{done:boolean}>){
  if(counting)return
  counting=true
  const clock=playClock(),stop=new AbortController()
  const input=()=>clock.input(performance.now())
  for(const type of ['keydown','pointerdown','pointermove','touchmove'])window.addEventListener(type,input,{passive:true,signal:stop.signal})
  function flush(){
    const seconds=clock.take()
    if(seconds)send(seconds).then(({done})=>{
      if(!done)return
      stop.abort()
      clearInterval(timer)
    },error=>console.warn('Play time report:',error))
  }
  const timer=setInterval(()=>{
    if(gamepadUsed())input()
    clock.tick(5,performance.now(),!document.hidden)
    if(clock.due())flush()
  },5000)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)flush()},{signal:stop.signal})
}
