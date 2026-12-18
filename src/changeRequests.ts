// Player change requests: pure logic shared by the panel and its tests.
export const maxText=2000
export type InputMethod='text'|'voice'|'mixed'
export type Spot={x:number,z:number,lat:number,lng:number,heading:number,mode:'foot'|'car',vehicleModel?:string,street?:string,district?:string}
export type Payload={text:string,inputMethod:InputMethod,lang:string,playerName?:string,pos:{x:number,z:number,lat:number,lng:number},
  heading:number,mode:'foot'|'car',vehicleModel?:string,district?:string,street?:string,userAgent?:string,clientVersion?:string}
type Store=Pick<Storage,'getItem'|'setItem'|'removeItem'>
type Send=typeof fetch
const keys={draft:'zp-change-draft',outbox:'zp-change-outbox'}
const round=(n:number,digits:number)=>Math.round(n*10**digits)/10**digits

// Inverse of data/prepare.py: x=(lon-35.11)*74800, z=(47.85-lat)*111180.
export function geo(x:number,z:number){
  return {lat:round(47.85-z/111180,6),lng:round(35.11+x/74800,6)}
}

// Player yaw is a clockwise bearing from north in radians.
export function spot(p:{x:number,z:number,yaw:number,drive:boolean,trip?:unknown},vehicle?:string,street?:string,district?:string):Spot{
  const heading=round(((p.yaw*180/Math.PI)%360+360)%360,1)
  return {x:round(p.x,2),z:round(p.z,2),...geo(p.x,p.z),heading,mode:p.drive?'car':'foot',
    vehicleModel:p.trip?'Автобус':p.drive?vehicle:undefined,street:street||undefined,district:district&&district!==street?district:undefined}
}

export function placeLine(s:Spot){
  const where=[s.street,s.district].filter(Boolean).join(' · ')||'Запоріжжя'
  const mode=s.mode==='car'?'авто'+(s.vehicleModel?' '+s.vehicleModel:''):s.vehicleModel?s.vehicleModel:'пішки'
  return where+' · '+mode+' · x '+Math.round(s.x)+', z '+Math.round(s.z)+' · '+s.lat.toFixed(5)+', '+s.lng.toFixed(5)
}

// The page's meta tag names the server. ?requests= overrides it for testing.
export function requestsEndpoint(url:URL,meta:string){
  for(const candidate of [url.searchParams.get('requests'),meta]){
    if(!candidate)continue
    try{
      const address=new URL(candidate)
      if(address.protocol==='https:'||address.protocol==='http:')return address.origin+'/api/change-requests'
    }catch{/* Not a URL, try the next source. */}
  }
}

export function mergeMethod(current:InputMethod|undefined,next:'text'|'voice'):InputMethod{
  return !current||current===next?next:'mixed'
}

// Dictated phrases join the typed text with exactly one separator.
export function appendDictation(current:string,phrase:string){
  const add=phrase.trim()
  if(!add)return current
  if(!current)return add
  return current+(/\s$/.test(current)?'':' ')+add
}

export function payload(text:string,inputMethod:InputMethod,s:Spot,lang:string,extra:{playerName?:string,userAgent?:string,clientVersion?:string}={}):Payload{
  return {text:text.trim(),inputMethod,lang,...(extra.playerName?{playerName:extra.playerName}:{}),
    pos:{x:s.x,z:s.z,lat:s.lat,lng:s.lng},heading:s.heading,mode:s.mode,
    ...(s.vehicleModel?{vehicleModel:s.vehicleModel}:{}),...(s.district?{district:s.district}:{}),...(s.street?{street:s.street}:{}),
    ...(extra.userAgent?{userAgent:extra.userAgent.slice(0,300)}:{}),...(extra.clientVersion?{clientVersion:extra.clientVersion}:{})}
}

