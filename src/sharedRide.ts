import {personAt} from './person.ts'
import type {Pose} from './cityWire.ts'
import type {SwingSeat} from './swing.ts'
import {clamp} from './planar.ts'

// Riding together: one player drives, others take the seats beside them.
// Nothing here owns state on the server. Every player announces the vehicle
// they steer or the seat they took, and all of them apply the same rules.
export type RideKind='car'|'boat'|'heli'
// A boat or a helicopter another player steers, or the stork they became.
// `index` is the berth, always 0 for a stork.
export type Hull={kind:'boat'|'heli'|'stork';index:number;landed:boolean;pitch:number;roll:number;power:number}
// Whose passenger somebody is, by the short code of the driver's name.
export type Berth={code:number;place:number}
export type Rider=Pose&{carousel?:SwingSeat;hull?:Hull;ride?:Berth;coat?:number;away?:true;look?:number}

// Passenger seats beside the driver. Place 1 is the front one.
export const places:Record<RideKind,number>={car:4,boat:3,heli:5}

// The relay drops fields it does not know, and updating it disconnects
// everyone. A chair number is a field it already passes on, with two counters.
// Real chairs stay far below 2048, so higher numbers carry rides:
//   passenger: chair 2048+place, counters hold the driver's code
//   boat or helicopter: chair 3072 + 512 helicopter + 256 landed + berth,
//     counters hold pitch and power, then roll
//   stork: chair 3072 + 128 + 256 on its feet, power is the strength of the beat
// An older game finds no such chair and draws a person standing there.
const passenger=2048,steering=3072,heli=512,down=256,stork=128
const lean=(kind:Hull['kind'])=>kind==='stork'?1:.5
// Tabs of one browser carry a hexadecimal name instead of a guest number.
export function code(name:string){
  const tab=/^Вкладка ([0-9a-f]{8})$/.exec(name)
  return (tab?parseInt(tab[1],16):Number(/(\d+)$/.exec(name)?.[1]??0))%1e6
}
export const seatFields=({code,place}:Berth)=>({seat:passenger+place,sip:Math.floor(code/1000),cheer:code%1000})
export const hullFields=(h:Hull)=>({
  seat:steering+(h.kind==='heli'?heli:h.kind==='stork'?stork:0)+(h.landed?down:0)+h.index,
  sip:Math.round(clamp(h.pitch/lean(h.kind)+1,0,2)*49.5)*10+Math.round(clamp(h.power,0,1)*9),
  cheer:Math.round(clamp(h.roll/lean(h.kind)+1,0,2)*499.5)
})
// The relay also turns away a sixth car, so the ZAZ-965 and the Lanos travel as
// the ZAZ-968 with a mark in their height: millimetres, then .41 or .73 of one.
// The VIP cars do the same as models 7 and 8, with .21 and .57, and the bodies
// taken from the street as 9 to 14, then the buses of streetRide.ts.
// An older game draws the 968. That car is sent to the millimetre, which leaves
// no mark.
const listed=4,marks=[[5,.00041],[6,.00073],[7,.00021],[8,.00057],
  [9,.00005],[10,.00009],[11,.00013],[12,.00017],[13,.00025],[14,.00029],
  [15,.00033],[16,.00037],[17,.00045],[18,.00049],[19,.00053],[20,.00061]] as const
// The colour of carPaint.ts hides behind that mark: hundred-thousandths of a
// millimetre, then .37 of one more, which tells a colour from a height that
// was never rounded. It stays within the .001 an older game allows a mark.
const hueStep=1e-5,hueSign=.37,hues=99
export function carFields(model:number,y:number,coat=0){
  const mark=marks.find(m=>m[0]===model)?.[1]??0
  const level=Math.round((y-mark)*1000)/1000,hue=coat?(coat+hueSign)*hueStep/1000:0
  return mark?{model:listed,y:level+mark+hue}:{model,y:model===listed||coat?level+hue:y}
}
// Street model to the number it travels under: its place in `playerFleet`.
const sent=new Map([[14,7],[15,8],[4,9],[5,10],[6,11],[10,12],[11,13],[12,14]])
export const sentModel=(model:number,street?:number)=>sent.get(street??-1)??model
// A changed game could mark its height itself, so the car needs the pass the
// relay has checked. Without one the others see the 968, as an older game does.
export const honoured=(p:Rider,role?:string):Rider=>(p.model===7||p.model===8)&&!role?{...p,model:listed}:p
const past=(y:number,mark:number)=>{const mm=(y-mark)*1000;return mm-Math.floor(mm+1e-7)}
const marked=(y:number)=>marks.find(([,mark])=>Math.abs(y*1000-Math.floor(y*1000)-mark*1000)<.001)?.[0]
function coatAt(y:number,model:number){
  const n=past(y,marks.find(m=>m[0]===model)?.[1]??0)/hueStep-hueSign,coat=Math.round(n)
  return coat>0&&coat<=hues&&Math.abs(n-coat)<.001?coat:undefined
}
// A player who has not touched the game for minutes stands on whole millimetres
// plus .613 of one, in both directions. The relay passes it on, an older game
// draws them there, and a real place hits it once in billions.
const awaySign=.613
export const awayPlace=(v:number)=>(Math.round(v*1000)+awaySign)/1000
const awayAt=(v:number)=>Math.abs(v*1000-Math.floor(v*1000)-awaySign)<1e-5
export function readRide(p:Pose):Rider{
  const rider=readVehicle(p)
  return awayAt(p.x)&&awayAt(p.z)?{...rider,away:true}:rider
}
// Reads a received pose back. Chairs and other cars pass through unchanged.
function readVehicle(p:Pose):Rider{
  const hidden=p.model===listed?marked(p.y):undefined
  if(p.model>=0){
    const model=hidden??p.model,coat=coatAt(p.y,model)
    return hidden===undefined&&!coat?p:{...p,model,...coat&&{coat}}
  }
  const look=personAt(p.y,p.yaw)
  return look?{...readSeat(p),look}:readSeat(p)
}
function readSeat(p:Pose):Rider{
  const {seat,sip=0,cheer=0,...rest}=p
  if(seat===undefined||seat<passenger)return p
  // Carousel seats and push counters are decoded against the mounted rig.
  if(seat>=2200&&seat<2400)return p
  if(seat<steering){
    const place=seat-passenger
    return place<1||place>8?rest:{...rest,ride:{code:sip*1000+cheer,place}}
  }
  const bits=seat-steering,kind=bits&heli?'heli':bits&stork?'stork':'boat',most=lean(kind)
  return {...rest,hull:{kind,landed:!!(bits&down),index:bits&(stork-1),
    pitch:(Math.floor(sip/10)/49.5-1)*most,power:sip%10/9,roll:(cheer/499.5-1)*most}}
}

