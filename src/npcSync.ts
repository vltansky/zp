import {motorcycleSeed} from './motorcycle.ts'
import {Frustum,Matrix4,Sphere,type PerspectiveCamera} from 'three'
import {device} from './deviceProfile.ts'
import {periodVehicle} from './periodFleet.ts'
import {busLine,type Service} from './busNetwork.ts'
import type {Npc} from './cityWire.ts'
import {standing,type FootTraffic,type Person} from './footTraffic.ts'
import {allGiverPosts} from './games/givers.ts'
import type {FootEdge} from './footPaths.ts'
import type {World} from './geography.ts'
import {lift} from './handheld.ts'
import {predict,track,type Motion} from './sampleMotion.ts'
import {period} from './signalPlan.ts'
import {riseDuration,strides} from './stride.ts'
import type {Guest,Motorist,Traffic} from './traffic.ts'
import type {Lane} from './trafficLanes.ts'

// One host simulates traffic for nearby players; the others mirror its
// snapshots. Column order is part of the wire revision in cityWire.ts.
//   car:    seed x z yaw speed shape paint kind line door flags curvature sweep
//   person: seed x y z heading speed stride phase blend rest scale jersey flags waiting lead stopPose
// kind: 0 car, 1 coach, 2 shuttle, 3 Sprinter, 4 Ruta, 5 trolleybus. Car flags: 1 braking, 2 out of service, 4 alternate livery, 8 startled.
// Person flags: 1 seated, 2 starting, 4 waiting, 8 sitting down, 16 on the phone, 32 taking a picture, 64 under an umbrella.
const round=(v:number,k=100)=>Math.round(v*k)/k
const clamp=(v:number,a:number,b:number)=>Math.min(b,Math.max(a,v))
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))
const shuttles=[undefined,'Sprinter','Ruta'] as const

function carRow(c:Motorist):number[]{
  const s=c.service
  const kind=!s?0:s.trolleybus?5:s.coach?1:2+shuttles.indexOf(s.shuttle)
  const alternate=s?.vehicle&&s.vehicle!==periodVehicle(s.line.ref)
  // Late departures exceed the relay uint32 limit. Preserve the low bits
  // used for seeded models without changing the simulation clock.
  return [c.seed>>>0,round(c.x),round(c.z),round(Math.atan2(c.v,c.u),1000),round(c.speed),round(c.shape,1000),round(c.paint,1000),
    kind,s?.line.id??0,round(s?.door??0),(c.braking?1:0)|(s?.outOfService?2:0)|(alternate?4:0)|(c.startled?8:0),round(c.curvature??0,1e4),round(c.sweep??0,1000)]
}

function personRow(w:Person):number[]{
  // Only the host boards passengers. Mirrors need stop % 3 for the waiting
  // pose in crowd.ts. Full OSM node IDs can exceed the relay's numeric limit.
  const stopPose=w.stop===undefined?-1:w.stop%3
  return [w.seed,round(w.x),round(w.y),round(w.z),round(wrap(w.heading),1000),round(w.speed),Math.max(0,strides.indexOf(w.stride)),
    round(w.phase,1000),round(w.blend),round(w.rest,1000),round(w.scale,1000),w.jersey??-1,
    (w.seated?1:0)|(w.starting?2:0)|(w.waiting!==undefined?4:0)|(w.settling?8:0)|(w.doing==='phone'?16:w.doing==='photo'?32:0)|((w.cover??0)>.5?64:0),round(w.waiting??0),round(w.lead??0,1000),stopPose]
}

// The wire holds 64 cars and 32 people, and the middle of Sobornyi has more.
// Send the ones nearest to anybody: the host itself or a player who mirrors it.
function nearest<A extends {x:number,z:number}>(all:A[],most:number,eyes:readonly {x:number,z:number}[]){
  if(all.length<=most||!eyes.length)return all.slice(0,most)
  const range=(w:A)=>Math.min(...eyes.map(p=>(w.x-p.x)**2+(w.z-p.z)**2))
  return all.map(w=>[range(w),w] as const).sort((a,b)=>a[0]-b[0]).slice(0,most).map(([,w])=>w)
}

