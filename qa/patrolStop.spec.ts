import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PatrolStop,type Offence} from '../src/patrolStop.ts'
import {patrolModel,responseModel} from '../src/response.ts'
import {Traffic,hits,type Motorist} from '../src/traffic.ts'
import {period,phase} from '../src/signalPlan.ts'
import {packedWorld} from './packedWorld.ts'

const world=packedWorld.world,dt=1/30,seed=63290576
type Driver={x:number;z:number;yaw:number;speed:number;drive:boolean;contacts:number;poseVersion:number;ghost?:boolean}
const discs=[-1.17,0,1.17]

// Turn one ordinary car on a long straight into a patrol, and put the player
// `gap` metres ahead of it along its lane.
function scene(x:number,z:number,facing=1,gap=25,pick=0){
  const traffic=new Traffic(world),watcher={x,z,yaw:0,drive:false,belowStreet:true}
  traffic.reset(watcher)
  for(let i=0;i<60;i++)traffic.frame(watcher,.05)
  const fits=traffic.cars.filter(c=>!c.service&&!c.bike&&c.speed>4&&c.lane.len-c.at>90&&c.at>10&&(facing>0||traffic.canTurnBack(c)))
  const c=fits[pick]
  if(!c)return
  c.seed=seed
  const side=facing>0?0:-2*((c.z-c.lane.a[1])*c.lane.u-(c.x-c.lane.a[0])*c.lane.v)
  const p:Driver={x:c.x+c.lane.u*gap-c.lane.v*side,z:c.z+c.lane.v*gap+c.lane.u*side,
    yaw:Math.atan2(c.lane.u*facing,-c.lane.v*facing),speed:8,drive:true,contacts:0,poseVersion:1}
  traffic.cars=traffic.cars.filter(o=>o===c||Math.hypot(o.x-p.x,o.z-p.z)>9)
  return {traffic,c,p,stop:new PatrolStop(traffic),wreck:undefined as Motorist|undefined}
}
type Scene=NonNullable<ReturnType<typeof scene>>
function run({traffic,c,p,stop}:Scene,seconds:number,speed:(t:number)=>number,each?:(t:number)=>void){
  const events:{t:number;at:string;offence?:Offence;ending?:string}[]=[]
  let touched=false
  for(let t=0;t<seconds;t+=dt){
    p.speed=speed(t)
    p.x+=Math.sin(p.yaw)*p.speed*dt;p.z-=Math.cos(p.yaw)*p.speed*dt
    each?.(t)
    traffic.frame(p,dt)
    const e=stop.frame(p,dt)
    if(e)events.push({t,...e})
    touched||=discs.some(d=>hits(c,p.x+Math.sin(p.yaw)*d,p.z-Math.cos(p.yaw)*d,.9))
  }
  return {events,touched,signal:events.find(e=>e.at==='signal'),talk:events.find(e=>e.at==='talk'),end:events.find(e=>e.at==='end')}
}
const spots=[[101,-449],[800,60],[1490,790],[2448,1407]] as const
// Skip the first quiet seconds without moving the scene.
const ready=(s:Scene)=>{(s.stop as unknown as {quiet:number}).quiet=0;return s}
// The player hits somebody beside them one second in.
const bump=(s:Scene)=>{
  let done=false
  return (t:number)=>{
    if(done||t<1)return
    done=true;s.p.contacts++
    s.traffic.cars.push({...s.c,seed:3,x:s.p.x+s.c.lane.v*5,z:s.p.z-s.c.lane.u*5,speed:0,dash:undefined,knock:{vx:0,vz:0,spin:0,rest:9}} as Motorist)
    s.wreck=s.traffic.cars.at(-1)
  }
}

test('a patrol keeps its livery while it stops the player, a mission car has none',()=>{
  assert.equal(responseModel({seed,dash:{pace:1,patrol:true}}),patrolModel)
  assert.equal(responseModel({seed,dash:{pace:1}}),0)
})

for(const facing of [1,-1])test((facing>0?'a following':'an oncoming')+' patrol comes up behind a player who stops and lets them go',()=>{
  let tries=0,met=0
  for(const [x,z] of spots)for(let pick=0;pick<4;pick++){
    const s=scene(x,z,facing,facing>0?25:38,pick)
    if(!s)continue
    ready(s);tries++
    const out=run(s,42,t=>t<2?8:Math.max(0,8-(t-2)*5),bump(s))
    assert.equal(out.signal?.offence,'ram','spot '+x+' pick '+pick)
    assert.ok(!out.touched,'the patrol hit the player at '+x+' pick '+pick)
    if(out.talk&&out.end?.ending==='warned')met++
    assert.ok(!s.c.dash,'it drives on as an ordinary car')
  }
  assert.ok(tries>=5,'only '+tries+' scenes')
  assert.ok(met/tries>=.75,met+' of '+tries+' stops ended in a talk')
})

