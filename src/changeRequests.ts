import {tr} from './i18n.ts'
// Player change requests: pure logic shared by the panel and its tests.
import {wixClient,type Reply} from './wixRequests.ts'
import type {Shot} from './screenshot.ts'
import {town,townGeo,townName} from './towns.ts'
export const maxText=2000
export type InputMethod='text'|'voice'|'mixed'
export type Spot={x:number,z:number,lat:number,lng:number,heading:number,mode:'foot'|'car',vehicleModel?:string,street?:string,district?:string}
// A recorded voice note travels as a base64 data URL with its container type, length and raw size.
export type Audio={dataUrl:string,mime:string,durationSec:number,sizeBytes:number}
// A still of the view as a JPEG data URL, with its raw size.
export type Screenshot={dataUrl:string,mime:string,sizeBytes:number}
export type Payload={text:string,audio?:Audio,screenshot?:Screenshot,inputMethod:InputMethod,lang:string,playerName?:string,pos:{x:number,z:number,lat:number,lng:number},
  heading:number,mode:'foot'|'car',vehicleModel?:string,district?:string,street?:string,userAgent?:string,clientVersion?:string,sender?:string}
type Store=Pick<Storage,'getItem'|'setItem'|'removeItem'>
type Send=typeof fetch
const keys={draft:'zp-change-draft',outbox:'zp-change-outbox'}
const round=(n:number,digits:number)=>Math.round(n*10**digits)/10**digits

// Inverse of data/prepare.py: x=(lon-35.11)*74800, z=(47.85-lat)*111180.
export function geo(x:number,z:number){
  const away=townGeo(x,z)
  return away?{lat:round(away.lat,6),lng:round(away.lng,6)}:{lat:round(47.85-z/111180,6),lng:round(35.11+x/74800,6)}
}

// Player yaw is a clockwise bearing from north in radians.
export function spot(p:{x:number,z:number,yaw:number,drive:boolean,trip?:{tram?:unknown}},vehicle?:string,street?:string,district?:string):Spot{
  const heading=round(((p.yaw*180/Math.PI)%360+360)%360,1)
  return {x:round(p.x,2),z:round(p.z,2),...geo(p.x,p.z),heading,mode:p.drive?'car':'foot',
    vehicleModel:p.trip?p.trip.tram?tr('Трамвай'):tr('Автобус'):p.drive?vehicle:undefined,street:street||undefined,district:district&&district!==street?district:undefined}
}

export function placeLine(s:Spot){
  const where=[s.street,s.district].filter(Boolean).join(' · ')||townName(town)
  const mode=s.mode==='car'?tr('авто')+(s.vehicleModel?' '+s.vehicleModel:''):s.vehicleModel?s.vehicleModel:tr('пішки')
  return where+' · '+mode+' · x '+Math.round(s.x)+', z '+Math.round(s.z)+' · '+s.lat.toFixed(5)+', '+s.lng.toFixed(5)
}

// ?requests=<url> or the page's meta tag names a relay; ?requests=off, QA, reference views and the
// standalone file send nothing. Players' notes go to relay/notes.js; the Wix CMS, full since 1 January 2027, is the fallback
// for a page without the tag.
export type Destination={kind:'relay',endpoint:string}|{kind:'wix'}
export function requestsDestination(url:URL,meta:string):Destination|undefined{
  const q=url.searchParams,override=q.get('requests')
  const relay=(candidate:string|null)=>{
    if(!candidate)return
    try{
      const address=new URL(candidate)
      if(address.protocol==='https:'||address.protocol==='http:')return {kind:'relay',endpoint:address.origin+'/api/change-requests'} as const
    }catch{/* Not a URL, try the next source. */}
  }
  const explicit=relay(override)
  if(explicit)return explicit
  if(override==='off'||q.has('qa')||q.has('reference')||url.protocol==='file:')return
  return relay(meta)??{kind:'wix'}
}

export function mergeMethod(current:InputMethod|undefined,next:'text'|'voice'):InputMethod{
  return !current||current===next?next:'mixed'
}