export type Draft={text:string,method?:InputMethod}
function read<T>(store:Store|undefined,key:string,fallback:T):T{
  try{
    const raw=store?.getItem(key)
    return raw?JSON.parse(raw) as T:fallback
  }catch{return fallback}
}
function write(store:Store|undefined,key:string,value:unknown){
  try{
    if(value===undefined)store?.removeItem(key)
    else store?.setItem(key,JSON.stringify(value))
    return true
  }catch{return false}
}
export const loadDraft=(store?:Store)=>read<Draft>(store,keys.draft,{text:''})
export const saveDraft=(store:Store|undefined,draft:Draft)=>write(store,keys.draft,draft.text?draft:undefined)
export const outbox=(store?:Store)=>{
  const list=read<Payload[]>(store,keys.outbox,[])
  return Array.isArray(list)?list:[]
}

export type Result=
  |{state:'sent',id?:number}
  |{state:'queued'}
  |{state:'failed',message:string}

async function post(endpoint:string,body:Payload,send:Send){
  try{
    const response=await send(endpoint,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)})
    const data=await response.json().catch(()=>({})) as {id?:number,error?:string}
    return {status:response.status,id:data.id,error:data.error}
  }catch{return {status:0}}
}
// Only these replies can succeed later unchanged.
const transient=(status:number)=>status===0||status===403||status===408||status===429||status>=500

// No server or no network: keep the request on this device for a later send.
// A rejected request stays in the form so the player can change it.
export async function submit(endpoint:string|undefined,body:Payload,store:Store|undefined,send:Send):Promise<Result>{
  const queue=()=>{
    const list=outbox(store)
    list.push(body)
    return write(store,keys.outbox,list.slice(-50))?{state:'queued'} as const:{state:'failed',message:'Не вдалося зберегти. Скопіюйте текст і спробуйте пізніше'} as const
  }
  if(!endpoint)return queue()
  const reply=await post(endpoint,body,send)
  if(reply.status===201)return {state:'sent',id:reply.id}
  if(reply.status===0||reply.status>=500)return queue()
  if(reply.status===429)return {state:'failed',message:'Забагато запитів. Спробуйте за кілька хвилин'}
  return {state:'failed',message:reply.error||'Сервер не прийняв запит ('+reply.status+')'}
}

// Sends queued requests in order. Permanent rejections are dropped; the rest wait.
export async function flush(endpoint:string|undefined,store:Store|undefined,send:Send){
  if(!endpoint)return 0
  const list=outbox(store),left:Payload[]=[]
  let sent=0
  for(const [i,body] of list.entries()){
    const {status}=await post(endpoint,body,send)
    if(status===201)sent++
    else if(transient(status)){
      left.push(...list.slice(i))
      break
    }
  }
  write(store,keys.outbox,left.length?left:undefined)
  return sent
}

type Key={code:string,shiftKey:boolean,ctrlKey:boolean,altKey:boolean,metaKey:boolean,repeat:boolean,isComposing:boolean,target:EventTarget|null}
type Scene={open:boolean,chooser:boolean,loading:boolean,paused:boolean,photo:boolean,otherDialog:boolean}
// What a keydown does to the change-request panel. 'pass' leaves the event alone.
export function requestKey(e:Key,s:Scene):'open'|'close'|'submit'|'swallow'|'pass'{
  if(s.open){
    if(e.isComposing)return 'swallow'
    if(e.code==='Escape')return 'close'
    if(e.code==='Tab'&&!e.shiftKey&&!e.ctrlKey&&!e.altKey&&!e.metaKey)return e.repeat?'swallow':'close'
    if((e.code==='Enter'||e.code==='NumpadEnter')&&(e.ctrlKey||e.metaKey))return e.repeat?'swallow':'submit'
    // Shift+Tab still walks the panel's buttons. Every other key stays out of the game.
    return e.code==='Tab'?'pass':'swallow'
  }
  if(e.code!=='Tab'||e.repeat||e.shiftKey||e.ctrlKey||e.altKey||e.metaKey||e.isComposing)return 'pass'
  if(s.chooser||s.loading||s.paused||s.photo||s.otherDialog)return 'pass'
  const target=e.target as {isContentEditable?:boolean,matches?:(q:string)=>boolean}|null
  if(target?.isContentEditable||target?.matches?.('input,textarea,select,[contenteditable]'))return 'pass'
  return 'open'
}
