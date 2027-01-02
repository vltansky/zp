import {cityDay} from './cityDay/mode.ts'
import {openRoads} from './cityDay/plan.ts'
import {along,damName,damContact} from './damba.ts'
import {lostContact,recoverySpeed} from './trolleyContact.ts'
import {bikeDiscs,bikeRadius,motorcycleSeed} from './motorcycle.ts'
import {surveyPath} from './roadBends.ts'
import type {Point} from './types.ts'
import {avenueCrossing,avenueStop,avenueTurn} from './places/traffic/sobornyi.ts'
import {cableDeck} from './places/traffic/cable.ts'
import {BusNetwork,busLine,throughCoach,throughVan,busOffset,through,type Service} from './busNetwork.ts'
import type {Crosser} from './zebras.ts'
import {phase,period,type SignalNetwork,type Approach} from './signalPlan.ts'
import {clamp,key,random,size,type World} from './geography.ts'
import {lanesFor,seam,type Lane,type Merge} from './trafficLanes.ts'
import type {Player} from './motion.ts'
import {AgentGrid} from './agentGrid.ts'
import {released,type Hit} from './looseCars.ts'
import {settle,tip,type CrashRoll} from './crashRoll.ts'
import {carInertia,contactPatch,passShove,rotationGain,type Hull} from './carContact.ts'
import {railMass} from './impact.ts'
import {longBody,coachDiscs,coachRadius,shuttleDiscs,shuttleRadius,trolleyDiscs,trolleyRadius} from './bulk.ts'
import {awake,bustle,outdoors} from './bustle.ts'
import {device} from './deviceProfile.ts'
import {choose,danger,reaction,type Dodge,type Threat} from './dodge.ts'
import {bold,calm,linesOf,weave,type Neighbour,type Weave} from './boldVans.ts'

// Subdividing a bend must not re-roll traffic on every subsequent street.
// Keep the original spacing trials in source order, then project successful
// starts onto the live lane of the same direction.
type Trial=Lane|{len:number;limit:number;a:Point;b:Point;path:Lane[]}
function startTrials(lanes:Lane[]){
  const trials:Trial[]=[]
  for(let i=0;i<lanes.length;){
    const lane=lanes[i],road=lane.road,original=surveyPath.get(road.p)
    if(!original){trials.push(lane);i++;continue}
    const forward:Lane[]=[],backward:Lane[]=[]
    while(i<lanes.length&&lanes[i].road===road){
      const l=lanes[i++]
      if(l.sign===1)forward.push(l)
      else backward.push(l)
    }
    // Dead ends have already been pruned. Each surviving run begins and
    // ends at retained survey vertices, even on a partly drivable way.
    const active=(path:Lane[],reverse:boolean)=>{
      const live=new Set<Point>()
      let j=0
      for(const lane of path){
        const a=reverse?lane.b:lane.a,b=reverse?lane.a:lane.b
        const from=original.indexOf(a)
        if(from>=0)j=from
        const to=original.indexOf(b)
        while(j<to)live.add(original[j++])
      }
      return live
    }
    const right=active(forward,false),left=active(backward,true)
    for(let j=1;j<original.length;j++){
      const a=original[j-1],b=original[j],len=Math.hypot(b[0]-a[0],b[1]-a[1])
      if(!len)continue
      if(right.has(a))trials.push({a,b,len,limit:lane.limit,path:forward})
      if(left.has(a))trials.push({a:b,b:a,len,limit:lane.limit,path:backward})
    }
  }
  return trials
}
function startOn(trial:Trial,station:number){
  if(!('path' in trial))return {lane:trial,at:station}
  const {a,b}=trial,k=station/trial.len
  const x=a[0]+k*(b[0]-a[0]),z=a[1]+k*(b[1]-a[1])
  let lane=trial.path[0],at=0,best=Infinity
  for(const l of trial.path){
    const dx=x-l.a[0],dz=z-l.a[1],s=clamp(dx*l.u+dz*l.v,0,l.len)
    const d=(dx-s*l.u)**2+(dz-s*l.v)**2
    if(d<best){best=d;lane=l;at=s}
  }
  return {lane,at}
}

type Body={service?:Service;bike?:boolean;x:number;z:number;u:number;v:number}
type Start={lane:Lane;at:number;seed:number}
// Seconds between arrivals at one start, and which of them is its own.
type Spawn=Start&{turns:number;turn:number;even:number}
function spawn(lane:Lane,at:number,seed:number):Spawn{
  const turns=Math.round((lane.limit>=12?58:92)/lane.limit)
  return {lane,at,seed,turns,turn:seed%turns,even:seed%2}
}
export type Motorist=Start&Body&{
  speed:number;cruise:number;paint:number;shape:number;metres:number
  curvature?:number;sweep?:number
  // The level of a bus the player drives, see takenBus.ts.
  y?:number
  braking:boolean;exit:Lane;committed?:Approach
  // The car this one stopped for last frame: a courtesy yield it could
  // break, or a body it would hit (bumped), or else a leader it follows.
  waiting?:Motorist;courtesy?:boolean;bumped?:boolean
  // Set while a collision shoves the car: a sliding velocity and yaw rate,
  // then a short pause before the driver steers back to the lane.
  knock?:Knock
  // A car in a chase: runs the lights along the crown of the road. `pace` is
  // its top speed. Others pull over for it by `drift` metres to the right.
  // `way` names the streets it takes, in order, each once.
  // `patrol` marks a police car stopping the player, see patrolStop.ts: it
  // keeps its livery and stays behind instead of overtaking them. `plan` is
  // its way to a player who drove off, lane by lane, see pursuit.ts.
  dash?:{pace:number;siren?:boolean;way?:readonly string[];patrol?:boolean;plan?:ReadonlyMap<Lane,Lane>}
  drift?:number
  // Getting out of the way of a player's car, see dodge.ts. `startled` lasts a
  // moment: the horn and the flashed headlamps.
  dodge?:Dodge;startled?:boolean
  // A minibus driver choosing between the lines of a wide road, see boldVans.ts.
  weave?:Weave
  // Where the space around the car was last checked for walls.
  space?:{x:number;z:number;open:boolean}
  // When the car reached a Tovaryska approach; the gate serves it in turn.
  gated?:number
  // Held up by the player on a free road. The horn is in streetSounds.ts.
  stalled?:boolean
}
// Every car carries the same fields in the same order, whatever built it.
// frame() reads thousands of them a second, and mixed layouts slow each read.
const motorist=(c:Motorist):Motorist=>({
  lane:c.lane,at:c.at,seed:c.seed,service:c.service,bike:!c.service&&!c.dash&&motorcycleSeed(c.seed),x:c.x,z:c.z,u:c.u,v:c.v,speed:c.speed,cruise:c.cruise,
  exit:c.exit,paint:c.paint,shape:c.shape,metres:c.metres,braking:c.braking,
  curvature:c.curvature,sweep:c.sweep,committed:c.committed,waiting:c.waiting,courtesy:c.courtesy,bumped:c.bumped,
  knock:c.knock,dash:c.dash,drift:c.drift,space:c.space,gated:c.gated,stalled:c.stalled,y:c.y,
  dodge:c.dodge,startled:c.startled,weave:c.weave
})
type Knock={rollHit?:CrashRoll;vx:number;vz:number;spin:number;rest:number}
type Observer=Pick<Player,'x'|'z'|'drive'|'yaw'>&{ghost?:boolean;belowStreet?:boolean;y?:number;trip?:Player['trip'];bulk?:Player['bulk'];speed?:number;braking?:boolean}
type Blocked=(x:number,z:number,r:number)=>boolean
// Other players in a shared city, from their last received pose.
export type Guest={x:number;y:number;z:number;yaw:number;drive:boolean;speed?:number}
// Cars at once on an ordinary street. The middle of Sobornyi takes more, up to
// `device.cars`, in step with how busy the place is.
export const capacity=48
// Cars any street may hold on this device. Buffers are sized for it.
export const most=Math.max(capacity,device.cars)
// Metres between starting points on the middle of Sobornyi, in addition to the
// ordinary ones, so its lanes fill before the first arrivals drive in.
const avenueSpacing=26
// Metres between the axes of cars that enter side by side.
const abreast=2.8
// A player who drives overtakes traffic going the same way. Such cars enter
// ahead, at least this far, where the distant silhouettes already fade in.
const overtaken=240
const retainRange=338
// Slots ordinary cars leave free for minibuses, buses and trolleybuses near
// their stops: `perStop` for each stop in reach, `serviceShare` at most.
// Without them private cars fill every slot and scheduled runs never enter.
const serviceShare=16,perStop=2
// Metres before a stop where runs already under way start with the scene.
const underway=[70,125,180]
// Later runs enter out of sight, at the first of these distances before the
// stop that lies in the arrival ring. A stop beside the player needs about
// 220 m of route, one down the road up to 700 m, past the player.
const upstreams=[222,242,262,...Array.from({length:20},(_,i)=>300+i*20),200,180,160,140,120,100,80,60,40,20]
// Height between a deck carriageway and the street it crosses, at the least.
const levelGap=3
// No lane position lies further than this from the road's axis.
const aside=60
const dot=(a:Pick<Body,'u'|'v'>,b:Pick<Body,'u'|'v'>)=>a.u*b.u+a.v*b.v
const distance=(a:Observer|Body,b:Body)=>Math.hypot(a.x-b.x,a.z-b.z)
const compact=[-1.24,0,1.24]
// AgentGrid indexes vehicle centres. Search out to the longest bumper.
const longest=trolleyDiscs[trolleyDiscs.length-1]+trolleyRadius
const anchors=(b:Body)=>longBody(b.service)?trolleyDiscs:b.service?.coach?coachDiscs:b.service?shuttleDiscs:b.bike?bikeDiscs:compact
const radius=(b:Body)=>longBody(b.service)?trolleyRadius:b.service?.coach?coachRadius:b.service?shuttleRadius:b.bike?bikeRadius:.97
const overhang=(b:Body)=>longBody(b.service)?3.7:b.service?.coach?1.43:b.service?.75:0
// Arcade weight against the player's garage cars, and yaw inertia per unit
// mass, (L²+W²)/12 for a 4.2, 6 and 12 m long body; the trolleybus is
// heavier than the Bogdan, 11.84 by 2.5 m.
export const weight=(b:Pick<Body,'service'|'bike'>)=>longBody(b.service)?11:b.service?.coach?9:b.service?3:b.bike?.52:1
const inertia=(b:Body)=>longBody(b.service)?12.2:b.service?.coach?12.5:b.service?3.3:b.bike?.47:carInertia
export function trafficHull(c:Motorist):Hull{
  return {id:c,x:c.x,z:c.z,u:c.u,v:c.v,discs:anchors(c),radius:radius(c),spin:c.knock?.spin??0,inertia:inertia(c)}
}
// Velocity over the ground, including a shove still sliding out.
export const velocity=(c:Motorist)=>[c.u*c.speed+(c.knock?.vx??0),c.v*c.speed+(c.knock?.vz??0)] as const
// Heading changes tried, left first, when a static obstacle blocks a step.
const edging=[-.12,.12,-.25,.25,-.45,.45]
// Metres a car may move before its open space is checked again.
const slack=1.6
const carEnds=[-1.17,1.17] as const
const parkedOffsets=[-1.37,0,1.37] as const

