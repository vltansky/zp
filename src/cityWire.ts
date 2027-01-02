import {readStrike,type Strike} from './streetDamage.ts'
import {readBadge} from './roleBadge.ts'
import {readScore,type Score} from './playerScore.ts'
import {nickname} from './playerProfile.ts'
import {readFireworks,type Fireworks} from './newYear/showPlan.ts'
import {readRequest,type RallyRequest} from './rally/plan.ts'
import {readAsk,type Ask} from './fiveaside/ask.ts'
import {readAsk as readPaintball,type Ask as Paintball} from './paintball/ask.ts'
import {meetupTypes,readMeetup,type MeetupRequest} from './meetupWire.ts'

// Bump when coordinates, seat indices or garage ordering change between builds.
// Also bump when the NPC row layout in npcSync.ts or the relay batch format changes.
export const revision='zp-1-map1-garage5-npc1-room100-seats2'
// Keep 4004 retryable for older clients. Only fixed labels may cross into analytics.
export const dropReason={
  socket_close:'socket_close',socket_error:'socket_error',send_error:'send_error',
  idle_timeout:'idle_timeout',peer_rate:'peer_rate',room_rate:'room_rate',invalid_frame:'invalid_frame',
  movement:'movement',traffic:'traffic',replaced:'replaced'
} as const
const reasons=new Set<string>(Object.values(dropReason))
export function closeReason(code:number,reason:string){
  if(code===4001)return 'version'
  if(code===4002)return 'full'
  if(code===4003)return 'busy'
  if(code===4005)return 'banned'
  if(code===4004)return reasons.has(reason)?reason:'unknown'
  return 'transport'
}

// A driver reports the car's own velocity: forward, sideways to the right,
// yaw rate and climb. Two positions 50 ms apart only give their average.
export type Go=[number,number,number,number]
const limits=[90,40,9,25]
export const readGo=(v:unknown):Go|undefined=>
  Array.isArray(v)&&v.length===4&&v.every((n,i)=>Number.isFinite(n)&&Math.abs(n)<=limits[i])?v as Go:undefined
// The longest one-way delay worth undoing. Past it a guess would put the car
// on the wrong street corner more often than on the right one.
export const longestLag=250
const readLag=(v:unknown)=>Number.isInteger(v)&&(v as number)>=0&&(v as number)<=longestLag?v as number:undefined

// A player at a terrace table adds the chair (its stable index in wireSeats) and
// rolling counts of sips and toasts, so others replay each one.
export type Pose={type:'pose',seq:number,sent?:number,x:number,y:number,z:number,yaw:number,model:number,jump:boolean,ghost?:true,braking?:boolean,steer?:number,go?:Go,lag?:number,skid?:number,host?:true,nick?:string,seat?:number,sip?:number,cheer?:number}
const tally=(v:unknown)=>Number.isInteger(v)&&(v as number)>=0&&(v as number)<1000
// Asks the relay to act on a guest. It carries no message text.
export type Report={type:'report',name:string,reportId?:string}
// Carries the signed pass from the site. Only the relay sees it.
type Badge={type:'badge',badge:string}
// Totals for the scoreboard on Tab. The relay passes them on in batches.
type Tally={type:'score',score:Score}
// What an admin asks of the relay. It obeys only a proven admin.
export type Act='mute'|'remove'
type Moderate={type:'moderate',name:string,act:Act}
const guest=(v:unknown):v is string=>typeof v==='string'&&/^Гість \d{1,9}$/.test(v)
// Private history only: never broadcast. The place is the player's, in metres;
// yaw and pitch describe the camera in degrees. Yaw is clockwise from north.
type ChatView={x:number|null,y:number|null,z:number|null,yaw:number|null,pitch:number|null}
export type ChatViewWire=[number,number,number,number,number]
const num=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v)
const rounded=(v:number,scale:number)=>Math.round(v*scale)/scale+0
export function chatPosition(x:unknown,y:unknown,z:unknown){
  return num(x)&&num(y)&&num(z)&&Math.abs(x)<50000&&Math.abs(y)<2000&&Math.abs(z)<50000?
    {x:rounded(x,100),y:rounded(y,100),z:rounded(z,100)}:{x:null,y:null,z:null}
}
function readChatView(v:unknown):ChatView|undefined{
  if(!Array.isArray(v)||v.length!==5)return
  const [x,y,z,yaw,pitch]=v
  const position=chatPosition(x,y,z)
  const angles=num(yaw)&&num(pitch)&&yaw>=0&&yaw<=360&&Math.abs(pitch)<=90
  if(position.x===null&&!angles)return
  return {...position,yaw:angles?rounded(yaw,10)%360:null,pitch:angles?rounded(pitch,10):null}
}
type Chat={type:'chat',id:number,text:string,view?:ChatView}
// A host's traffic snapshot. Rows are flat numbers. npcSync.ts owns the
// column order and clamps every value before it reaches the renderers.
export type Npc={type:'npc',seq:number,time:number,cars:number[][],people:number[][]}
export const carColumns=13,personColumns=16,npcBytes=16384
// Seeds are uint32, so the bound must admit 2**32.
const rows=(list:unknown,max:number,width:number)=>Array.isArray(list)&&list.length<=max&&
  list.every(r=>Array.isArray(r)&&r.length===width&&r.every(v=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=2**32))