test('an oncoming patrol swings round to a player who stops only after passing it',()=>{
  let tries=0,met=0
  for(const [x,z] of spots)for(let pick=0;pick<4;pick++){
    const s=scene(x,z,-1,38,pick)
    if(!s)continue
    ready(s);tries++
    const u=s.c.u,v=s.c.v,out=run(s,45,t=>t<6.5?8:Math.max(0,8-(t-6.5)*5),bump(s))
    assert.ok(!out.touched,'the patrol hit the player at '+x+' pick '+pick)
    const turned=s.c.u*u+s.c.v*v<-.5
    if(turned&&out.talk)met++
  }
  assert.ok(tries>=5,'only '+tries+' scenes')
  assert.ok(met/tries>=.7,met+' of '+tries+' patrols came back')
})

// A player who knows the streets: keeps to a lane, slows for corners and turns
// off every so often. `pace(t)` is the speed they want.
function flee(s:Scene,seconds:number,pace:(t:number)=>number,turns=1){
  const {traffic,c,p,stop}=s,out={at:[] as string[],end:'',seconds:0,touched:0,gap:99,far:0,turned:0,road:new Set<string>(),ms:0}
  const hit=bump(s)
  let lane=c.lane,at=c.at+25,heading=c.lane,corner=0
  for(let t=0;t<seconds;t+=dt){
    const room=lane.len-at,next=lane.next.filter(l=>!l.routeOnly)
    const pick=next[corner%2<turns&&next.length>1?1:0]??next[0]
    const bend=pick?lane.u*pick.u+lane.v*pick.v:1
    p.speed=Math.max(0,Math.min(pace(t),bend<.7?6+Math.max(0,room)*.5:99))
    at+=p.speed*dt
    while(at>lane.len&&pick){at-=lane.len;if(bend<.7)corner++;lane=at>=0?pick:lane;break}
    const x=lane.a[0]+lane.u*at-lane.v*lane.offset,z=lane.a[1]+lane.v*at+lane.u*lane.offset
    heading=lane;p.x=x;p.z=z;p.yaw=Math.atan2(heading.u,-heading.v)
    hit(t)
    traffic.frame(p,dt)
    const before=performance.now(),e=stop.frame(p,dt)
    out.ms=Math.max(out.ms,performance.now()-before)
    if(e?.at==='signal')traffic.cars=traffic.cars.filter(o=>o!==s.wreck)
    if(e)out.at.push(e.at+('ending' in e?':'+e.ending:'')+'@'+t.toFixed(0))
    if(stop.chasing){
      const car=stop.car!
      out.gap=Math.min(out.gap,Math.hypot(car.x-p.x,car.z-p.z))
      out.far=Math.max(out.far,Math.hypot(car.x-p.x,car.z-p.z));out.road.add(car.lane.road.name??'')
      if(discs.some(d=>hits(car,p.x+Math.sin(p.yaw)*d,p.z-Math.cos(p.yaw)*d,.9)))out.touched++
    }
    if(e?.at==='end'){out.end=e.ending;out.seconds=t;break}
  }
  return out
}
const scenes=function*(){for(const [x,z] of spots)for(let pick=0;pick<3;pick++){const s=scene(x,z,1,25,pick);if(s)yield ready(s)}}

test('a patrol stays with a player who flees through the streets and catches them once they stop',()=>{
  let tries=0,caught=0
  for(const s of scenes()){
    tries++
    const out=flee(s,110,t=>t<45?13:Math.max(0,13-(t-45)*9))
    assert.ok(out.at.some(a=>a.startsWith('chase')))
    assert.equal(out.touched,0,'the patrol rammed the player')
    assert.ok(out.gap>5.5,'the patrol stopped '+out.gap.toFixed(1)+' m away')
    if(out.end==='caught')caught++
    assert.ok(s.traffic.cars.every(c=>!c.dash),'every car is back to ordinary driving')
  }
  assert.ok(tries>=8&&caught/tries>=.7,caught+' of '+tries+' were caught')
})

test('a quick driver who turns off often gets away',()=>{
  let tries=0,away=0
  for(const s of scenes()){
    tries++
    const out=flee(s,200,()=>27,2)
    if(out.end==='escaped')away++
  }
  assert.ok(away/tries>=.6,away+' of '+tries+' got away')
})

test('driving off from the officer, or getting out of the car, is no way out',()=>{
  const s=ready(scene(...spots[0])!)
  // Away for three seconds as soon as the officer starts to talk.
  const talking=()=>(s.stop as unknown as {talking:boolean}).talking
  let off=Infinity
  const out=run(s,60,t=>{
    if(off===Infinity&&talking())off=t+1
    return t<2||t>off&&t<off+3?8:0
  },bump(s)),at=out.events.map(e=>e.at)
  assert.ok(at.indexOf('talk')<at.indexOf('chase')&&at.includes('talk'),at.join())
  assert.equal(out.end?.ending,'caught')
  const walk=ready(scene(...spots[0])!)
  run(walk,12,()=>8,bump(walk))
  assert.ok(walk.stop.chasing)
  const end=walk.stop.leave(walk.p)
  assert.ok(end?.at==='end'&&end.ending==='caught')
  assert.equal(walk.c.dash,undefined)
  assert.equal(walk.stop.leave(walk.p),undefined,'no chase, nothing to end')
})