// What the form sends: text, a voice note or both. A recording counts as voice input.
export function compose(text:string,method:InputMethod|undefined,hasAudio:boolean):{error:string}|{text:string,method:InputMethod}{
  const body=text.trim()
  if(!body&&!hasAudio)return {error:tr('Опишіть або запишіть голосом, що додати чи виправити')}
  if([...body].length>maxText)return {error:tr('Не більше ')+maxText+tr(' символів')}
  return {text:body,method:hasAudio?mergeMethod(body?method:undefined,'voice'):method??'text'}
}

// A random id this browser keeps, so the notes store counts this player apart from others on the same address.
// It names nobody: it is not the nickname, the account or the telemetry id.
export function senderId(store?:Store):string|undefined{
  try{
    const saved=store?.getItem('zp-change-sender')
    if(saved&&/^[\da-f-]{36}$/i.test(saved))return saved
    const made=crypto.randomUUID()
    store?.setItem('zp-change-sender',made)
    return made
  }catch{return undefined}
}

export function payload(text:string,inputMethod:InputMethod,s:Spot,lang:string,
  extra:{playerName?:string,userAgent?:string,clientVersion?:string,audio?:Audio,screenshot?:Screenshot,sender?:string}={}):Payload{
  return {text:text.trim(),...(extra.audio?{audio:extra.audio}:{}),...(extra.screenshot?{screenshot:extra.screenshot}:{}),inputMethod,lang,...(extra.playerName?{playerName:extra.playerName}:{}),
    pos:{x:s.x,z:s.z,lat:s.lat,lng:s.lng},heading:s.heading,mode:s.mode,
    ...(s.vehicleModel?{vehicleModel:s.vehicleModel}:{}),...(s.district?{district:s.district}:{}),...(s.street?{street:s.street}:{}),
    ...(extra.userAgent?{userAgent:extra.userAgent.slice(0,300)}:{}),...(extra.clientVersion?{clientVersion:extra.clientVersion}:{}),...(extra.sender?{sender:extra.sender}:{})}
}

// Wix CMS stores a 480 KB item and refuses one of 500 KB. The whole request stays under this,
// voice note, screenshot, text and context together, measured as the UTF-8 JSON that is sent.
export const maxRequestBytes=450_000
const encoder=new TextEncoder()
export const requestBytes=(body:Payload)=>encoder.encode(JSON.stringify(body)).length
// The screenshot takes what the rest leaves: `fit` gets the room in data URL characters and may shrink
// the picture or give none. A request that still crosses the budget goes without it.
export function attachShot(body:Payload,fit:(room:number)=>Shot|undefined,limit=maxRequestBytes):Payload{
  const {screenshot:_,...bare}=body
  // The keys and the other screenshot fields take well under this.
  const room=limit-requestBytes(bare)-160
  const shot=room>0?fit(room):undefined
  if(!shot)return bare
  const full={...bare,screenshot:{dataUrl:shot.dataUrl,mime:shot.mime,sizeBytes:shot.sizeBytes}}
  return requestBytes(full)<=limit?full:bare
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
  |{state:'sent',id?:number|string}
  |{state:'queued'}
  |{state:'failed',message:string,reason?:'limit'}

// A destination ready to send: the relay endpoint or a Wix client with its cached token.
export type Sink={kind:'relay'|'wix',post:(body:Payload,send:Send)=>Promise<Reply>}
export function relaySink(endpoint:string):Sink{
  return {kind:'relay',async post(body,send){
    try{
      const response=await send(endpoint,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)})
      const data=await response.json().catch(()=>({})) as {id?:number|string,error?:string}
      return {status:response.status,id:data.id,error:data.error}
    }catch{return {status:0}}
  }}
}
export function sinkFor(destination:Destination|undefined,client=wixClient()):Sink|undefined{
  if(!destination)return
  return destination.kind==='relay'?relaySink(destination.endpoint):{kind:'wix',post:client.post}
}
const success=(sink:Sink,status:number)=>status===(sink.kind==='relay'?201:200)
// Only these replies can succeed later unchanged. Wix also answers 401 when the visitor token cannot be renewed.
const transient=(sink:Sink,status:number)=>status===0||status===408||status===429||status>=500||
  (sink.kind==='relay'?status===403:status===401)