const size=(raw:string)=>new TextEncoder().encode(raw).length
export function decode(raw:string):Pose|Chat|Npc|Strike|Fireworks|Report|Badge|Moderate|Tally|RallyRequest|MeetupRequest|Ask|Paintball|{type:'fireworks-request'}|null{
  if(typeof raw!=='string'||raw.length>npcBytes)return null
  let data
  try{data=JSON.parse(raw)}catch{return null}
  if(!data)return null
  const {type,id,seq,x,y,z,yaw,model,jump}=data
  if(type==='npc'){
    const {time,cars,people}=data
    if(Number.isSafeInteger(seq)&&seq>0&&Number.isFinite(time)&&time>=0&&time<1e5&&
      rows(cars,64,carColumns)&&rows(people,32,personColumns)&&size(raw)<=npcBytes)
      return {type,seq,time,cars,people}
    return null
  }
  if(raw.length>2048||size(raw)>2048)return null
  if(type==='fireworks-request')return {type}
  if(type==='rally-request')return readRequest(data)??null
  if(type==='football-request'||type==='football-input')return readAsk(data)??null
  if(type==='paintball-request'||type==='paintball-input')return readPaintball(data)??null
  if(meetupTypes.includes(type))return readMeetup(data)
  if(type==='fireworks')return readFireworks(data)??null
  if(type==='report'){
    if(!guest(data.name))return null
    const {reportId}=data
    // Voice and older clients report a player without selecting a chat message.
    if(reportId===undefined)return {type,name:data.name}
    return typeof reportId==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(reportId)?{type,name:data.name,reportId}:null
  }
  if(type==='moderate')return guest(data.name)&&(data.act==='mute'||data.act==='remove')?{type,name:data.name,act:data.act}:null
  if(type==='badge'){
    const badge=readBadge(data.badge)
    return badge?{type,badge}:null
  }
  if(type==='score'){
    const score=readScore(data.score)
    return score?{type,score}:null
  }
  if(type==='strike')return readStrike(data)??null
  if(type==='chat'&&Number.isSafeInteger(id)&&id>0&&typeof data.text==='string'){
    const text=data.text.trim()
    if(text&&[...text].length<=140&&!/[\p{Cc}\p{Cs}\p{Zl}\p{Zp}\u202a-\u202e\u2066-\u2069]/u.test(data.text)) {
      const view=readChatView(data.view)
      return view?{type,id,text,view}:{type,id,text}
    }
  }
  if(type==='pose'&&Number.isSafeInteger(seq)&&seq>0&&typeof jump==='boolean'&&
    Number.isInteger(model)&&model>=-1&&model<=4&&[x,y,z,yaw].every(Number.isFinite)&&
    Math.abs(x)<50000&&Math.abs(z)<50000&&Math.abs(y)<2000&&Math.abs(yaw)<=Math.PI)
  {
    const pose:Pose={type,seq,x,y,z,yaw,model,jump}
    if(model>=0&&data.ghost===true)pose.ghost=true
    if(model>=0&&typeof data.braking==='boolean')pose.braking=data.braking
    if(model>=0&&Number.isFinite(data.steer)&&Math.abs(data.steer)<=.7)pose.steer=data.steer
    if(model>=0){
      const go=readGo(data.go),lag=readLag(data.lag)
      if(go)pose.go=go
      if(go&&lag)pose.lag=lag
      if(Number.isFinite(data.skid)&&data.skid>0&&data.skid<=1)pose.skid=data.skid
    }
    // This player can simulate the traffic their neighbours share.
    if(data.host===true)pose.host=true
    // Sender time is for interpolation only. The relay validates hits on its own clock.
    if(Number.isSafeInteger(data.sent)&&data.sent>=0)pose.sent=data.sent
    const nick=nickname(data.nick)
    if(nick)pose.nick=nick
    if(model===-1&&Number.isInteger(data.seat)&&data.seat>=0&&data.seat<4096){
      pose.seat=data.seat
      if(tally(data.sip))pose.sip=data.sip
      if(tally(data.cheer))pose.cheer=data.cheer
    }
    return pose
  }
  return null
}

// The same HTML is used for local previews and the offline build. Only the
// deployed origins may send their players into the public city.
// The relay runs ten equal cities. `?city=3` asks for the third one, on the page
// (an invitation) and on the relay. Numbers must keep their meaning between releases.
export const cities=10
export const citiesPath='cities'
export function cityNumber(q:URLSearchParams){
  const n=Number(/^\d{1,2}$/.exec(q.get('city')??'')?.[0])
  return n>=1&&n<=cities?n:undefined
}

export function configuredCity(url:URL,host:string){
  if(url.origin==='https://mistoua.com'||url.origin==='https://vltansky.com'||url.origin==='https://www.vltansky.com')return host
  return ['localhost','127.0.0.1'].includes(url.hostname)&&host==='ws://127.0.0.1:8787/'?host:''
}

export function endpoint(url:URL,host:string){
  const q=url.searchParams
  // Fixed views and performance replays must not exchange poses with real players.
  if(url.protocol==='file:'||url.hash||q.has('reference')||q.has('benchmark'))return
  if(['localhost','127.0.0.1'].includes(url.hostname)&&(q.get('multiplayer')==='local'||!q.has('qa')&&host==='ws://127.0.0.1:8787/'))return 'ws://127.0.0.1:8787/'
  if(!q.has('qa')&&host.startsWith('wss://'))return host
}
