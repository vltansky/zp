import type {Motion} from './sampleMotion.ts'
import {longestLag,readGo,type Go} from './cityWire.ts'
import {pitchPerAcceleration} from './handling.ts'

const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))
type Place={x:number,y:number,z:number,yaw:number}
// Physics spends the whole frame, so its displacement is the exact velocity.
// Rounding ends at exactly zero, or a parked car would keep sending poses.
// A wall stops the car before the engine model notices, and a push out of an
// obstacle is a step, not a speed: report whichever of the two is slower.
const slower=(a:number,b:number)=>a*b<=0?0:Math.abs(a)<Math.abs(b)?a:b
export function measureGo(from:Place,to:Place&{speed:number,side:number},dt:number):Go|undefined{
  if(!(dt>0))return
  const spin=wrap(to.yaw-from.yaw),mid=from.yaw+spin/2,x=to.x-from.x,z=to.z-from.z
  const s=Math.sin(mid),c=Math.cos(mid)
  // `+0` turns the -0 of a rounded reverse creep into JSON's plain zero.
  return readGo([slower((x*s-z*c)/dt,to.speed),slower((x*c+z*s)/dt,to.side),spin/dt,(to.y-from.y)/dt]
    .map(v=>Math.round(v*100)/100+0))
}

// What the last frame did, for the next report.
export function goMeter(){
  let from:Place|undefined,go:Go|undefined
  return {
    frame(p:Place&{speed:number,side:number},dt:number,driving:boolean){
      // A pause holds the car still, so it reports a stop.
      go=driving&&from?measureGo(from,p,dt):undefined
      if(!driving)from=undefined
      else if(from){from.x=p.x;from.y=p.y;from.z=p.z;from.yaw=p.yaw}
      else from={x:p.x,y:p.y,z:p.z,yaw:p.yaw}
      return go
    }
  }
}

// Half the round trip, from the fastest of the recent pongs: a slow one
// measured a queue, not the road.
export function linkLag(){
  const recent:number[]=[]
  return {
    pong(ms:number){recent.push(ms);if(recent.length>8)recent.shift()},
    reset(){recent.length=0},
    get ms(){return recent.length?Math.min(longestLag,Math.round(Math.min(...recent)/2)):0}
  }
}