// Riders inside a bus belong to that vehicle's local seating and are not sent.
export function snapshot(traffic:Pick<Traffic,'cars'>,foot:Pick<FootTraffic,'people'>,time:number,seq:number,eyes:readonly {x:number,z:number}[]=[]):Npc{
  return {type:'npc',seq,time:round(time,1000),cars:nearest(traffic.cars,64,eyes).map(carRow),
    people:nearest(foot.people.filter(w=>w.ride?.phase!=='aboard'&&w.ride?.phase!=='climb'),32,eyes).map(personRow)}
}

type Sample={x:number,y:number,z:number,yaw:number}
type Track<T>={item:T,sample:Sample,taken?:boolean}
// Mirrors have no lane or path. Only the simulation reads those, and it
// does not run while following. Renderers read edge.crossing alone.
const nowhere={} as FootEdge
const noLane=undefined as unknown as Lane

function service(kind:number,line:number,door:number,flags:number,old?:Service):Service|undefined{
  if(kind<1)return
  // No stop is ever recorded, so a mirrored bus is never boardable.
  const s=old??{coach:false,line:busLine(line),door:0,remaining:0,outOfService:false}
  s.trolleybus=Math.round(kind)===5
  s.coach=kind<2
  s.shuttle=kind<2||s.trolleybus?undefined:shuttles[clamp(Math.round(kind)-2,0,2)]
  if(s.line.id!==line)s.line=busLine(line)
  s.trolley=!!s.line.to
  const vehicle=s.trolley?undefined:periodVehicle(s.line.ref,!!(flags&4))
  s.vehicle=vehicle?.body===(s.coach?'Bogdan':s.shuttle)?vehicle:undefined
  s.door=clamp(door,0,1)
  s.outOfService=!!(flags&2)
  return s
}

// Keys stay stable while the same vehicle or walker is in view. Duplicate
// seeds within one snapshot are told apart by their order.
function keyed(rows:number[][]){
  const seen=new Map<number,number>()
  return rows.map(r=>{
    const n=seen.get(r[0])??0
    seen.set(r[0],n+1)
    return [r[0]+':'+n,r] as const
  })
}

// A mirrored car drives on at its last speed and bend while its host is late,
// then eases to rest. One that was already braking stops sooner, or it would
// run the line it was braking for. Seconds after the last snapshot.
const coast=[.45,1.15],brake=[.2,.4]
// Further than this from its place the car is not catching up, it is elsewhere.
const lost=16
function glide(c:Motorist,sample:Sample,age:number,dt:number){
  const [hold,rest]=c.braking?brake:coast,t=Math.min(age,rest),late=Math.max(0,t-hold)
  const pace=c.speed*(1-late/(rest-hold)),distance=Math.min(12,c.speed*(t-late*late/(2*(rest-hold))))
  const bend=clamp((c.curvature??0)*distance,-1.2,1.2),yaw=sample.yaw+bend
  // The chord of the arc driven since the snapshot.
  const chord=distance*(Math.abs(bend)>1e-3?Math.sin(bend/2)/(bend/2):1),toward=sample.yaw+bend/2
  const ex=sample.x+Math.cos(toward)*chord-c.x,ez=sample.z+Math.sin(toward)*chord-c.z
  const shown=Math.atan2(c.v,c.u),k=1-Math.exp(-dt*12)
  const u=Math.cos(yaw),v=Math.sin(yaw)
  let along=ex*u+ez*v,across=ez*u-ex*v,turn=wrap(yaw-shown)
  if(Math.hypot(ex,ez)<=lost){
    // Pay an error back as a slightly faster or slower drive. A moving car
    // never reverses to where a late host still has it, it waits to be caught.
    along=clamp(along*k,c.speed>1?pace*.4*dt:-2*dt,(c.speed*1.4+4)*dt)
    const side=(3+c.speed*.4)*dt
    across=clamp(across*k,-side,side)
    turn*=k
  }
  c.x+=u*along-v*across;c.z+=v*along+u*across
  c.u=Math.cos(shown+turn);c.v=Math.sin(shown+turn)
  c.metres+=pace*dt
}