// Match the three discs used for the player's car, including its nose
// and tail. Foot traffic gets the smaller player radius.
export function hits(c:Body,x:number,z:number,r:number){
  const dx=x-c.x,dz=z-c.z
  const reach=r+2.25+overhang(c)
  if(Math.abs(dx)>reach||Math.abs(dz)>reach)return false
  const pts=anchors(c),rr=(r+radius(c))**2
  for(let i=0;i<pts.length;i++){
    const d=pts[i],ax=dx-d*c.u,az=dz-d*c.v
    if(ax*ax+az*az<rr)return true
  }
  return false
}
function exit(lane:Lane,seed:number,service?:Service,dash?:Pick<NonNullable<Motorist['dash']>,'way'|'plan'>){
  if(service)return through(lane,service)
  const planned=dash?.plan?.get(lane),way=dash?.way
  if(planned)return planned
  if(way){
    // Turn off at the first corner with the next street, else keep straight.
    const i=way.indexOf(lane.road.name??'')
    return i>=0&&lane.next.find(l=>l.road.name===way[i+1])||lane.next[0]
  }
  const preferred=lane.next[0],second=lane.next[1],other=second?.routeOnly?undefined:second
  // Branch occasionally at a genuine junction. A fixed choice per car
  // and approach keeps previewing a turn independent of render cadence.
  return other&&random(seed^lane.road.id^Math.round(lane.b[0]*31))()<.114?other:preferred
}
// Cosine weight: 1 at a two-way seam node, 0 from `seam` metres away.
const ease=(d:number)=>d>=seam?0:.5+.5*Math.cos(Math.PI*Math.max(0,d)/seam)
export function lateral(l:Lane,seed:number,service?:Service,at=0){
  let side=laneSide(l,seed,service,at)
  if(l.tail)side+=(l.tail.side-side)*ease(l.tail.dist+l.len-at)
  if(l.head)side+=(l.head.side-side)*ease(l.head.dist+at)
  return side
}
function laneSide(l:Lane,seed:number,service?:Service,at=0){
  // At the Sich split, the two arms meet head-on at their inner edges.
  // Keep through traffic right there and centred on the short three-lane
  // bends so it cannot cut across a neighbour to reach the fork.
  // On the 24 m Mechnykova link the two tight turns cut across the crown.
  // Track the outer edge through both turns, leaving 1.1 m to the kerb.
  if(l.road.id===1032822870)return l.road.w/2-1.1
  if(l.road.id===88536883||l.road.id===87174612)return l.road.w/4
  if(l.road.id===854517942||l.road.id===87174608)return 0
  // Form one queue before lanes converge. No stop lies on these lanes or on
  // the arms above, so scheduled buses need no kerb offset for boarding here.
  if(l.merge)return l.road.oneway?0:l.offset
  // The dam has a dedicated wire pair over the middle lane. No platforms
  // on the deck: leave the kerb before the first crossbar and merge back.
  if((service?.trolley||service?.trolleybus)&&l.road.name===damName){
    const s=along(l.a[0]+l.u*at,l.a[1]+l.v*at)
    const deck=Math.min(s-damContact.first,damContact.last-s)
    return busOffset(l,at)*Math.max(0,Math.min(1,1-deck/damContact.step))
  }
  if(service)return busOffset(l,at)
  const count=l.road.lanes??Math.round(l.road.w/3.4)
  // Keep a lane preference for the whole trip. Only roads wide enough for
  // a separate through lane get parallel flows, never the home courtyards.
  let side=l.offset
  // The cable span has two lanes towards the city, one to Khortytsia.
  if(l.road.id===cableDeck&&l.sign===1&&seed%2===0)return 0
  if(l.road.oneway&&count>=2&&l.road.w/count>=3.05){
    const idx=count===2?seed%2:Math.floor((count-1)/2)+(seed%5===0?-1:seed%5===1?1:0)
    side=l.road.w*((idx+.5)/count-.5)
  }else if(!l.road.oneway&&count===4&&l.road.w>=12.4&&seed%3===0)side=l.road.w*.375
  return side
}
function position(l:Lane,at:number,seed:number,service?:Service){
  const side=lateral(l,seed,service,at)
  return {x:l.a[0]+l.u*at-l.v*side,z:l.a[1]+l.v*at+l.u*side}
}
function steering(c:Motorist,end:number,start:number){
  let l=c.lane,d=c.at+4.7
  if(d>end){
    d+=start-end;l=c.exit
    while(d>l.len){d-=l.len;l=exit(l,c.seed,c.service,c.dash)}
  }
  const side=lateral(l,c.seed,c.service,d)
  let tx=l.a[0]+l.u*d-l.v*side,tz=l.a[1]+l.v*d+l.u*side
  if(c.drift){tx-=l.v*c.drift;tz+=l.u*c.drift}
  const a=Math.atan2(tz-c.z,tx-c.x)
  const angle=Math.atan2(c.v,c.u)
  return Math.atan2(Math.sin(a-angle),Math.cos(a-angle))
}

// Look through short OSM edges. Otherwise a car only notices red on
// reaching the final segment and may already be past the braking point.
function signalGap(net:SignalNetwork,c:Motorist,brake:number){
  // Expire an amber decision once the line drops behind this car.
  // A later lap through the same junction must obey the new phase.
  const previous=c.committed
  c.committed=undefined
  let lane=c.lane,d=-c.at
  while(d<48){
    const stops=net.stops.get(lane)
    if(stops)for(let s=0;s<stops.length;s++){
      const stop=stops[s]
      const gap=d+stop.at-2.3-overhang(c)
      if(gap<-.001)continue
      const color=phase(net.time,stop.offset)
      if(color==='green')continue
      if(previous===stop||(color==='amber'&&c.speed*c.speed>2*brake*gap)){
        c.committed=stop
        continue
      }
      return gap
    }
    d+=lane.len
    lane=lane===c.lane?c.exit:exit(lane,c.seed,c.service,c.dash)
  }
  return Infinity
}

// Follow the wait chain from o. A crossing yield to a car that is itself
// held up, directly or through a queue, by c can never clear. Exactly one
// car breaks each such loop: the courtesy yielder with the highest seed.
function waitsOn(c:Motorist,o:Motorist){
  let w:Motorist|undefined=o,top=c.seed
  for(let hop=0;w&&hop<12;hop++){
    if(w.waiting===c)return top===c.seed
    if(w.courtesy&&w.seed>top)top=w.seed
    w=w.waiting
  }
  return false
}

// A ring of cars stopped against bodies and following one another never
// moves: no yield rule can part them. Of the cars held by a body, the
// highest seed drives through its obstruction and breaks the lock.
function locked(c:Motorist,o:Motorist){
  let w:Motorist|undefined=o,top=c.seed
  for(let hop=0;w&&!w.courtesy&&hop<12;hop++){
    if(w.bumped&&w.seed>top)top=w.seed
    if(w.waiting===c)return top===c.seed
    w=w.waiting
  }
  return false
}

// Planned path as five points: 4 m behind the car, so a car whose tail
// still covers a point counts, then the car, the end of its lane at the
// turn, the start of the exit lane and 30 m along it. A heading ray misses
// an exit lane that crosses an oncoming approach at an acute junction until
// the car has turned into it, by which time neither car can stop.
const stride=10
// The last four points and the corners follow from the lane, the exit and the
// car's seed and service. frame() keeps them while those stay as they were.
interface Planned{lane?:Lane;exit?:Lane;seed:number;service?:Service;before:boolean;u:number;v:number}
function replan(c:Motorist,out:Float64Array,spans:Float64Array,corners:Float64Array,i:number,old:Planned){
  const o=i*stride
  if(old.lane===c.lane&&old.exit===c.exit&&old.seed===c.seed&&old.service===c.service&&old.before&&c.at<=corners[i*2]){
    if(out[o+2]===c.x&&out[o+3]===c.z&&old.u===c.u&&old.v===c.v)return
    out[o]=c.x-c.u*4;out[o+1]=c.z-c.v*4
    out[o+2]=c.x;out[o+3]=c.z
  }else{
    plan(c,out,corners,i)
    old.lane=c.lane;old.exit=c.exit;old.seed=c.seed;old.service=c.service;old.before=c.at<=corners[i*2]
    for(let n=2;n<4;n++)spans[i*4+n]=Math.hypot(out[o+n*2+2]-out[o+n*2],out[o+n*2+3]-out[o+n*2+1])
  }
  old.u=c.u;old.v=c.v
  for(let n=0;n<2;n++)spans[i*4+n]=Math.hypot(out[o+n*2+2]-out[o+n*2],out[o+n*2+3]-out[o+n*2+1])
}
function plan(c:Motorist,out:Float64Array,corners:Float64Array,i:number){
  const l=c.lane,k=c.exit,cos=l.u*k.u+l.v*k.v
  let end=l.len,start=0
  if(cos<=.75){
    const cross=l.u*k.v-l.v*k.u,side=lateral(l,c.seed,c.service,l.len)
    const back=(cos*side-lateral(k,c.seed,c.service))/cross
    end=l.len+Math.max(-l.len*.72,back)
    start=Math.min(k.len*.72,back*cos+side*cross)
  }
  const ci=i*2
  corners[ci]=end;corners[ci+1]=start
  const atP=Math.max(c.at,end),sideP=lateral(l,c.seed,c.service,atP)
  const sideQ=lateral(k,c.seed,c.service,start),sideR=lateral(k,c.seed,c.service,start+30)
  const o=i*stride
  out[o]=c.x-c.u*4;out[o+1]=c.z-c.v*4
  out[o+2]=c.x;out[o+3]=c.z
  out[o+4]=l.a[0]+l.u*atP-l.v*sideP;out[o+5]=l.a[1]+l.v*atP+l.u*sideP
  out[o+6]=k.a[0]+k.u*start-k.v*sideQ;out[o+7]=k.a[1]+k.v*start+k.u*sideQ
  out[o+8]=k.a[0]+k.u*(start+30)-k.v*sideR;out[o+9]=k.a[1]+k.v*(start+30)+k.u*sideR
}
const meetOut={a:0,b:0}
// First crossing of c's path ahead with all of o's, as distances along
// each from the car itself. `spans` holds the lengths of the four path parts.
function crossing(paths:Float64Array,spans:Float64Array,ci:number,oi:number){
  let along=0
  for(let m=1;m<4;m++){
    const i=ci*stride+m*2,px=paths[i],pz=paths[i+1],dx=paths[i+2]-px,dz=paths[i+3]-pz
    const len=spans[ci*4+m]
    let back=-4
    for(let n=0;n<4;n++){
      const k=oi*stride+n*2,rx=paths[k],rz=paths[k+1],ex=paths[k+2]-rx,ez=paths[k+3]-rz
      const span=spans[oi*4+n],den=dx*ez-dz*ex
      // Shallow crossings are lanes joining, which the follower rule handles.
      if(Math.abs(den)>=.35*len*span&&len*span>1e-9){
        const wx=rx-px,wz=rz-pz,t=(wx*ez-wz*ex)/den,s=(wx*dz-wz*dx)/den
        if(t>=0&&t<=1&&s>=0&&s<=1){meetOut.a=along+t*len;meetOut.b=back+s*span;return meetOut}
      }
      back+=span
    }
    along+=len
  }
  return undefined
}