// No destination or no network: keep the request on this device for a later send.
// A rejected request stays in the form so the player can change it.
export async function submit(sink:Sink|undefined,body:Payload,store:Store|undefined,send:Send,requirePicture=false):Promise<Result>{
  const queue=()=>{
    const list=outbox(store)
    if(write(store,keys.outbox,[...list,body].slice(-50)))return {state:'queued'} as const
    // A full device keeps the words and the voice before the picture.
    if(body.screenshot&&!requirePicture){
      const {screenshot:_,...bare}=body
      if(write(store,keys.outbox,[...list,bare].slice(-50)))return {state:'queued'} as const
    }
    // A voice note can exceed the localStorage quota. The form keeps the text and the clip for a retry.
    return {state:'failed',message:body.audio?tr('Немає зв’язку, а запис завеликий для збереження на пристрої. Спробуйте надіслати пізніше'):
      tr('Не вдалося зберегти. Скопіюйте текст і спробуйте пізніше')} as const
  }
  if(!sink)return queue()
  const reply=await sink.post(body,send)
  if(success(sink,reply.status))return {state:'sent',id:reply.id}
  if(sink.kind==='wix'?transient(sink,reply.status):reply.status===0||reply.status>=500)return queue()
  if(reply.status===429)return {state:'failed',message:tr('Забагато запитів. Спробуйте за кілька хвилин'),reason:'limit'}
  return {state:'failed',message:reply.error?tr(reply.error):tr('Сервер не прийняв запит (')+reply.status+')'}
}

// Sends queued requests in order. Permanent rejections are dropped; the rest wait.
export async function flush(sink:Sink|undefined,store:Store|undefined,send:Send){
  if(!sink)return 0
  const list=outbox(store),left:Payload[]=[]
  let sent=0
  for(const [i,body] of list.entries()){
    const {status}=await sink.post(body,send)
    if(success(sink,status))sent++
    else if(transient(sink,status)){
      left.push(...list.slice(i))
      break
    }
  }
  write(store,keys.outbox,left.length?left:undefined)
  return sent
}

type Key={code:string,shiftKey:boolean,ctrlKey:boolean,altKey:boolean,metaKey:boolean,repeat:boolean,isComposing:boolean,target:EventTarget|null}
type Scene={open:boolean,chooser:boolean,loading:boolean,paused:boolean,photo:boolean,otherDialog:boolean}
// The physical I key, so і (Ukrainian) and ш (Russian) layouts open it too.
const requestCode='KeyI'
// What a keydown does to the change-request panel. 'pass' leaves the event alone.
export function requestKey(e:Key,s:Scene):'open'|'close'|'submit'|'swallow'|'pass'{
  if(s.open){
    if(e.isComposing)return 'swallow'
    if(e.code==='Escape')return 'close'
    if(e.code==='Enter'||e.code==='NumpadEnter'){
      // A held Enter from the game does not send; Shift+Enter is a new line in the text.
      if(e.repeat)return 'swallow'
      const target=e.target as {matches?:(q:string)=>boolean}|null
      if(target?.matches?.('.pickPhoto,.unphoto,.unshot'))return 'swallow'
      return e.shiftKey&&target?.matches?.('textarea')?'swallow':'submit'
    }
    // Tab walks the panel's buttons. Every other key, I included, types or stays out of the game.
    return e.code==='Tab'?'pass':'swallow'
  }
  if(e.code!==requestCode||e.repeat||e.ctrlKey||e.altKey||e.metaKey||e.isComposing)return 'pass'
  if(s.chooser||s.loading||s.paused||s.photo||s.otherDialog)return 'pass'
  const target=e.target as {isContentEditable?:boolean,matches?:(q:string)=>boolean}|null
  if(target?.isContentEditable||target?.matches?.('input,textarea,select,[contenteditable]'))return 'pass'
  return 'open'
}
