import {tr} from './i18n.ts'

type Turnstile={
  render:(element:HTMLElement,options:Record<string,unknown>)=>string
  remove:(id:string)=>void
}
let loading:Promise<Turnstile>|undefined

// No script or external request until the relay explicitly challenges a join.
function load(){
  return loading??=new Promise<Turnstile>((resolve,reject)=>{
    const script=document.createElement('script')
    script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    script.onload=()=>{
      const widget=(window as Window&{turnstile?:Turnstile}).turnstile
      if(widget)resolve(widget)
      else reject()
    }
    script.onerror=()=>reject()
    document.head.append(script)
  }).catch(error=>{loading=undefined;throw error})
}

export function verifyJoin(address:string,signal:AbortSignal):Promise<string|undefined>{
  const url=new URL('/verify',address)
  url.protocol=url.protocol==='wss:'?'https:':'http:'
  if(signal.aborted||url.origin!=='https://zp-multiplayer.vl-tansky.workers.dev')return Promise.resolve(undefined)
  return new Promise(resolve=>{
    const dialog=document.createElement('dialog')
    const panel=document.createElement('div')
    const cancel=document.createElement('button')
    dialog.style.cssText='margin:auto;padding:12px;border:0;border-radius:14px;background:#202329;color:white;max-width:98vw'
    dialog.setAttribute('aria-label',tr('Перевірка перед входом у місто'))
    cancel.style.cssText='display:block;margin:10px auto 0;padding:8px 18px;background:#383e48;color:white;border:0;border-radius:8px;cursor:pointer'
    cancel.textContent=tr('Скасувати')
    panel.style.minHeight='65px'
    dialog.append(panel,cancel)
    document.body.append(dialog)
    dialog.showModal()
    const controller=new AbortController()
    let widget:Turnstile|undefined,id:string|undefined
    const timer=window.setTimeout(()=>finish(),90000)
    const abort=()=>finish()
    // A stale result must never reconnect a player who switched to solo.
    function finish(ticket?:string){
      if(controller.signal.aborted)return
      controller.abort()
      clearTimeout(timer)
      signal.removeEventListener('abort',abort)
      if(id!==undefined)widget?.remove(id)
      dialog.close()
      dialog.remove()
      resolve(ticket)
    }
    signal.addEventListener('abort',abort,{once:true})
    cancel.onclick=abort
    dialog.oncancel=abort
    load().then(api=>{
      if(controller.signal.aborted)return
      widget=api
      id=api.render(panel,{
        sitekey:'0x4AAAAAAHNW638uRDocJ-SZ',action:'join',theme:'dark',size:window.innerWidth<340?'compact':'normal',
        'error-callback':abort,'timeout-callback':abort,'expired-callback':abort,
        callback:async(token:string)=>{
          try{
            const reply=await fetch(url,{method:'POST',body:token,signal:controller.signal,credentials:'omit',redirect:'error'})
            const ticket=reply.ok?await reply.text():''
            finish(/^[a-f0-9-]{36}$/.test(ticket)?ticket:undefined)
          }catch{finish()}
        }
      })
    }).catch(abort)
  })
}