// Does c's path come within `wide` metres of o's in the next `reach` metres?
// For lanes that join: crossing() ignores cars heading the same way, and the
// follower rule sees the leader only once both bodies share one corridor.
function joining(paths:Float64Array,spans:Float64Array,ci:number,oi:number,wide:number,reach:number){
  const p=ci*stride
  for(let s=0;s<=reach;s+=2){
    let m=1,left=s
    while(m<3&&left>spans[ci*4+m]){left-=spans[ci*4+m];m++}
    const i=p+m*2,f=left/(spans[ci*4+m]||1),x=paths[i]+(paths[i+2]-paths[i])*f,z=paths[i+1]+(paths[i+3]-paths[i+1])*f
    for(let n=1;n<4;n++){
      const len=spans[oi*4+n]
      if(len<1e-6)continue
      const k=oi*stride+n*2,rx=paths[k],rz=paths[k+1],u=(paths[k+2]-rx)/len,v=(paths[k+3]-rz)/len
      const along=(x-rx)*u+(z-rz)*v
      if(along>=0&&along<=len&&Math.abs((x-rx)*v-(z-rz)*u)<wide)return true
    }
  }
  return false
}

// The speed c must drop to when, at their present speeds, its body meets o's
// within 0.6 s; Infinity when they stay clear. Moving bodies that touch stop
// within one frame, so brake before that. The one further behind does it, as
// in bumps(). A crawling car is let through, so nobody waits here for good.
const foresee=[.2,.4,.6] as const
// m/s²: the hardest braking for a merge slot that closes in front of a car.
const firm=9
function closing(c:Motorist,o:Motorist,dx:number,dz:number,cosine:number){
  if(c.speed<=1||Math.abs(dx)>18||Math.abs(dz)>18)return Infinity
  const behind=dx*c.u+dz*c.v
  if(behind<0&&behind<-(dx*o.u+dz*o.v))return Infinity
  const pts=anchors(c),r=radius(c),vx=c.u*c.speed-o.u*o.speed,vz=c.v*c.speed-o.v*o.speed
  for(let k=0;k<foresee.length;k++){
    const x=c.x+vx*foresee[k],z=c.z+vz*foresee[k]
    for(let j=0;j<pts.length;j++)
      if(hits(o,x+c.u*pts[j],z+c.v*pts[j],r))return Math.max(0,o.speed*cosine-.5)
  }
  return Infinity
}

function mergeDistance(c:Motorist,m:Merge){
  return Math.hypot(m.x-c.x,m.z-c.z)
}
// The feeder crosses the diverging track well upstream of the vertex.
// Keep its queue outside the 22 m conflict area, including a coach length.
function mergeLine(l:Lane){
  return l.road===l.merge?.feeder?30:10
}
function approaching(c:Motorist,m:Merge){
  return (m.x-c.x)*c.lane.u+(m.z-c.z)*c.lane.v>0
}
// Grant the crossing in batches so a continuous stream cannot starve
// the feeder. Opposite through movements can run together unless they
// turn into the same exit, in which case the side road gets its own slot.
function mergeGap(c:Motorist,cars:Motorist[],time:number){
  const m=c.lane.merge
  if(!m||!approaching(c,m))return Infinity
  const gap=mergeDistance(c,m)-mergeLine(c.lane)
  if(gap<0||gap>30)return Infinity
  const feeder=c.lane.road===m.feeder
  const phase=time%18
  const reserved=feeder?phase<7:phase>=7&&(!m.sharedExit||(c.lane.road===m.opposing)===(phase<15))
  // An empty approach gives up its slot. Wait for the previous batch
  // to clear the diverging carriageway as well as the common vertex.
  for(const o of cars){
    if(o.lane.merge!==m||o===c)continue
    if(approaching(o,m)){
      if(o.lane.road===c.lane.road||!feeder&&!m.sharedExit&&o.lane.road!==m.feeder)continue
      const remaining=mergeDistance(o,m)-mergeLine(o.lane)
      if(remaining<0||!reserved&&remaining<25)return gap
    }else{
      const dx=m.x-o.x,dz=m.z-o.z,lim=feeder&&o.lane.road!==m.opposing?22:6
      if(dx*dx+dz*dz<lim*lim)return gap
    }
  }
  return Infinity
}

// At the Sich ring a single-lane arm joins the three-lane ring at a slant,
// where a bus and a car side by side cannot both fit. A bus on the arm lets
// the ring pass, and the ring waits for one that is already at the join.
const sichArm=87174609,sichRing=488555842,sichNode=[-2548,1083] as const
const sichLeft=(c:Motorist)=>Math.hypot(sichNode[0]-c.x,sichNode[1]-c.z)-14-overhang(c)
function sichGap(c:Motorist,cars:Motorist[]){
  const id=c.lane.road.id
  if(id!==sichArm&&id!==sichRing)return Infinity
  const gap=sichLeft(c)
  if(gap< -.25||gap>28)return Infinity
  for(const o of cars){
    if(!c.service&&!o.service||o.lane.road.id!==(id===sichArm?sichRing:sichArm))continue
    if(sichLeft(o)<(id===sichArm?Math.max(o.speed,3)*2.4-6:-.25))return Math.max(0,gap)
  }
  return Infinity
}

// The short one-way arms on Tovaryska share a turn with Panasa Myrnoho.
// Hold the next approach until the previous car's tail clears the junction.
// At the divided crossings on Solidarnosti and Ivanova, reserve the
// entire median together. A car already in it must reach the other side.
function narrowJunction([x,z]:Point){
  return x===-3479.45&&z===-4236.15||
    x===4793.75&&z===446.17||x===4785.14&&z===446.97||
    x===7513.65&&z===2018.23||avenueTurn(x,z)
}
function median(l:Lane){
  return l.road.id===156582976||l.road.id===813891096||l.road.id===552443968
}
function junctionDistance(c:Motorist){
  const {lane,at,exit}=c
  if(median(lane))return 0
  if(narrowJunction(lane.b)||median(exit))return lane.len-at
  if(exit.len<12&&narrowJunction(exit.b))return lane.len-at+exit.len
  return Infinity
}
// At Ivanova the diagonal crosses the through lane beyond the node.
// Even a stationary bonnet 6 m back can trap a car leaving the median.
function junctionLine(c:Motorist){
  const {lane,exit}=c
  return (lane.b[0]===7513.65&&lane.b[1]===2018.23||exit.road.id===552443968?12:avenueStop(lane.road.id)||5)+overhang(c)
}
function junctionCommitted(c:Motorist){
  const d=junctionDistance(c)
  return d>=0&&d<junctionLine(c)-.25||narrowJunction(c.lane.a)&&c.at<8
}
// Level at the line, the car that arrived first goes first. The seed alone
// let a steady stream of low seeds from one arm starve the others.
function first(o:Motorist,c:Motorist){
  // A fixed stamp, not a running count: both cars read the same order
  // whichever of them moves first in the frame.
  const w=(c.gated??Infinity)-(o.gated??Infinity)
  return w>.5||!(w< -.5)&&o.seed<c.seed
}
function junctionGap(c:Motorist,cars:Motorist[]){
  const d=junctionDistance(c),stop=junctionLine(c)
  if(d<stop-.25||d>28)return Infinity
  for(const o of cars){
    if(o===c||o.lane===c.lane||Math.abs(o.x-c.x)>60||Math.abs(o.z-c.z)>60)continue
    const {a}=o.lane
    if(narrowJunction(a)&&o.at<(o.lane.road.id===110574339?14:8)+overhang(o))return Math.max(0,d-stop)
    const remaining=junctionDistance(o)
    if(remaining>=0&&remaining<18&&
      (remaining<junctionLine(o)-.25||remaining<d-.8||Math.abs(remaining-d)<=.8&&first(o,c)))
      return Math.max(0,d-stop)
  }
  return Infinity
}

// A chase car goes round the player and slower cars ahead of it when the road
// leaves room beside them and nobody comes the other way. A car parked across
// a narrow street still stops it.
function swerve(c:Motorist,p:Observer,cars:readonly Motorist[],half:number,usual:number){
  const {a,u,v}=c.lane,own=(c.z-a[1])*u-(c.x-a[0])*v,reach=14+c.speed*1.3
  // Metres off the axis and the room each one needs beside it.
  const others:number[][]=[]
  const meet=(x:number,z:number,wide:number,far:number)=>{
    const along=(x-c.x)*u+(z-c.z)*v,at=(z-a[1])*u-(x-a[0])*v
    if(along>-5&&along<far&&Math.abs(at)<half+1)others.push([at,wide])
  }
  if(!c.dash!.patrol&&!p.ghost&&p.drive&&!p.trip&&!p.belowStreet)meet(p.x,p.z,2.35+1.5*Math.abs(Math.sin(p.yaw)*v+Math.cos(p.yaw)*u),reach)
  for(const o of cars){
    if(o===c||o.dash)continue
    const same=o.u*u+o.v*v
    if(same>.72&&o.speed<c.dash!.pace-3)meet(o.x,o.z,radius(c)+radius(o)+.4,reach)
    else if(same< -.5)meet(o.x,o.z,radius(c)+radius(o)+.2,reach+20+o.speed*2)
  }
  const clear=(at:number)=>Math.abs(at)<=half-1&&others.every(([o,wide])=>Math.abs(o-at)>=wide-.01)
  if(clear(usual))return usual
  let best:number|undefined
  for(const [at,wide] of others)for(const s of sides){
    const way=at+s*wide
    if(clear(way)&&(best===undefined||Math.abs(way-own)<Math.abs(best-own)))best=way
  }
  return best??usual
}
const sides=[-1,1] as const
// Metres off the usual line: a chase takes the crown, everyone near it the kerb.
function sidestep(c:Motorist,chase:readonly Motorist[],p:Observer,cars:readonly Motorist[]){
  const l=c.lane,half=l.road.w/2,side=lateral(l,c.seed,c.service,c.at)
  if(c.dash)return swerve(c,p,cars,half,l.road.oneway?-Math.max(0,half-1.35):Math.min(side,.35))-side
  if(c.service)return 0
  for(const d of chase){
    const dx=c.x-d.x,dz=c.z-d.z,along=dx*d.u+dz*d.v
    if(along>-9&&along<75&&Math.abs(dx*d.v-dz*d.u)<13&&Math.abs(dot(c,d))>.7)return Math.max(0,half-1.2-side)
  }
  return 0
}

