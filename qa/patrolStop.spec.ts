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
  return {traffic,c,p,stop:new PatrolStop(traffic)}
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

test('a player who drives on is left alone',()=>{
  const s=ready(scene(...spots[0])!)
  const out=run(s,22,()=>8,bump(s))
  assert.ok(out.signal);assert.equal(out.talk,undefined);assert.ok(['fled','lost'].includes(out.end!.ending!))
  assert.equal(s.c.dash,undefined)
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