// Nobody rides on a stork.
export const kindOf=(p:Rider):RideKind|undefined=>p.ride?undefined:p.model>=0?'car':p.hull?.kind==='stork'?undefined:p.hull?.kind
// Seats taken in one driver's vehicle.
export function aboard(bodies:ReadonlyMap<string,Rider>,driver:string){
  const wanted=code(driver),list:{name:string;place:number}[]=[]
  for(const [name,b] of bodies)if(b.ride?.code===wanted)list.push({name,place:b.ride.place})
  return list.sort((a,b)=>a.place-b.place)
}
function freePlace(taken:readonly {place:number}[],kind:RideKind){
  for(let place=1;place<=places[kind];place++)if(!taken.some(t=>t.place===place))return place
}

// How close somebody on foot must stand, measured from the middle line of the
// vehicle, and how slow it must go to let them in.
const reach:Record<RideKind,number>={car:2.6,boat:3.1,heli:4.6}
const crawl=2.5
export type Lift={name:string;kind:RideKind;place?:number}
export function nearestLift(bodies:ReadonlyMap<string,Rider>,me:{x:number;y:number;z:number},pace:(name:string)=>number):Lift|undefined{
  let best:Lift|undefined,range=Infinity
  for(const [name,b] of bodies){
    const kind=kindOf(b)
    if(!kind||Math.abs(b.y-me.y)>1.9||kind==='heli'&&!b.hull!.landed||pace(name)>crawl)continue
    const dx=me.x-b.x,dz=me.z-b.z,u=Math.sin(b.yaw),v=-Math.cos(b.yaw),k=clamp(dx*u+dz*v,-1.5,1.5)
    const d=Math.hypot(dx-u*k,dz-v*k)
    if(d>reach[kind]||d>=range)continue
    best={name,kind,place:freePlace(aboard(bodies,name),kind)};range=d
  }
  return best
}

// What a passenger does next. The driver may step out, jump across the map or
// lose the connection, and nobody may be left in the air or in the river: the
// passenger in the first seat takes over, the others stay with them.
export type Seat={name:string;kind:RideKind;place:number;self:string;
  // Who sat beside this player when the driver was last there. A new driver
  // may announce the vehicle before this page notices that the old one left.
  mates?:{name:string;place:number}[]
  // While a new driver has not announced the vehicle yet.
  until?:number;tried?:Set<string>}
export type Step='stay'|'take'|'move'
const patience=3000
// A mate can still take the wheel, or already has.
const able=(b:Rider|undefined,kind:RideKind)=>!!b&&(!!b.ride||kindOf(b)===kind)
export function follow(seat:Seat,bodies:ReadonlyMap<string,Rider>,before:(a:string,b:string)=>boolean,now:number):Step{
  const driver=bodies.get(seat.name)
  const others=aboard(bodies,seat.name).filter(o=>o.name!==seat.self)
  if(driver&&kindOf(driver)===seat.kind){
    seat.until=seat.tried=undefined
    seat.mates=others
    // Two people chose one seat in the same moment. The earlier guest keeps it.
    if(!others.some(o=>o.place===seat.place&&before(o.name,seat.self)))return 'stay'
    const free=freePlace(others,seat.kind)
    if(!free)return 'move'
    seat.place=free
    return 'stay'
  }
  if(seat.until!==undefined&&now<seat.until)return 'stay'
  // A driver who never answered, such as a tab in the background, is skipped.
  const tried=seat.tried??=new Set()
  tried.add(seat.name)
  const next=seat.mates?.find(o=>!tried.has(o.name)&&able(bodies.get(o.name),seat.kind)&&(o.place<seat.place||o.place===seat.place&&before(o.name,seat.self)))
  if(!next)return 'take'
  seat.name=next.name;seat.until=now+patience
  return 'stay'
}