export class Traffic {
  cars:Motorist[]=[]
  guests:readonly Guest[]=[]
  // Discs of helicopters the player left on the ground.
  stands:readonly {x:number;z:number;r:number}[]=[]
  // A movable body at a point other than a traffic car, such as a parked
  // car a sliding car runs into.
  strike?:(x:number,z:number,r:number)=>Hit|undefined
  // Drawn with the traffic in place of the player's own car. The player
  // drives it, so it takes no part in the simulation.
  worn?:Motorist
  readonly buses:BusNetwork
  readonly trolleys:BusNetwork
  readonly lanes:Lane[]
  private bins=new Map<number,Spawn[]>()
  // People on the painted crossings, from footTraffic.ts.
  crossers:readonly Crosser[]=[]
  private clock=0
  private wave=0
  private world:World
  get place(){return this.world}
  private blocked:Blocked
  // Cars by 24 m cell. Rebuilt when the array is replaced or resized and
  // moved with each car inside frame(), the only writer of car positions.
  private grid=new AgentGrid(24,most+8)
  private indexed:Motorist[]=[]
  private near=new Int32Array(most+8)
  // Cars locked against the one being moved, which it may pass through.
  private ghosts:Motorist[]=[]
  private paths=new Float64Array((most+8)*stride)
  private spans=new Float64Array((most+8)*4)
  private corners=new Float64Array((most+8)*2)
  private planned:Planned[]=[]
  private chase:Motorist[]=[]
  // Players' cars moving fast enough to run into somebody.
  private threats:(Threat&{y?:number})[]=[]
  private around:Neighbour[]=[]
  // Cars this place holds, and the player's course since the last refill.
  private limit=capacity
  // Scaled down by adaptiveLoad under CPU/GPU relief; 1 keeps full traffic.
  density=1
  private last?:{x:number;z:number}
  private probe:Body&Pick<Motorist,'lane'>={x:0,z:0,u:0,v:0,service:undefined,lane:undefined as unknown as Lane}
  private probeEdged:Body&Pick<Motorist,'lane'>={x:0,z:0,u:0,v:0,service:undefined,lane:undefined as unknown as Lane}
  private hit=new Int32Array(most+8)
  constructor(world:World,blocked:Blocked=()=>false){
    this.world=world;this.blocked=blocked
    const rnd=random(7831)
    const lanes=this.lanes=world.signals?.lanes??lanesFor(cityDay?openRoads(world.city.roads):world.city.roads)
    this.buses=new BusNetwork(world,lanes)
    this.trolleys=new BusNetwork(world,lanes,true)
    const trials=startTrials(lanes.filter(l=>!l.routeOnly))
    for(const trial of trials){
      const spacing=trial.limit>=12?41:trial.limit>=11?58:trial.limit>9?93:164
      for(let s=rnd()*spacing;s<trial.len;s+=spacing){
        const {lane,at}=startOn(trial,s)
        const {x,z}=position(lane,at,0)
        const k=key(Math.floor(x/size),Math.floor(z/size))
        if(!this.bins.has(k))this.bins.set(k,[])
        this.bins.get(k)!.push(spawn(lane,at,Math.floor(rnd()*1e8)))
      }
    }
    // Drawn from their own sequence, so every other street keeps its starts.
    const extra=random(2015)
    for(const trial of trials)if(trial.limit>=12)for(let s=extra()*avenueSpacing;s<trial.len;s+=avenueSpacing){
      const {lane,at}=startOn(trial,s)
      const {x,z}=position(lane,at,0)
      if(bustle(world,x,z)<.9)continue
      const k=key(Math.floor(x/size),Math.floor(z/size))
      if(!this.bins.has(k))this.bins.set(k,[])
      this.bins.get(k)!.push(spawn(lane,at,Math.floor(extra()*1e8)))
    }
  }
  private index(){
    const cars=this.cars
    if(this.indexed===cars&&this.grid.count===cars.length)return
    this.indexed=cars
    this.grid.clear()
    for(const c of cars)this.grid.add(c.x,c.z)
    if(this.near.length<cars.length){this.near=new Int32Array(cars.length*2);this.hit=new Int32Array(cars.length*2)}
  }
  // With `y`, a car on a road deck and one on the street below it stop
  // blocking each other: overpasses clear crossed streets by 5.2 m (issue #20).
  obstacle=(x:number,z:number,r:number,except?:Motorist,y?:number)=>!!this.carAt(x,z,r,except,y)
  carAt(x:number,z:number,r:number,except?:Motorist,y?:number){
    this.index()
    const reach=r+longest,cars=this.cars,out=this.hit
    const n=this.grid.query(x-reach,z-reach,x+reach,z+reach,out)
    for(let k=0;k<n;k++){
      const c=cars[out[k]]
      if(c!==except&&hits(c,x,z,r)&&!this.apart(c,y))return c
    }
  }
  apart(c:Pick<Motorist,'x'|'z'|'lane'>,y:number|undefined){
    if(y===undefined)return false
    // Mirrored cars have no lane. Match vehiclePose by placing them on the top surface.
    const at=!c.lane||c.lane.road.bridge?this.world.ground(c.x,c.z,undefined,true):this.world.height(c.x,c.z)
    return Math.abs(at-y)>levelGap
  }
  reset(p:Observer){
    this.cars=[];this.clock=0;this.wave=0;this.last=undefined
    this.seed(p,true)
    this.cars=this.arrivals(this.cars,p)
  }
  // A protected driver lets live traffic pass through. At a cut a bus can
  // already be inside the car or its chase camera before the first frame.
  // Check only the fleets about to be revealed, including an early handoff.
  private arrivals(cars:Motorist[],p:Observer){
    if(!p.drive||!p.ghost)return cars
    const {x,y,z,yaw,bulk}=p,driver={x,y,z,yaw,bulk,drive:true}
    const u=Math.sin(yaw),v=Math.cos(yaw),boom=bulk?.boom??6.85
    const reach=boom+longest+1
    return cars.filter(c=>{
      if(Math.abs(c.x-x)>reach||Math.abs(c.z-z)>reach)return true
      if(this.touches(c,driver))return false
      for(let d=boom;d>1;d-=1)if(hits(c,x-u*d,z+v*d,.6))return this.apart(c,y)
      return true
    })
  }
  // A district expansion replaces the lane graph. A network mirror has no
  // lanes at all. Keep the last displayed poses and recover local routes
  // once at takeover, never while stepping the fleet.
  resume(p:Observer,previous:Motorist[]){
    const nearby=previous.filter(c=>distance(p,c)<retainRange).sort((a,b)=>distance(p,a)-distance(p,b))
    // Eight metres for a turn or prediction drift, plus the lane offset.
    const margin=8+aside,reach=retainRange+margin
    const lanes=this.lanes.filter(l=>Math.abs(l.a[0]-p.x)<reach+l.len&&Math.abs(l.a[1]-p.z)<reach+l.len)
    const cars:Motorist[]=[]
    for(const c of nearby){
      if(cars.length>=most)break
      let best=64,lane:Lane|undefined,at=0
      for(const l of lanes){
        const dx=c.x-l.a[0],dz=c.z-l.a[1]
        if(Math.abs(dx)>l.len+margin||Math.abs(dz)>l.len+margin)continue
        const heading=c.u*l.u+c.v*l.v
        if(heading<.45)continue
        const along=clamp(dx*l.u+dz*l.v,0,l.len)
        const pt=position(l,along,c.seed,c.service)
        const score=(c.x-pt.x)**2+(c.z-pt.z)**2+16*(1-heading)
        if(score<best){best=score;lane=l;at=along}
      }
      if(!lane)continue
      const next=motorist({...c,dash:c.dash?.patrol?undefined:c.dash,lane,at,exit:exit(lane,c.seed,c.service),waiting:undefined,committed:undefined,space:undefined,dodge:undefined,startled:false,weave:undefined})
      if(this.clear(next,p))cars.push(next)
    }
    if(!cars.length)return false
    this.cars=cars
    this.last={x:p.x,z:p.z}
    return true
  }
  // Reset, then drive on for a few seconds, so an arrival finds queues at the
  // lights and buses under way instead of evenly spaced starts. Coarse steps
  // keep it cheap, and a step per yield lets the caller spread them. Until the
  // end nobody can see the cars, so they must not block anybody either.
  *preroll(p:Observer,seconds=6,step=.12):Generator<void,void>{
    this.reset(p)
    const lights=this.world.signals
    // Rewind the lights to arrive at the phase already on show.
    let time=lights?((lights.time-seconds)%period+period)%period:0
    let cars=this.cars
    this.cars=[]
    try{
      for(let i=Math.round(seconds/step);i>0;i--){
        yield
        const shown=lights?.time
        if(lights)lights.time=time
        this.cars=cars
        this.frame(p,step)
        cars=this.cars
        this.cars=[]
        if(lights){time=lights.time;lights.time=shown!}
      }
    }finally{this.cars=this.arrivals(cars,p)}
  }
  private clear(c:Body&Pick<Motorist,'lane'>,p:Observer,solid=true){
    return !this.touches(c,p)&&this.room(c,solid)
  }
  private touches(c:Body&Pick<Motorist,'lane'>,p:Observer){
    if(p.ghost)return false
    // The host vehicle already occupies the seat. Counting it again as
    // a pedestrian would stop its own departure. A player on the other
    // level of an overpass never holds a car back.
    // Few cars are near enough to touch, so measure the levels only for them.
    if(!p.trip&&!p.belowStreet&&hits(c,p.x,p.z,p.drive?.94:.34))return !this.apart(c,p.y)
    if(p.drive){
      const s=Math.sin(p.yaw),co=Math.cos(p.yaw)
      const ends=p.bulk?.discs??carEnds,r=p.bulk?.radius??.94
      for(let i=0;i<ends.length;i++){
        const d=ends[i]
        if(hits(c,p.x+s*d,p.z-co*d,r))return !this.apart(c,p.y)
      }
    }
    return false
  }
  // A car the player is already pressed against may still pull away.
  private leaves(c:Motorist,body:Body&Pick<Motorist,'lane'>,p:Observer){
    return this.touches(c,p)&&(p.x-body.x)**2+(p.z-body.z)**2>(p.x-c.x)**2+(p.z-c.z)**2&&this.room(body)
  }
  // Use the same kerb offset and obstacle checks as the scheduled fleet.
  departure(lane:Lane,at:number,service:Service,seed:number){
    const c=motorist({lane,at,seed,service,...position(lane,at,seed,service),u:lane.u,v:lane.v,
      speed:0,cruise:.81,exit:exit(lane,seed,service),paint:.01,shape:.07,metres:0,braking:false})
    if(this.room(c))return c
  }
  private room(c:Body,solid=true){
    const pts=anchors(c),r=radius(c)-.05
    for(let i=0;i<pts.length;i++){
      const d=pts[i],x=c.x+c.u*d,z=c.z+c.v*d
      if(this.blocked(x,z,r)||solid&&this.world.wall(x,z,r)||this.world.wet(x,z))return false
    }
    return true
  }
  // Walls never move, so a car on an open carriageway asks once for a circle
  // around its whole body and `slack` metres more, then not again until it has
  // used the slack up. Near a wall every disc is asked as before.
  private walled(c:Motorist,x:number,z:number){
    const s=c.space??={x:Infinity,z:Infinity,open:false}
    if((x-s.x)**2+(z-s.z)**2>=slack*slack){
      s.x=x;s.z=z
      s.open=!this.world.wall(x,z,anchors(c).at(-1)!+radius(c)+slack)
    }
    return !s.open
  }
  private seed(p:Observer,initial:boolean){
    const a=Math.floor(p.x/size),b=Math.floor(p.z/size)
    const candidates:Motorist[]=[]
    const busy=bustle(this.world,p.x,p.z)
    // Buses keep their timetable. Everybody else goes home for the night.
    const crowded=busy>.5,share=outdoors()
    this.limit=Math.max(8,Math.round((capacity+(most-capacity)*busy)*this.density))
    // Metres since the last refill a second ago. A longer step is a jump.
    let mx=p.x-(this.last?.x??p.x),mz=p.z-(this.last?.z??p.z),pace=Math.hypot(mx,mz)
    if(pace<5||pace>70||!busy)pace=0
    else{mx/=pace;mz/=pace}
    this.last={x:p.x,z:p.z}
    for(let i=a-3;i<=a+3;i++)for(let j=b-3;j<=b+3;j++){
      const starts=this.bins.get(key(i,j))
      if(starts)for(const s of starts){
        const {lane:l,at}=s
        // Most starts have no turn now or lie outside the ring. Tell so from
        // the lane itself, before working out where on the road the car keeps.
        // A driver on the avenue crosses the ring in three or four seconds, and
        // the avenue should never run dry.
        const due=initial||(crowded&&(pace>0||l.limit>=12)?this.wave%2===s.even:this.wave%s.turns===s.turn)
        if(!due&&!pace)continue
        const ax=p.x-l.a[0]-l.u*at,az=p.z-l.a[1]-l.v*at
        if(ax*ax+az*az>(275+aside)**2)continue
        const seed=s.seed+this.wave*100000000,pt=position(l,at,seed)
        const dx=p.x-pt.x,dz=p.z-pt.z,r=Math.hypot(dx,dz)
        if(r>275||r<(initial?12:202))continue
        // Coming towards the player, or ahead of a player who will catch up.
        const caught=pace>0&&r>=overtaken&&-(dx*mx+dz*mz)>r*.7&&l.u*mx+l.v*mz>.7
        if(!initial&&(!caught&&dx*l.u+dz*l.v<r*.38||!due))continue
        if(!awake(seed,share))continue
        const rnd=random(seed),cruise=.76+.24*rnd()
        // New arrivals must not bypass a closed approach.
        if(l.merge&&Math.hypot(pt.x-l.merge.x,pt.z-l.merge.z)<mergeLine(l))continue
        candidates.push(motorist({lane:l,at,seed,...pt,u:l.u,v:l.v,cruise,speed:l.limit*cruise,exit:exit(l,seed),
          paint:rnd(),shape:rnd(),metres:0,braking:false}))
      }
    }
    // Dispatch before ordinary traffic fills the kerb. Later arrivals enter
    // upstream at the hidden boundary, never in front of a waiting player.
    // Buses first, then trolleybuses half a cycle later from the same stops.
    // The first pass of an opening fills the stops, the second the road before them.
    for(const moving of initial?[false,true]:[false])for(const mode of ['bus','ziu','electric'] as const)for(const stop of
      mode==='electric'?this.trolleys.starts:initial||mode==='ziu'?this.buses.starts:this.buses.served.values()){
      const electric=mode==='electric',trolleybus=mode==='ziu'
      if(!this.buses.serves(stop,trolleybus))continue
      if((moving||!initial)&&this.scheduled()>=serviceShare)break
      const {id}=stop,seed=id%90000000+1000000000+this.wave*100000000+(electric?90000000:trolleybus?7:0)+(moving?13:0)
      const tick=this.wave+id+(electric?7:trolleybus?14:0)
      if(!initial&&tick%28!==0)continue
      const service=electric?this.trolleys.dispatch(stop,Math.floor(tick/28),initial):trolleybus?this.buses.trolleyDeparture(stop,seed,this.wave):this.buses.departure(stop,seed,this.wave)
      if(this.cars.length>=this.limit)continue
      // A car at the preferred upstream point must not cancel an entire
      // service interval. The alternates stay out of sight on the same route.
      let c:Motorist|undefined
      for(const upstream of moving?underway:initial?(electric?[0,32,52]:[0]):upstreams){
        const start=!upstream?stop:(electric?this.trolleys:this.buses).upstream(stop,service,upstream)
        if(!start)continue
        const {lane,at}=start
        const pt=position(lane,at,seed,service)
        const dx=p.x-pt.x,dz=p.z-pt.z,d=Math.hypot(dx,dz)
        if(d>(initial?242:325)||moving&&d<30||!initial&&(d<193||dx*lane.u+dz*lane.v<d*.36))continue
        const arrival=motorist({lane,at,seed,service,...pt,u:lane.u,v:lane.v,speed:initial&&!moving?0:8.5,cruise:.81,
          exit:exit(lane,seed,service),paint:id%5===0?.69:.01,shape:.07,metres:0,braking:initial&&!moving})
        if(!this.clear(arrival,p)||this.cars.some(o=>distance(o,arrival)<14))continue
        if(moving&&this.world.signals){
          const gap=signalGap(this.world.signals,arrival,5.2)
          if(gap<2)continue
          arrival.speed=Math.min(arrival.speed,Math.sqrt(8*(gap-1.55)))
        }
        if(initial&&upstream){service.atStop=undefined;service.door=service.remaining=0}
        c=arrival
        break
      }
      if(!c)continue
      const {lane,at}=c
      this.cars.push(c)
      // Milenko's 2015 Metalurhiv view has two white vans flanking the
      // yellow bus. Only the coach is identified, so keep the two vans on the unnumbered approach.
      if(initial&&!moving&&!electric&&id===4126457164)for(const shift of [8.15,-8.15]){
        if(at+shift<3||at+shift>lane.len-3||this.cars.length>=this.limit)continue
        const van=motorist({...c,at:at+shift,seed:seed+Math.sign(shift)*531,
          ...position(lane,at+shift,seed,service),
          service:{...service,line:busLine(12432678),vehicle:undefined,coach:false,shuttle:'Sprinter',remaining:shift>0?2.7:8.4}})
        if(this.clear(van,p)&&!this.cars.some(o=>distance(o,van)<8))this.cars.push(van)
      }
    }
    candidates.sort((a,b)=>distance(p,a)-distance(p,b))
    // Reserve at most two ordinary traffic slots for through buses.
    // Choose clear, separated approaches before filling the same road with cars.
    const coaches=this.cars.filter(c=>c.service?.coach&&c.service.line.id===0)
    for(const c of candidates){
      if(coaches.length>=2||this.cars.length>=this.limit)break
      const {lane,at,seed}=c
      if(lane.limit<10||lane.road.w<6.8||at<4||lane.len-at<5||distance(p,c)<18)continue
      const service=throughCoach()
      const bus=motorist({...c,...position(lane,at,seed,service),service,cruise:.78,speed:lane.limit*.72,
        exit:exit(lane,seed,service)})
      if(!this.clear(bus,p)||this.cars.some(o=>o.seed===seed||distance(o,bus)<16)||
        coaches.some(o=>distance(o,bus)<104))continue
      if(this.world.signals&&signalGap(this.world.signals,bus,5.2)<14)continue
      coaches.push(bus);this.cars.push(bus)
    }
    // Minibuses that are not calling here: the avenue is full of them.
    const vans=crowded?Math.round(busy*this.limit/9):0
    let passing=0
    for(const c of this.cars)if(bold(c.service)&&!c.service!.line.id)passing++
    if(passing<vans)for(const c of candidates){
      if(passing>=vans||this.cars.length>=this.limit)break
      const {lane,at,seed}=c
      const lines=linesOf(lane.road)
      if(lane.limit<12||!lines||at<4||lane.len-at<5||distance(p,c)<18)continue
      // Away from the kerb, where the buses stand.
      const service=throughVan(),way=lines[seed%Math.max(1,lines.length-1)],drift=way-lateral(lane,seed,service,at)
      const pt=position(lane,at,seed,service)
      const van=motorist({...c,x:pt.x-lane.v*drift,z:pt.z+lane.u*drift,service,weave:calm(way),drift,cruise:.81,paint:seed%5===0?.69:.01,shape:.07,exit:exit(lane,seed,service)})
      if(!this.clear(van,p)||this.cars.some(o=>o.seed===seed||distance(o,van)<14))continue
      if(this.world.signals&&signalGap(this.world.signals,van,5.2)<14)continue
      passing++;this.cars.push(van)
    }
    const room=this.limit-this.reserve(p)
    for(const c of candidates){
      if(this.cars.length>=room)break
      // On the crowded avenue neighbours in separate lanes may drive abreast.
      if(!this.clear(c,p)||this.cars.some(o=>o.seed===c.seed||distance(o,c)<11.5&&
        !(crowded&&Math.abs((o.x-c.x)*c.v-(o.z-c.z)*c.u)>=abreast&&dot(o,c)>.9)))continue
      if(this.world.signals){
        const gap=signalGap(this.world.signals,c,5.2)
        if(gap<2)continue
        c.speed=Math.min(c.speed,Math.sqrt(8*(gap-1.55)))
      }
      this.cars.push(c)
    }
  }
  private scheduled(){
    let n=0
    for(const c of this.cars)if(c.service?.line.id)n++
    return n
  }
  // Slots still held for scheduled runs that can reach this place.
  private reserve(p:Observer){
    let near=0
    for(const list of [this.buses.starts,this.trolleys.starts])for(const {lane,at} of list){
      if(Math.hypot(p.x-lane.a[0]-lane.u*at,p.z-lane.a[1]-lane.v*at)<325)near++
    }
    return Math.max(0,Math.min(serviceShare,near*perStop)-this.scheduled())
  }
  // Put a chase car on the lane nearest to a point, or undefined when none is
  // free there. The farthest ordinary car makes room for it.
  dash(x:number,z:number,u:number,v:number,pace:number,shape:number,paint:number,seed:number,way?:readonly string[]){
    let best=30,found:Motorist|undefined
    for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(const {lane,at} of this.bins.get(key(Math.floor(x/size)+i,Math.floor(z/size)+j))??[]){
      const on=clamp(at+(x-lane.a[0]-lane.u*at)*lane.u+(z-lane.a[1]-lane.v*at)*lane.v,0,lane.len)
      const pt=position(lane,on,seed),d=Math.hypot(pt.x-x,pt.z-z)
      if(d>=best||lane.u*u+lane.v*v<.5)continue
      best=d
      found=motorist({lane,at:on,seed,...pt,u:lane.u,v:lane.v,speed:0,cruise:1,exit:exit(lane,seed,undefined,{way}),paint,shape,metres:0,braking:false,dash:{pace,way}})
    }
    if(!found)return
    const car=found
    this.cars=this.cars.filter(c=>distance(c,car)>9)
    if(this.cars.length>=this.limit)this.cars=this.cars.sort((a,b)=>Number(!!b.dash)-Number(!!a.dash)||distance(a,car)-distance(b,car)).slice(0,this.limit-1)
    this.cars.push(car)
    return car
  }
  // The same stretch of a two-way road, the other way.
  opposite(l:Lane){
    if(l.road.oneway||l.road.bridge||l.road.w<6.5)return
    return this.lanes.find(o=>o.road===l.road&&o.sign===-l.sign&&o.a[0]===l.b[0]&&o.a[1]===l.b[1]&&o.b[0]===l.a[0]&&o.b[1]===l.a[1])
  }
  canTurnBack=(c:Motorist)=>!!this.opposite(c.lane)
  // Put a car on the lane back. The usual steering swings it round.
  turnBack(c:Motorist){
    const back=this.opposite(c.lane)
    if(!back)return false
    c.at=(c.x-back.a[0])*back.u+(c.z-back.a[1])*back.v
    c.lane=back;c.exit=exit(back,c.seed,c.service,c.dash);c.drift=c.committed=undefined
    return true
  }
  // Apply a velocity change (ix, iz) at the point (px, pz). The driver lets go
  // of the lane: the car slides and turns until tyre friction stops it.
  shove=(c:Motorist,ix:number,iz:number,px:number,pz:number)=>{
    if(!c.knock){
      c.knock={vx:c.u*c.speed,vz:c.v*c.speed,spin:0,rest:0,rollHit:undefined}
      c.speed=0
    }
    const k=c.knock
    if(!c.service&&!c.bike)tip(k,iz*c.u-ix*c.v)
    k.vx+=ix;k.vz+=iz
    k.spin=clamp(k.spin+((px-c.x)*iz-(pz-c.z)*ix)/inertia(c)*rotationGain,-2.5,2.5)
    k.rest=1.1+c.seed%7*.1
  }
  private touching(c:Motorist,x:number,z:number,u:number,v:number){
    const cars=this.cars,out=this.hit,pts=anchors(c),r=radius(c)
    const extent=r+pts[pts.length-1],span=extent+longest
    const n=this.grid.query(x-span,z-span,x+span,z+span,out)
    for(let k=0;k<n;k++){
      const o=cars[out[k]]
      if(o===c)continue
      // Grid buckets can include the entire queue. Reject distant cars
      // before testing each pair of bumper discs.
      const other=anchors(o),reach=extent+radius(o)+other[other.length-1]
      const dx=x-o.x,dz=z-o.z
      if(dx*dx+dz*dz>reach*reach)continue
      for(let j=0;j<pts.length;j++){
        const a=pts[j]
        if(hits(o,x+u*a,z+v*a,r))return o
      }
    }
  }
  private slide(c:Motorist,i:number,dt:number,p:Observer,wet:boolean){
    const k=c.knock!
    c.braking=true;c.waiting=undefined;c.courtesy=false;c.bumped=false
    if(k.rollHit)settle(k,dt)
    const s=Math.sqrt(k.vx*k.vx+k.vz*k.vz)
    if(s>0){const f=Math.max(0,s-dt*(wet?4.6:6.4))/s;k.vx*=f;k.vz*=f}
    k.spin*=Math.exp(-dt*(wet?1.85:2.6))
    if(s<.05&&Math.abs(k.spin)<.05){
      k.vx=k.vz=k.spin=0
      k.rest-=dt
      if(k.rest<=0&&!k.rollHit)c.knock=undefined
      return
    }
    const angle=k.spin*dt,cos=Math.cos(angle),sin=Math.sin(angle)
    let u=c.u*cos-c.v*sin,v=c.v*cos+c.u*sin
    const x=c.x+k.vx*dt,z=c.z+k.vz*dt
    const o=this.touching(c,x,z,u,v)
    if(o){
      const hull=trafficHull(o)
      const point=contactPatch(x,z,u,v,anchors(c),radius(c),hull,x-c.x,z-c.z)
      if(point){
        passShove(k,c.x,c.z,weight(c),inertia(c),point,{
          hull,mass:weight(o),vx:o.u*o.speed+(o.knock?.vx??0),vz:o.v*o.speed+(o.knock?.vz??0),
          push:(ix,iz,px,pz)=>this.shove(o,ix,iz,px,pz)
        })
      }
      return
    }
    const body=this.probe
    body.x=x;body.z=z;body.u=u;body.v=v;body.service=c.service;body.bike=c.bike;body.lane=c.lane
    if(!this.clear(body,p)&&!this.leaves(c,body,p)){
      if(this.strikes(c,x,z,u,v))return
      body.u=c.u;body.v=c.v
      if(k.spin&&(this.clear(body,p)||this.leaves(c,body,p))){u=c.u;v=c.v;k.spin=0}
      // The player moves separately. A bumper can still be in the way
      // for one step after the impulse. Wait for clearance under friction.
      else if(p.drive&&this.touches(body,p))return
      else{k.vx=k.vz=k.spin=0;return}
    }
    c.metres+=(x-c.x)*u+(z-c.z)*v
    c.x=x;c.z=z;c.u=u;c.v=v
    this.grid.move(i,x,z)
    c.at=(x-c.lane.a[0])*c.lane.u+(z-c.lane.a[1])*c.lane.v
  }
  // A sliding car meeting a movable body, such as a parked car, hands it
  // part of its momentum along the slide.
  private strikes(c:Motorist,x:number,z:number,u:number,v:number){
    const k=c.knock!,s=Math.hypot(k.vx,k.vz)
    if(!this.strike||s<.05)return false
    for(const a of anchors(c)){
      const px=x+u*a,pz=z+v*a,t=this.strike(px,pz,radius(c))
      if(!t?.push)continue
      if(t.hull){
        const point=contactPatch(x,z,u,v,anchors(c),radius(c),t.hull,x-c.x,z-c.z)
        if(point){passShove(k,c.x,c.z,weight(c),inertia(c),point,t);return true}
      }
      const nx=k.vx/s,nz=k.vz/s,other=railMass(t,nx,nz)
      // Side-on to a tram the rails hold it: a wall, not a push.
      if(!Number.isFinite(other))return false
      const closing=(k.vx-(t.vx??0))*nx+(k.vz-(t.vz??0))*nz
      if(closing>0){
        const m=weight(c),j=1.25*closing/(m+other)
        t.push(nx*j*m,nz*j*m,px,pz)
        k.vx-=nx*j*other;k.vz-=nz*j*other
      }else{k.vx*=.5;k.vz*=.5}
      k.spin*=.5
      return true
    }
    return false
  }
  private threaten(p:Observer){
    const out=this.threats
    out.length=0
    const add=({x,z,yaw,y,speed=0}:Pick<Observer,'x'|'z'|'yaw'|'y'|'speed'>,braking?:boolean)=>{
      if(Math.abs(speed)>5)out.push({x,z,y,vx:Math.sin(yaw)*speed,vz:-Math.cos(yaw)*speed,braking})
    }
    if(p.drive&&!p.ghost&&!p.trip&&!p.belowStreet)add(p,p.braking)
    for(const g of this.guests)if(g.drive)add(g)
  }
  private avoid(c:Motorist,now:number){
    let from:Threat&{y?:number}|undefined,t=Infinity
    for(const p of this.threats){
      const left=danger(c,p)
      if(left!==undefined&&left<t&&!this.apart(c,p.y)){t=left;from=p}
    }
    const d=c.dodge
    if(!from){
      // A moment's scare that passed before the driver could react, or the end.
      if(d&&(!d.again||now>d.until))c.dodge=undefined
    }else if(!d)c.dodge={act:now+reaction(c.seed),again:0,until:Infinity}
    else if(now>=d.act&&now>=d.again){
      const next=choose(c,from,t,lateral(c.lane,c.seed,c.service,c.at),now,!c.service,way=>this.passable(c,way))
      next.act=d.act
      c.dodge=next
    }
    c.startled=!!c.dodge&&now>=c.dodge.act&&now<c.dodge.act+.9
  }
  // Metres of road ahead on which a minibus may leave its usual line. It must
  // be back there before a turn, a merge or a narrower road.
  private wide(c:Motorist,lines:number,reach:number){
    let l=c.lane,d=-c.at
    for(let hop=0;d<reach&&hop<24;hop++){
      if(l.merge||median(l)||linesOf(l.road)?.length!==lines||
        Math.abs(lateral(l,c.seed,c.service)-busOffset(l))>.01||
        Math.abs(lateral(l,c.seed,c.service,l.len)-busOffset(l,l.len))>.01)return Math.max(0,d)
      d+=l.len
      const next=l===c.lane?c.exit:exit(l,c.seed,c.service)
      if(l.u*next.u+l.v*next.v<.9)return Math.max(0,d)
      l=next
    }
    return Infinity
  }
  private barge(c:Motorist,now:number,p:Observer,berth:number){
    const w=c.weave??=calm()
    if(now>=w.next){
      const around=this.around,discs=anchors(c)
      around.length=0
      const off=(x:number,z:number,l:Lane)=>(z-l.a[1])*l.u-(x-l.a[0])*l.v
      for(const o of this.cars){
        const dx=o.x-c.x,dz=o.z-c.z
        if(o===c||Math.abs(dx)>70||Math.abs(dz)>70||dot(c,o)<.7)continue
        const along=dx*c.u+dz*c.v,body=anchors(o)
        if(along>-40)around.push({along,side:off(o.x,o.z,o.lane),speed:o.speed,long:body[body.length-1]+radius(o),wide:radius(o)})
      }
      const rival=({x,z,yaw,speed=0}:Pick<Observer,'x'|'z'|'yaw'|'speed'>)=>{
        const dx=x-c.x,dz=z-c.z,along=dx*c.u+dz*c.v,facing=Math.sin(yaw)*c.u-Math.cos(yaw)*c.v
        if(along>-75&&along<110&&Math.abs(dx*c.v-dz*c.u)<14&&facing>.7)
          around.push({along,side:off(x,z,c.lane),speed:speed*facing,long:2.2,wide:1,player:true})
      }
      if(p.drive&&!p.ghost&&!p.trip&&!p.belowStreet&&!this.apart(c,p.y))rival(p)
      for(const g of this.guests)if(g.drive&&!this.apart(c,g.y))rival(g)
      const lines=linesOf(c.lane.road),room=lines?this.wide(c,lines.length,Math.max(45,c.speed*2.6+15)):0
      // Straight through a reserved junction nobody changes lines for a better one.
      if(junctionDistance(c)<28)w.keep=Math.max(w.keep,now+.5)
      weave(w,{own:off(c.x,c.z,c.lane),speed:c.speed,long:discs[discs.length-1]+radius(c),wide:radius(c),limit:c.lane.limit},
        around,room>18?lines:undefined,berth<Infinity||room<Infinity,now)
    }
    if(now<w.honk)c.startled=true
    else if(!c.dodge)c.startled=false
    return w
  }
  // Could the car move over to this line, metres right of the road's axis?
  private passable(c:Motorist,way:number){
    const {a,u,v,len,road}=c.lane,own=(c.z-a[1])*u-(c.x-a[0])*v
    for(const o of this.cars){
      if(o===c)continue
      const along=(o.x-c.x)*u+(o.z-c.z)*v
      if(along< -9||along>60)continue
      const side=(o.z-a[1])*u-(o.x-a[0])*v
      // Only cars on the strip this one would sweep.
      const room=radius(c)+radius(o)+.25
      if(side<Math.min(own,way)-room||side>Math.max(own,way)+room)continue
      if(o.u*u+o.v*v< -.3){if(Math.abs(side-way)<room)return false}
      else if(along<5+overhang(o)&&Math.abs(side-own)>1)return false
      // Never swing over the centre line to pass a queue.
      else if(!road.oneway&&way<0&&along>0)return false
    }
    for(const ahead of [4.5,8,12]){
      const at=Math.min(len,c.at+ahead),x=a[0]+u*at-v*way,z=a[1]+v*at+u*way
      if(this.blocked(x,z,1.1)||this.world.wall(x,z,1.1)||this.world.wet(x,z))return false
    }
    return true
  }
  // Would car c, moved to x, z with heading u, v, overlap another car?
  private bumps(c:Motorist,x:number,z:number,u:number,v:number){
    const cars=this.cars,out=this.hit,pts=anchors(c),r=radius(c),hasGhosts=this.ghosts.length>0
    const span=r+pts[pts.length-1]+longest
    const n=this.grid.query(x-span,z-span,x+span,z+span,out)
    for(let k=0;k<n;k++){
      const o=cars[out[k]]
      // The car further behind keeps its own distance. When a leader's
      // tail swings across a follower's bonnet on a turn, blocking the
      // leader too would hold both forever. Nose to nose, both still stop.
      if(o===c||hasGhosts&&this.ghosts.includes(o))continue
      const behind=(o.x-c.x)*u+(o.z-c.z)*v
      if(behind<0&&behind<(c.x-o.x)*o.u+(c.z-o.z)*o.v)continue
      if(Math.abs(o.x-x)<span&&Math.abs(o.z-z)<span){
        for(let j=0;j<pts.length;j++){
          const a=pts[j]
          if(hits(o,x+u*a,z+v*a,r))return o
        }
      }
    }
    return undefined
  }
  frame(p:Observer,dt:number,wet=false){
    const lights=this.world.signals
    if(lights)lights.time=(lights.time+dt)%period
    this.clock+=dt
    if(this.clock>=1){
      this.clock%=1
      // Replenish from incoming streets beyond the close pedestrian views.
      // Retain outgoing vehicles well beyond that ring to avoid border flicker.
      this.cars=this.cars.filter(c=>c.dash||(p.x-c.x)**2+(p.z-c.z)**2<retainRange*retainRange)
      this.wave++
      this.seed(p,false)
    }
    this.index()
    const cars=this.cars,near=this.near,grid=this.grid
    if(this.paths.length<cars.length*stride){
      this.paths=new Float64Array(cars.length*2*stride)
      this.spans=new Float64Array(cars.length*8)
      this.corners=new Float64Array(cars.length*4)
      this.planned.length=0
    }
    while(this.planned.length<cars.length)this.planned.push({lane:undefined,exit:undefined,seed:0,service:undefined,before:false,u:0,v:0})
    const paths=this.paths,spans=this.spans,corners=this.corners,chase=this.chase
    chase.length=0
    for(let i=0;i<cars.length;i++){
      const c=cars[i]
      replan(c,paths,spans,corners,i,this.planned[i])
      if(c.dash)chase.push(c)
    }
    this.threaten(p)
    const now=this.wave+this.clock
    const ends=p.bulk?.discs??carEnds
    const pSin=p.drive?Math.sin(p.yaw):0,pCos=p.drive?Math.cos(p.yaw):0
    for(let i=0;i<cars.length;i++){
      const c=cars[i]
      if(c.knock){c.dodge=undefined;c.startled=false;this.slide(c,i,dt,p,wet);continue}
      const berth=(c.service?.trolley?this.trolleys:this.buses).advance(c,dt)
      if(berth===0){c.speed=0;c.braking=true;c.waiting=undefined;c.stalled=false;continue}
      if((this.threats.length||c.dodge)&&!c.dash)this.avoid(c,now)
      const dodge=c.dodge&&now>=c.dodge.act?c.dodge:undefined,way=dodge?.way
      const rude=bold(c.service)&&!chase.length?this.barge(c,now,p,berth):undefined,path=way??rude?.way
      if(chase.length||c.drift||path!==undefined){
        const usual=path===undefined?0:lateral(c.lane,c.seed,c.service,c.at)
        const drift=path===undefined?sidestep(c,chase,p,cars):path-usual,step=dt*(c.dash?5.5:way!==undefined?4.6:rude?Math.min(3.4,c.speed*.45):1.9)
        c.drift=(c.drift??0)+Math.max(-step,Math.min(step,drift-(c.drift??0)))
        if(!c.dash&&Math.abs(c.drift)<.01)c.drift=undefined
      }
      const end=corners[i*2],start=corners[i*2+1]
      const turn=steering(c,end,start)
      const remaining=end-c.at
      const bend=1-(c.lane.u*c.exit.u+c.lane.v*c.exit.v)
      const limit=(c.dash?Math.min(c.dash.pace,c.lane.limit*2.1):rude?rude.want??c.lane.limit:c.lane.limit*c.cruise*(!c.drift||way!==undefined?1:chase.length?.55:.8))*(wet?.79:1)
      let target=Math.min(limit,limit/(1+Math.abs(turn)*(c.dash?1.1:rude?1.3:1.8)))
      const service=c.service
      if((service?.trolley||service?.trolleybus)&&lostContact(this.world,c,service,dt))target=Math.min(target,recoverySpeed)
      if(bend>.21)target=Math.min(target,Math.sqrt((c.dash?44:15)+(c.dash?11:5)*Math.max(0,remaining-4)))
      const brake=(wet?3.8:5.2)*(c.dash||dodge?1.5:rude?1.25:1)
      const red=c.dash||!lights?Infinity:signalGap(lights,c,rude?brake*.6:brake)
      const slot=c.dash?Infinity:mergeGap(c,cars,this.wave+this.clock)
      const ring=c.dash?Infinity:sichGap(c,cars)
      const line=c.dash?Infinity:Math.min(red,slot,ring,junctionGap(c,cars))
      // Berth position is for the centre of the vehicle. Unlike the stop
      // line it needs no additional following gap ahead of the bonnet.
      if(berth<Infinity)target=Math.min(target,Math.sqrt(2*(rude?4.4:2.8)*berth))
      let gap=line,lead=0,waiting:Motorist|undefined,courtesy=false
      const over=overhang(c),cx=c.x,cz=c.z,cu=c.u,cv=c.v
      // Slow down for somebody head-on, but keep rolling: a car that has stopped
      // cannot steer. Once on its new line it minds the player as usual.
      if(dodge)target=Math.min(target,Math.max(5,limit*.6))
      const evading=way!==undefined&&Math.abs((cz-c.lane.a[1])*c.lane.u-(cx-c.lane.a[0])*c.lane.v-way)>.35
      if(!evading&&!p.ghost&&!p.trip&&!p.belowStreet){
        const dx=p.x-cx,dz=p.z-cz,along=dx*cu+dz*cv,r=p.drive?2.02:1.55
        if(along>=0&&Math.abs(dx*cv-dz*cu)<r){
          const available=along-(r+1.38+over)
          if(available<gap){gap=available;lead=0;waiting=undefined;courtesy=false}
        }
      }
      if(!evading&&!p.ghost&&p.drive)for(let j=0;j<ends.length;j++){
        const d=ends[j],dx=p.x+pSin*d-cx,dz=p.z-pCos*d-cz,along=dx*cu+dz*cv
        if(along>=0&&Math.abs(dx*cv-dz*cu)<2){
          const available=along-(3.38+over)
          if(available<gap){gap=available;lead=0;waiting=undefined;courtesy=false}
        }
      }
      if(!evading)for(let gi=0;gi<this.guests.length;gi++){
        const g=this.guests[gi]
        if(Math.abs(g.x-cx)>42||Math.abs(g.z-cz)>42)continue
        {
          const dx=g.x-cx,dz=g.z-cz,along=dx*cu+dz*cv,r=g.drive?2.02:1.55
          if(along>=0&&Math.abs(dx*cv-dz*cu)<r){
            const available=along-(r+1.38+over)
            if(available<gap){gap=available;lead=0;waiting=undefined;courtesy=false}
          }
        }
        if(g.drive){
          const gs=Math.sin(g.yaw),gc=Math.cos(g.yaw)
          for(let j=0;j<carEnds.length;j++){
            const d=carEnds[j],dx=g.x+gs*d-cx,dz=g.z-gc*d-cz,along=dx*cu+dz*cv
            if(along>=0&&Math.abs(dx*cv-dz*cu)<2){
              const available=along-(3.38+over)
              if(available<gap){gap=available;lead=0;waiting=undefined;courtesy=false}
            }
          }
        }
      }
      const player=gap<line?gap:undefined
      // Stop for whoever crosses this car's path in the next few steps, but not
      // for somebody at the kerb when that would take hard braking.
      if(!c.dash&&!c.lane.road.bridge)for(let k=0;k<this.crossers.length;k++){
        const w=this.crossers[k],dx=w.x-cx,dz=w.z-cz,along=dx*cu+dz*cv
        if(along<2.2+over||along>45)continue
        const side=dx*cv-dz*cu,drift=w.u*cv-w.v*cu,reach=Math.min(w.left,w.waiting?7:4.5)
        const end=side+drift*reach
        if(Math.min(side,end)>1.7||Math.max(side,end)<-1.7)continue
        const available=along-(3.1+over)
        if(w.waiting&&available<c.speed*c.speed/6.4+1.5)continue
        if(available<gap){gap=available;lead=0;waiting=undefined;courtesy=false}
      }
      // A helicopter in the lane. A car it came down beside may still leave.
      if(this.stands.length){
        let touchingStand=false
        for(let j=0;j<this.stands.length;j++){
          const s=this.stands[j]
          if(hits(c,s.x,s.z,s.r)){touchingStand=true;break}
        }
        if(!touchingStand)for(let j=0;j<this.stands.length;j++){
          const s=this.stands[j],dx=s.x-cx,dz=s.z-cz,along=dx*cu+dz*cv,r=s.r+1.1
          if(along>=0&&Math.abs(dx*cv-dz*cu)<r){
            const available=along-(r+1.38+over)
            if(available<gap){gap=available;lead=0;waiting=undefined;courtesy=false}
          }
        }
      }
      // A parked car pushed into the road is a still obstacle like any other.
      if(released.size)for(const l of released.values()){
        if(Math.abs(l.x-cx)>42||Math.abs(l.z-cz)>42)continue
        const ldx=Math.cos(l.yaw),ldz=-Math.sin(l.yaw)
        for(let j=0;j<parkedOffsets.length;j++){
          const d=parkedOffsets[j],dx=l.x+ldx*d-cx,dz=l.z+ldz*d-cz,along=dx*cu+dz*cv
          if(along>=0&&Math.abs(dx*cv-dz*cu)<1.95){
            const available=along-(3.33+over)
            if(available<gap){gap=available;lead=0;waiting=undefined;courtesy=false}
          }
        }
      }
      // A merge arm already queues in one lane. A reserved junction
      // approach has its own stop line and must not yield a second time.
      const approach=c.lane.road.oneway&&!c.lane.merge&&c.lane.next.length>1&&
        c.lane.len-c.at<28&&!narrowJunction(c.lane.b)
      const stop=c.lane.len-c.at-9-over
      let hard=Infinity
      const n=grid.query(cx-42,cz-42,cx+42,cz+42,near)
      for(let k=0;k<n;k++){
        const o=cars[near[k]]
        const dx=o.x-cx,dz=o.z-cz
        if(o===c||Math.abs(dx)>42||Math.abs(dz)>42)continue
        // On a multilane approach, a neighbouring driver can turn across
        // our path before their tail ever enters the following corridor.
        if(approach&&stop>=0&&stop<gap){
          const shared=o.lane===c.lane&&o.at>c.at&&dot(c.exit,o.exit)<=.75
          const leaving=o.at<7+overhang(o)&&c.lane.next.includes(o.lane)&&
            (dot(c.exit,o.lane)<=.75||dot(c.lane,c.exit)<=.75)
          // Short connectors can form a cycle of yields. Release the same
          // single driver as for other courtesy waits, keeping body checks.
          if((shared||leaving)&&!waitsOn(c,o)){
            gap=stop;lead=0;waiting=o;courtesy=true
          }
        }
        const cosine=dot(c,o)
        if(!c.dash)hard=Math.min(hard,closing(c,o,dx,dz,cosine))
        if(cosine>.72){
          const rear=-anchors(o)[0]
          const rx=o.x-o.u*rear-cx,rz=o.z-o.v*rear-cz,along=rx*cu+rz*cv,r=radius(c)+radius(o)+.11
          if(along>=0&&Math.abs(rx*cv-rz*cu)<r){
            const available=along-(r+1.38+over)
            if(available<gap){gap=available;lead=o.speed*cosine;waiting=o;courtesy=false}
          }else if(!c.dash&&!o.dash&&junctionDistance(c)>28){
            // Lanes that join: fall in behind the car whose bonnet is ahead
            // while there is still room to brake. Reserved junctions have
            // their own order, and yielding inside one blocks it.
            const ahead=dx*cu+dz*cv
            if(ahead>0&&ahead<26&&(ahead>.5||c.seed>o.seed)){
              const available=Math.max(0,along-(r+1.38+over))
              if(available<gap&&joining(paths,spans,i,near[k],r,c.speed*2+4)&&!waitsOn(c,o)){
                gap=available;lead=o.speed*cosine;waiting=o;courtesy=true
              }
            }
          }
          continue
        }
        // The two crossings along this bridge share the simulation's
        // collision plane. Near contact, slowing changes ETA priority, so
        // let the closer vehicle pass first and wait for the full coach tail.
        if(c.lane.road.id===97232881||o.lane.road.id===97232881||avenueCrossing(c.lane.road.id,o.lane.road.id)){
          const cross=cu*o.v-cv*o.u
          if(Math.abs(cross)<.35)continue
          const a=(dx*o.v-dz*o.u)/cross,b=(dx*cv-dz*cu)/cross
          if(a>0&&a<24&&b> -4-overhang(o)&&b<12){
            const room=a-5-over-overhang(o)
            if((a>b||a===b&&c.seed>o.seed)&&room<gap&&!waitsOn(c,o)){gap=Math.max(0,room);lead=0;waiting=o;courtesy=true}
            continue
          }
        }
        // Compare arrival where the two planned paths cross. Ties are
        // broken by the stable seed, so both drivers never claim priority.
        // Once inside the turn, clear it. After a long wait, the driver
        // released by the gate must also ignore ETA priority for cars still
        // held there, or the two rules can leave both sides stopped.
        if(junctionDistance(o)<28&&(junctionCommitted(c)||
          c.gated!==undefined&&this.wave+this.clock-c.gated>8&&line===Infinity&&junctionGap(o,cars)<Infinity))continue
        if(c.dash)continue
        const meet=crossing(paths,spans,i,near[k])
        if(!meet)continue
        const {a,b}=meet
        if(a<3||b< -3||a>35||b>35)continue
        const t=a/Math.max(3,c.speed),s=b/Math.max(3,o.speed)
        // Never stop inside the conflict: halting there blocks the very
        // car that was given priority, and neither can then move.
        if(a-4.8<c.speed*c.speed/(2*brake))continue
        if((o.dash?Math.abs(t-s)<2.6:t-s<1.8&&(t-s>.23||Math.abs(t-s)<=.23&&c.seed>o.seed))&&a-4.8<gap&&!waitsOn(c,o)){
          gap=a-4.8;lead=0;waiting=o;courtesy=true
        }
      }
      // Safe speed from available stopping distance and leader speed.
      // Enforce a separate hard clearance for sudden pedestrian movement.
      if(Number.isFinite(gap)){
        target=Math.min(target,Math.max(0,Math.sqrt(lead**2+2*brake*Math.max(0,gap-1.55)+(brake*.68)**2)-brake*.68))
      }
      // No impatience at a red light or in a queue behind somebody else.
      c.stalled=gap===player&&target<.15&&line===Infinity
      c.waiting=target<.15?waiting:undefined;c.courtesy=courtesy;c.bumped=false
      c.braking=c.speed>target+.35||target<.15||hard<c.speed
      // The braking a stop at the line now takes. A merge slot can close in
      // front of a car: it brakes firmly, and rolls on when even that is late.
      const need=line<Infinity&&c.speed>1?c.speed*c.speed/(2*(line+.1)):0
      const hardest=slot===line?firm:brake
      if(hard<c.speed)c.speed=Math.max(hard,c.speed-dt*brake*1.75)
      else if(slot===line&&need>brake&&need<=firm)c.speed-=dt*need
      else c.speed+=Math.max(-dt*brake,Math.min(dt*(c.dash?6.5:evading?4.2:rude?3.6:2.34),target-c.speed))
      c.gated=junctionDistance(c)<28&&!junctionCommitted(c)?c.gated??this.wave+this.clock:undefined
      // Freezing at a line that appeared too late looked like a stutter. Red
      // lights and the Sich ring, too narrow for a bus and a car, still hold.
      const held=c.speed>1.5&&need>hardest?Math.min(red,ring):line
      const d=Math.min(c.speed*dt,held,berth)
      if(d<.0001)continue
      let delta=Math.sign(turn)*Math.min(Math.abs(turn)*d*.42,d*.31)
      let angle=Math.atan2(cv,cu)+delta
      let u=Math.cos(angle),v=Math.sin(angle),x=cx+u*d,z=cz+v*d
      let body=this.probe
      body.x=x;body.z=z;body.u=u;body.v=v;body.service=c.service;body.bike=c.bike;body.lane=c.lane
      let obstruction=this.bumps(c,x,z,u,v)
      for(let k=0;k<4&&obstruction&&locked(c,obstruction);k++){
        this.ghosts.push(obstruction);obstruction=this.bumps(c,x,z,u,v)
      }
      this.ghosts.length=0
      // A house corner mapped into a narrow carriageway never moves, so
      // stopping at it would hold the car and its queue for good. Edge the
      // bonnet past it first; the lane steering brings the car back. If no
      // edge is clear, a car keeps to its lane through the wall: on a
      // two-way street an edge toward the crown can meet an oncoming car
      // doing the same. Buses keep the hard stop for platform kerbs.
      let solid=this.walled(c,x,z),fits=!obstruction&&this.room(body,solid)
      if(!obstruction&&!fits){
        solid=true
        const edged=this.probeEdged,pts=anchors(c),r=radius(c),l=c.lane
        for(let ei=0;ei<edging.length;ei++){
          const s=edging[ei],a=angle+s,eu=Math.cos(a),ev=Math.sin(a),ex=cx+eu*d,ez=cz+ev*d
          edged.x=ex;edged.z=ez;edged.u=eu;edged.v=ev;edged.service=c.service;edged.bike=c.bike;edged.lane=l
          // On two-way roads an avoidance turn must leave the oncoming
          // lane clear, including the front and rear discs of the car.
          if(!l.road.oneway){
            const side=(ez-l.a[1])*l.u-(ex-l.a[0])*l.v,slope=ev*l.u-eu*l.v
            let crosses=false
            for(let j=0;j<pts.length;j++){
              if(side+pts[j]*slope<r){crosses=true;break}
            }
            if(crosses)continue
          }
          if(!this.room(edged)||this.bumps(c,ex,ez,eu,ev)||!this.clear(edged,p))continue
          delta+=s;angle=a;u=eu;v=ev;x=ex;z=ez;body=edged;solid=false
          break
        }
        if(solid&&!c.service)solid=false
        fits=this.room(body,solid)
      }
      if(obstruction||!(fits&&!this.touches(body,p))&&!this.leaves(c,body,p)){
        c.speed=0;c.braking=true
        c.waiting=obstruction||undefined;c.courtesy=false;c.bumped=!!obstruction
        continue
      }
      // Only accepted motion advances wheel travel. Accumulate signed
      // heading changes here so offscreen cars keep the same wheel phase.
      if(!c.service){
        c.curvature=delta/d
        c.sweep=(c.sweep??0)+delta
      }
      c.x=x;c.z=z;c.u=u;c.v=v;c.metres+=d
      grid.move(i,x,z)
      c.at=(x-c.lane.a[0])*c.lane.u+(z-c.lane.a[1])*c.lane.v
      // At a right turn the shifted paths meet before the OSM node.
      // Switch on the heading bisector as well to avoid circling the node.
      const onExit=u*c.exit.u+v*c.exit.v>u*c.lane.u+v*c.lane.v
      if(c.at>=end-.05||onExit&&c.at>end-3.6){
        c.lane=c.exit
        if(c.service&&!c.service.line.roads.has(c.lane.road.id))c.service.outOfService=true
        c.exit=exit(c.lane,c.seed,c.service,c.dash)
        c.at=(x-c.lane.a[0])*c.lane.u+(z-c.lane.a[1])*c.lane.v
      }
    }
  }
}