type Report=Place&{go?:Go,lag?:number}
export type Shown=Place
// The relay hands poses out every 25 ms, so one waits half of that on average.
const relayWait=12
// How long a blow may wait for its driver's answer on top of the link, s.
const answer=.25
// Fastest correction on top of the car's own speed, m/s.
const hurry=30
export function peerDrive(blocked:(x:number,z:number)=>boolean=()=>false){
  let pose:Report|undefined,sampled=0,link=0
  // Rates of change between the two last reports, m/s² and rad/s².
  let push=0,twist=0,drift=0
  // What is still to be corrected after the last report. It fades instead of
  // being chased, so a steady car is shown without any lag at all.
  let ox=0,oy=0,oz=0,oyaw=0
  const at=(now:number):Shown=>{
    const p=pose!,go=p.go!
    const age=Math.max(-.1,(now-sampled)/1000)
    // Two missing reports are coasted through; then the car eases to a stop
    // within a second. Most stalls are shorter, and a car that stopped sooner
    // had to make up everything its driver covered meanwhile (qa/peerJumps.spec.ts).
    const tail=Math.min(1,Math.max(0,age-.15))
    const lead=Math.max(0,link+Math.min(age,.15)+tail*(1-tail/2))
    return ahead(p,go,lead,push,twist,drift)
  }
  // Prediction may not drive a car into a wall its driver has turned from.
  // Its share changes smoothly, or a car brushing a kerb would twitch.
  let part=1
  function free(place:Shown){
    const p=pose!
    for(let share=1;share>.2;share-=.25)
      if(!blocked(p.x+(place.x-p.x)*share,p.z+(place.z-p.z)*share))return share
    return blocked(p.x,p.z)?1:0
  }
  function clear(now:number){
    const place=at(now),p=pose!
    if(part<1){place.x=p.x+(place.x-p.x)*part;place.z=p.z+(place.z-p.z)*part}
    return place
  }
  let dive=0,lean=0
  // A blow this page saw before the driver's own report of it can arrive.
  // `vx0`, `vz0` is how the car was driven then.
  let knock:{vx:number;vz:number;spin:number;left:number;vx0:number;vz0:number}|undefined
  const driven=(yaw:number)=>{
    const [speed,side]=pose!.go!,s=Math.sin(yaw),c=Math.cos(yaw)
    return {vx:speed*s+side*c,vz:side*s-speed*c}
  }
  return {
    // Velocity over the ground. Coasting through a silence counts as slowing.
    velocity(yaw:number,now:number){
      const live=1-Math.min(1,Math.max(0,(now-sampled)/1000-.15)),v=driven(yaw)
      return {vx:v.vx*live+(knock?.vx??0),vz:v.vz*live+(knock?.vz??0),spin:pose!.go![2]*live+(knock?.spin??0)}
    },
    bump(vx:number,vz:number,spin:number,yaw:number){
      const v=driven(yaw)
      knock={vx:vx+(knock?.vx??0),vz:vz+(knock?.vz??0),spin:spin+(knock?.spin??0),left:link+answer,vx0:knock?.vx0??v.vx,vz0:knock?.vz0??v.vz}
    },
    // The blow stopped the car here, not where its driver was heading.
    shift(dx:number,dz:number){ox+=dx;oz+=dz},
    // How far the picture is from where the last report puts the car.
    get owed(){return [ox,oz] as const},
    get knocked(){return !!knock},
    get dive(){return dive},
    get lean(){return lean},
    // `m` already carries this report's arrival phase from `track`.
    receive(p:Report,m:Motion,now:number,ownLag:number,shown:Shown){
      const old=pose?.go
      // Where the previous report would show the car at this very moment.
      // Comparing with the last drawn frame instead would freeze it for one.
      const before=old?clear(now):undefined
      if(before)shown={x:before.x+ox,y:before.y+oy,z:before.z+oz,yaw:before.yaw+oyaw}
      if(old&&p.go&&m.gap>0&&m.gap<=.2){
        push=Math.max(-14,Math.min(9,(p.go[0]-old[0])/m.gap))
        drift=Math.max(-30,Math.min(30,(p.go[1]-old[1])/m.gap))
        twist=Math.max(-6,Math.min(6,(p.go[2]-old[2])/m.gap))
      }else push=twist=drift=0
      pose=p;sampled=m.sampleAt??m.at
      if(knock){
        const v=driven(p.yaw)
        if((v.vx-knock.vx0)*knock.vx+(v.vz-knock.vz0)*knock.vz>.4*(knock.vx**2+knock.vz**2))knock=undefined
      }
      link=Math.min(longestLag,ownLag+(p.lag??0)+(ownLag||p.lag?relayWait:0))/1000
      const next=clear(now)
      ox=shown.x-next.x;oy=shown.y-next.y;oz=shown.z-next.z;oyaw=wrap(shown.yaw-next.yaw)
    },
    frame(dt:number,now:number):Shown{
      part+=(free(at(now))-part)*(1-Math.exp(-dt/.05))
      if(part>.999)part=1
      const next=clear(now)
      if(knock){ox+=knock.vx*dt;oz+=knock.vz*dt;oyaw+=knock.spin*dt}
      const far=Math.hypot(ox,oz)
      // After a stall metres may be owed. Pay them back over several frames,
      // never faster than a car in a hurry: a quicker one reads as a leap.
      const keep=knock?1:Math.max(Math.exp(-dt/.1),1-Math.min(hurry,4+2*far)*dt/Math.max(far,.001))
      ox*=keep;oz*=keep
      oy*=keep;if(!knock)oyaw*=Math.exp(-dt/.08)
      if(knock&&(knock.left-=dt)<=0)knock=undefined
      // The body leans and dives as on the driver's screen, see handling.ts.
      const [speed,,spin]=pose!.go!,follow=1-Math.exp(-dt*9)
      dive+=(Math.max(-.038,Math.min(.024,push*pitchPerAcceleration))-dive)*follow
      lean+=(Math.max(-.048,Math.min(.048,spin*speed*.003))-lean)*follow
      return {x:next.x+ox,y:next.y+oy,z:next.z+oz,yaw:next.yaw+oyaw}
    }
  }
}

function ahead(p:Report,go:Go,lead:number,push:number,twist:number,drift:number):Shown{
  const [speed,side,spin,climb]=go
  // Neither the pedal nor the wheel is held for ever: trust their change
  // for a fifth of a second. Brakes stop a car, they never reverse it.
  let held=Math.min(lead,.2)
  if(push&&push*speed<=0)held=Math.min(held,Math.abs(speed/push))
  const gone=speed*lead+push*(held*held/2+held*(lead-held))
  // A slide builds up and dies away within tenths of a second.
  const slip=Math.min(lead,.15),slide=side*(1-Math.exp(-lead*3))/3+drift*(slip*slip/2+slip*(lead-slip))
  const curve=Math.min(lead,.12),turned=spin*lead+twist*(curve*curve/2+curve*(lead-curve))
  // Along an arc the displacement points at its middle heading.
  const mid=p.yaw+turned/2,s=Math.sin(mid),c=Math.cos(mid)
  return {x:p.x+gone*s+slide*c,y:p.y+climb*Math.min(lead,.15),z:p.z-gone*c+slide*s,yaw:p.yaw+turned}
}
