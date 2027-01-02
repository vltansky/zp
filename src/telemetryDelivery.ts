import type {EventName} from './telemetryWire.ts'

// Where events go. PostHog stays as a switch: its free plan stops at a million events
// a month. The relay must serve /t before a page that posts there ships, or events are lost.
const sinks:{cloudflare:boolean,posthog:boolean}={cloudflare:true,posthog:false}
const cloudflare='https://zp-multiplayer.vl-tansky.workers.dev/t'

type Data=Record<string,string|number|undefined>
type Item={event:EventName,run_ms:number,data:Data}

function post(url:string,body:string){
  try{
    // POST survives navigation without cookies, a Referer header or a preflight.
    void fetch(url,{method:'POST',body,keepalive:true,credentials:'omit',referrerPolicy:'no-referrer'}).catch(()=>{})
  }catch{/* Blocked analytics must never interrupt rendering. */}
}

const openKey='zp-opened',openWindow=60000
// A page that dies and reloads in a loop opened thousands of times an hour. The first
// load of a minute reports itself; the rest are counted and the next one carries the sum.
function opening(persist:boolean,now:number){
  const first={held:false,repeats:0,release(){}}
  if(!persist)return first
  try{
    const [at=0,count=0]=(localStorage.getItem(openKey)??'').split(':').map(Number)
    const age=now-at
    if(!(age>=0&&age<openWindow)){
      localStorage.setItem(openKey,now+':0')
      return {...first,repeats:at>0&&count>0?Math.min(count,1e6):0}
    }
    localStorage.setItem(openKey,at+':'+((count||0)+1))
    return {held:true,repeats:0,release(){
      try{
        // This load reports itself after all, so it must not be counted twice.
        const [start,left=0]=(localStorage.getItem(openKey)??'').split(':').map(Number)
        if(start===at&&left>0)localStorage.setItem(openKey,at+':'+(left-1))
      }catch{/* The count stays one too high. */}
    }}
  }catch{return first}
}

// Events a repeated load keeps to itself, and the ones that prove it is a real visit.
const quiet=new Set<EventName>(['zp_open','zp_stage','zp_leave'])
const alive=new Set<EventName>(['zp_ready','zp_street','zp_started','zp_first_move','zp_first_drive'])

export function delivery(common:Data,persist:boolean,allowed:()=>boolean){
  const load=opening(persist,Date.now())
  let held:Item[]|undefined=load.held?[]:undefined,batch:Item[]|undefined
  function transmit(items:Item[]){
    if(!items.length||!allowed())return
    // The Worker has no slot for the referring page, so the address never leaves the browser.
    if(sinks.cloudflare)post(cloudflare,JSON.stringify({common,events:items},(key,value)=>key==='referrer'?undefined:value))
    if(sinks.posthog)for(const {event,run_ms,data} of items)
      post('https://us.i.posthog.com/i/v0/e/',JSON.stringify({api_key:'phc_xfprmQ5xhrqHBfVScH6MFTGjxTUd7km2WDt9MbBU6rgQ',event,
        properties:{...common,coverage:1,run_ms,$process_person_profile:false,$geoip_disable:true,...data}}))
  }
  const emit=(items:Item[])=>{if(batch)batch.push(...items);else transmit(items)}
  return {
    send(event:EventName,data:Data={}){
      if(!allowed()){held=undefined;return}
      const item:Item={event,run_ms:Math.round(globalThis.performance?.now()??0),data:event==='zp_open'&&load.repeats?{...data,repeats:load.repeats}:data}
      if(held){
        // Ten seconds is longer than any crash loop keeps a page.
        if(alive.has(event)||item.run_ms>=10000){
          const earlier=held
          held=undefined
          load.release()
          emit(earlier)
        }else if(quiet.has(event)){held.push(item);return}
      }
      emit([item])
    },
    // A hiding page may get no second request through, so its last events share one.
    together(work:()=>void){
      batch=[]
      try{work()}finally{
        const items=batch
        batch=undefined
        transmit(items)
      }
    }
  }
}