type Observer=Parameters<Traffic['frame']>[0]
type CarTrack=Track<Motorist>&{pending?:boolean}

// The old and new simulations can have entirely different cars. Keep the
// close collision envelope even behind the camera, and the visible approach
// out to the radius where a new host can take over.
function handoff(world:World,player:Observer,camera:PerspectiveCamera){
  const view=new Frustum(),matrix=new Matrix4(),bounds=new Sphere()
  function visible(c:Motorist){
    const d=(c.x-player.x)**2+(c.z-player.z)**2
    if(d<12**2)return true
    if(d>150**2)return false
    bounds.radius=c.service?7:3
    const y=c.lane&&!c.lane.road.bridge?world.height(c.x,c.z):world.ground(c.x,c.z,undefined,true)
    bounds.center.set(c.x,y+1,c.z)
    return view.intersectsSphere(bounds)
  }
  return {player,visible,update:()=>view.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))}
}

export function npcSync(world:World,traffic:Traffic,foot:FootTraffic){
  const cars=new Map<string,CarTrack>()
  let transition:ReturnType<typeof handoff>|undefined
  let outgoing:Motorist[]=[]
  let joining=false
  const people=new Map<string,Track<Person>&{motion:Motion}>()
  const latest=new Map<string,{packet:Npc,at:number}>()
  // People with tasks never move, so every player keeps their own. The host may
  // be streets away from them, and its packet holds only 32 people.
  let hosts:Person[]|undefined
  let released:Motorist[]|undefined
  let solo=false,host:string|undefined,seq=0,time=0,received=0
  let shownAt:number|undefined
  function apply(packet:Npc,now:number){
    if(packet.seq<=seq)return
    seq=packet.seq;time=packet.time;received=now
    const carKeys=new Set<string>()
    for(const [key,r] of keyed(packet.cars)){
      carKeys.add(key)
      const [seed,x,z,yaw,speed,shape,paint,kind,line,door,flags,curvature,sweep]=r
      const sample={x,y:0,z,yaw}
      let t=cars.get(key)
      if(!t){
        const item:Motorist={lane:noLane,exit:noLane,at:0,seed,x,z,u:Math.cos(yaw),v:Math.sin(yaw),speed:0,cruise:1,
          paint:0,shape:0,metres:0,braking:false}
        // A crowded host can rotate a car out of the 64 wire slots and
        // send it again during the handoff. Recheck its arrival too.
        t={item,sample,pending:!!transition}
        cars.set(key,t)
      }
      // Older hosts can repeat a frozen position with the last driving speed.
      // Require two distinct wire positions before advancing the car or its wheels.
      const moved=x!==t.sample.x||z!==t.sample.z
      t.sample=sample
      const c=t.item
      c.speed=moved?Math.max(0,speed):0
      c.shape=clamp(shape,0,.999);c.paint=clamp(paint,0,.999)
      c.braking=!!(flags&1);c.startled=!!(flags&8);c.curvature=curvature;c.sweep=sweep
      c.service=service(kind,line,door,flags,c.service)
      c.bike=kind===0&&motorcycleSeed(seed)
    }
    for(const key of cars.keys())if(!carKeys.has(key))cars.delete(key)
    const personKeys=new Set<string>()
    for(const [key,r] of keyed(packet.people)){
      personKeys.add(key)
      const [seed,x,y,z,heading,speed,stride,phase,blend,rest,scale,jersey,flags,waiting,lead,stop]=r
      const sample={x,y,z,yaw:heading}
      let t=people.get(key)
      if(!t){
        const item:Person={edge:nowhere,sign:1,at:0,seed,x,y,z,heading,speed:0,stride:strides[0],rest:0,phase,metres:0,
          pause:0,scale:1,blend:0,cruise:0}
        t={item,motion:{at:now,gap:0,vx:0,vy:0,vz:0,spin:0},sample}
        people.set(key,t)
      }else track(t.motion,t.sample,sample,now)
      t.sample=sample
      const w=t.item
      w.speed=Math.max(0,speed);w.stride=strides[clamp(Math.round(stride),0,strides.length-1)]
      w.blend=clamp(blend,0,1);w.rest=clamp(rest,0,.999);w.scale=clamp(scale,.5,1.5)
      w.jersey=jersey>=0?Math.round(jersey):undefined
      if(flags&8&&!w.seated)w.settling=riseDuration
      w.seated=!!(flags&1);w.starting=!!(flags&2)
      w.doing=flags&16?'phone':flags&32?'photo':undefined
      w.cover=flags&64?1:0
      w.waiting=flags&4?Math.max(0,waiting):undefined
      w.lead=lead;w.stop=stop>=0?stop:undefined
    }
    for(const key of people.keys())if(!personKeys.has(key))people.delete(key)
  }
  function join({visible,player}:ReturnType<typeof handoff>){
    outgoing=traffic.cars.filter(visible)
    for(const t of cars.values()){
      const c=t.item
      // Seeds can repeat and wrap on the wire. Only interpolate a close
      // match travelling the same way, never across a junction.
      const i=outgoing.findIndex(o=>(o.seed>>>0)===c.seed&&!!o.service===!!c.service&&
        o.u*c.u+o.v*c.v>.9&&Math.hypot(o.x-c.x,o.z-c.z)<4)
      if(i<0)continue
      t.pending=false
      const [o]=outgoing.splice(i,1)
      c.x=o.x;c.z=o.z;c.u=o.u;c.v=o.v;c.metres=o.metres
    }
    // A previous host sent only poses. Recover routes for those cars too.
    if(outgoing.some(c=>!c.lane))outgoing=traffic.resume(player,outgoing)?traffic.cars:[]
    // No local passengers are simulated while following. Do not offer
    // boarding or wait for an interrupted boarding animation to finish.
    for(const c of outgoing)if(c.service)c.service={...c.service,outOfService:true,atStop:undefined,entering:undefined,door:0}
    joining=false
  }
  function fleet(dt:number){
    if(transition){
      transition.update()
      if(joining)join(transition)
      if(outgoing.length){
        // Continue driving the old cars through turns and signals. The
        // normal replenishment ring lies entirely outside the protected view.
        traffic.cars=outgoing
        // The retained drivers still brake for vehicles already under
        // remote control, just as they do for other players.
        const guests=traffic.guests,obstacles=guests.slice()
        for(const {item:c,pending,taken} of cars.values())if(!pending&&!taken&&transition.visible(c))
          obstacles.push({x:c.x,y:0,z:c.z,yaw:Math.atan2(c.u,-c.v),drive:true})
        traffic.guests=obstacles
        const steps=Math.ceil(dt/.04)
        try{
          for(let i=0;i<steps;i++)traffic.frame(transition.player,dt/steps)
        }finally{traffic.guests=guests}
        outgoing=traffic.cars.filter(transition.visible)
      }
    }
    // Rendering and the collision grid always consume the same fleet.
    const shown=outgoing.slice()
    let pending=false
    for(const t of cars.values()){
      if(t.taken)continue
      if(t.pending&&(transition?.visible(t.item)||outgoing.some(o=>(o.seed>>>0)===t.item.seed))){pending=true;continue}
      t.pending=false
      shown.push(t.item)
    }
    if(!pending&&!outgoing.length)transition=undefined
    const limit=Math.max(64,device.cars)
    if(shown.length>limit&&transition){
      const p=transition.player
      shown.sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z))
      shown.length=limit
    }
    traffic.cars=shown
  }
  function clear(){
    transition=undefined;outgoing=[];joining=false
    cars.clear();people.clear()
    seq=0;shownAt=undefined
  }
  return {
    get host(){return host},
    get following(){return host!==undefined},
    snapshot:(seq:number,self:{x:number,z:number})=>snapshot(traffic,foot,world.signals?.time??0,seq,[self,...foot.guests]),
    receive(name:string,packet:Npc,now:number){
      latest.set(name,{packet,at:now})
      if(name===host)apply(packet,now)
    },
    forget(name:string){
      latest.delete(name)
      if(name===host)this.follow(undefined)
    },
    // Consume once, before the local simulation starts or a jump discards it.
    takeReleased(){const last=released;released=undefined;return last},
    follow(name:string|undefined,player?:Observer,camera?:PerspectiveCamera){
      if(solo)name=undefined
      if(name===host)return
      released=name===undefined&&!solo?traffic.cars:undefined
      host=name
      clear()
      if(name===undefined){traffic.cars=[];foot.people=[];return}
      if(player&&camera&&traffic.cars.length){
        transition=handoff(world,player,camera)
        joining=true
      }
      const last=latest.get(name)
      if(last)apply(last.packet,last.at)
    },
    // A chase brings its own cars, which nobody else's traffic holds. Leave the
    // shared traffic for as long as it runs.
    alone(on:boolean){
      solo=on
      if(on)this.follow(undefined)
    },
    // The player here drives this one now. Its host knows nothing of that and
    // keeps moving its own, so only this mirror leaves it out.
    drop(c:Motorist){
      outgoing=outgoing.filter(o=>o!==c)
      for(const t of cars.values())if(t.item===c)t.taken=true
    },
    // Somebody who gets on a tram here. Only this player's copy is hidden.
    hide(w:Person,hidden:boolean){
      for(const t of people.values())if(t.item===w)t.taken=hidden
    },
    guests(list:readonly Guest[]){
      traffic.guests=list
      foot.guests=list
    },
    frame(dt:number,now:number){
      const k=1-Math.exp(-dt*12)
      // `dt` stops at the physics cap while the host's street runs on, so a
      // slow picture has to cover the time that really passed.
      const step=shownAt===undefined?dt:clamp((now-shownAt)/1000,dt,1)
      shownAt=now
      const age=Math.max(0,(now-received)/1000)
      for(const {item:c,sample} of cars.values())glide(c,sample,age,step)
      for(const {item:w,motion,sample} of people.values()){
        const p=predict(motion,sample,now)
        const far=Math.hypot(p.x-w.x,p.z-w.z)>3
        w.x=far?p.x:w.x+(p.x-w.x)*k
        w.y=far?p.y:w.y+(p.y-w.y)*k
        w.z=far?p.z:w.z+(p.z-w.z)*k
        w.heading+=far?wrap(p.yaw-w.heading):wrap(p.yaw-w.heading)*k
        w.phase+=w.speed*dt/w.scale
        w.metres+=w.speed*dt
        if(w.settling)w.settling=Math.max(0,w.settling-dt)
        if(w.doing||w.raise)lift(w,dt)
        if(w.waiting)w.waiting=Math.max(0,w.waiting-dt)
        // A local bump plays out here; the host never hears about it.
        if(w.reaction&&(w.reaction.age+=dt)>=w.reaction.duration)w.reaction=undefined
      }
      fleet(dt)
      hosts??=allGiverPosts().map(post=>standing(world,post))
      const seen=new Set<number>()
      foot.people=[]
      for(const t of people.values()){seen.add(t.item.seed);if(!t.taken)foot.people.push(t.item)}
      for(const w of hosts)if(!seen.has(w.seed))foot.people.push(w)
      foot.seconds+=dt
      if(world.signals)world.signals.time=((time+(now-received)/1000)%period+period)%period
    }
  }
}