test('a patrol never leaves the road for a player in a yard, and loses them out of sight',()=>{
  let tries=0,away=0
  for(const s of scenes()){
    run(s,12,()=>11,bump(s))
    if(!s.stop.chasing)continue
    // The nearest spot behind a building and well off every street.
    const {p,traffic}=s,from={x:p.x,z:p.z}
    let yard:{x:number;z:number}|undefined
    for(let r=40;r<130&&!yard;r+=10)for(let k=0;k<24&&!yard;k++){
      const x=from.x+Math.sin(k*Math.PI/12)*r,z=from.z+Math.cos(k*Math.PI/12)*r
      if(!world.wall(x,z,2)&&world.wall((x+from.x)/2,(z+from.z)/2,1)&&traffic.lanes.every(l=>{
        const at=Math.max(0,Math.min(l.len,(x-l.a[0])*l.u+(z-l.a[1])*l.v))
        return Math.hypot(x-l.a[0]-l.u*at,z-l.a[1]-l.v*at)>25
      }))yard={x,z}
    }
    if(!yard)continue
    tries++
    let t=0
    const out=run(s,60,at=>at<6?8:0,()=>{
      // Six seconds across the grass, then behind the house.
      t=Math.min(1,t+dt/6);p.x=from.x+(yard.x-from.x)*t;p.z=from.z+(yard.z-from.z)*t
      const c=s.stop.car
      if(c&&s.stop.chasing)assert.ok(Math.abs((c.x-c.lane.a[0])*-c.lane.v+(c.z-c.lane.a[1])*c.lane.u)<c.lane.road.w,'the patrol left the road')
    })
    if(out.end?.ending==='escaped')away++
  }
  assert.ok(tries>=3&&away/tries>=.7,away+' of '+tries+' hid')
})

test('a jump on the map ends the chase',()=>{
  const s=ready(scene(...spots[0])!)
  run(s,12,()=>8,bump(s))
  assert.ok(s.stop.chasing)
  s.p.x+=900
  const e=s.stop.frame(s.p,dt)
  assert.ok(e?.at==='end'&&e.ending==='lost')
  assert.ok(s.traffic.cars.every(c=>!c.dash))
})

test('a second stop is a fine',()=>{
  const s=ready(scene(...spots[0])!)
  ;(s.stop as unknown as {stops:number}).stops=1
  assert.equal(run(s,42,t=>t<2?8:0,bump(s)).end?.ending,'fined')
})

test('nobody is stopped for ordinary driving, out of sight or under protection',()=>{
  const calm=ready(scene(...spots[0])!)
  assert.deepEqual(run(calm,6,()=>8).events.filter(e=>e.at!=='seen'),[])
  const ghost=ready(scene(...spots[0])!);ghost.p.ghost=true
  assert.deepEqual(run(ghost,4,()=>8,bump(ghost)).events,[])
  const alone=ready(scene(...spots[0])!);alone.c.seed=3
  for(const c of alone.traffic.cars)if(responseModel(c)===patrolModel)c.seed=3
  assert.deepEqual(run(alone,4,()=>8,bump(alone)).events,[])
})

test('speeding and the wrong side count only when they last',()=>{
  const quick=ready(scene(...spots[0],1,10)!)
  assert.equal(run(quick,1,()=>30).signal,undefined)
  const fast=ready(scene(...spots[0],1,-30)!)
  assert.equal(run(fast,2.2,()=>30).signal?.offence,'speed')
})

test('crossing a stop line on red is seen, on green it is not',()=>{
  const lights=world.signals!
  let seen=0,tries=0
  for(const e of [...lights.stops.values()].flat()){
    if(tries>=8)break
    const l=e.lane
    if(e.at<30||l.road.bridge)continue
    for(const color of ['red','green']){
      const traffic=new Traffic(world),p:Driver={x:e.center[0]-l.u*6,z:e.center[1]-l.v*6,yaw:Math.atan2(l.u,-l.v),speed:9,drive:true,contacts:0,poseVersion:1}
      traffic.reset({x:p.x,z:p.z,yaw:0,drive:false})
      const c=traffic.cars.find(c=>!c.service&&!c.bike)
      if(!c)continue
      const at=e.at-22
      Object.assign(c,{seed,lane:l,at,x:l.a[0]+l.u*at-l.v*e.width/2,z:l.a[1]+l.v*at+l.u*e.width/2,u:l.u,v:l.v})
      traffic.cars=[c]
      lights.time=Array.from({length:period},(_,i)=>i).find(i=>phase(i,e.offset)===color&&phase(i+2,e.offset)===color)!
      const stop=new PatrolStop(traffic);(stop as unknown as {quiet:number}).quiet=0
      let hit:string|undefined
      for(let t=0;t<1.2;t+=dt){
        p.x+=l.u*9*dt;p.z+=l.v*9*dt
        const ev=stop.frame(p,dt);if(ev?.at==='signal')hit=ev.offence
      }
      if(color==='red'){tries++;if(hit==='red')seen++}else assert.notEqual(hit,'red')
    }
  }
  assert.ok(tries>=6&&seen>=tries*.7)
})
