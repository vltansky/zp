import {Matrix4,Vector3} from 'three'
import {trafficCarPose} from '../src/vehiclePose.ts'
import assert from 'node:assert/strict'
import {test} from 'node:test'
import {availableParallelism} from 'node:os'
import {Worker} from 'node:worker_threads'
import type {Road} from '../src/types.ts'
import {lanesFor,type Lane} from '../src/trafficLanes.ts'
import {Traffic,hits,lateral} from '../src/traffic.ts'
import {Player} from '../src/motion.ts'
import {surveyWorld} from './surveyWorld.ts'

const {city,world}=surveyWorld
const graph=lanesFor(city.roads)
test('directions follow imported way order, keep to the right and have a continuous exit',()=>{
  assert.ok(new Set(graph.map(l=>l.road)).size>600)
  for(const lane of graph){
    const {road,a,b,next}=lane
    assert.ok(next.length)
    for(const other of next){
      assert.deepEqual(b,other.a)
      assert.notDeepEqual(a,other.b)
    }
    if(road.oneway)assert.ok(road.p.indexOf(a)<road.p.indexOf(b))
    else assert.ok(lane.offset>0&&lane.offset+.95<=road.w/2)
    assert.ok(!['tram','rail','service','footway','pedestrian'].includes(road.type))
  }
  assert.ok(graph.some(l=>l.road.id===31960621))
  assert.ok(graph.some(l=>l.road.name==='Соборний проспект'))
})
test('a spur has no magic U-turn and a one-way square only carries clockwise traffic',()=>{
  const roads:Road[]=[
    {id:1,p:[[0,0],[80,0],[80,80],[0,80],[0,0]],w:3.5,oneway:true,type:'secondary'},
    {id:2,p:[[80,0],[180,0]],w:6,type:'secondary'}
  ]
  const lanes=lanesFor(roads)
  assert.equal(lanes.length,4)
  assert.ok(lanes.every(l=>l.road.id===1&&l.offset===0))
})

test('arrival keeps the player clear, a car brakes for a pedestrian then resumes and resets on teleport',()=>{
  const p=new Player(world),t=new Traffic(world)
  p.place(city.places[0])
  t.reset(p)
  assert.ok(t.cars.length>2)
  assert.equal(t.obstacle(p.x,p.z,1),false)
  const car=t.cars.find(a=>a.lane.len-a.at>32)!
  assert.ok(car)
  t.cars=[car]
  p.x=car.x+car.u*21;p.z=car.z+car.v*21
  const gap=()=>Math.hypot(p.x-car.x,p.z-car.z)
  for(let i=0;i<125;i++){
    t.frame(p,.04)
    assert.ok(gap()>2.45)
  }
  assert.ok(car.speed<.2&&gap()<7)
  assert.equal(t.obstacle(car.x,car.z,.33),true)
  p.x+=car.v*9;p.z-=car.u*9
  for(let i=0;i<55;i++)t.frame(p,.04)
  assert.ok(car.speed>1)
  p.place(city.places.find(a=>a.id==='station')!)
  t.reset(p)
  assert.ok(t.cars.length&&t.cars.every(c=>Math.hypot(p.x-c.x,p.z-c.z)<330))
})

test('turns at Pryvokzalna join the receiving lane without jamming oncoming cars',()=>{
  const p=new Player(world),t=new Traffic(world)
  p.place(city.places.find(a=>a.id==='station')!)
  t.reset(p)
  const stopped=new Map<number,number>()
  for(let i=0;i<800;i++){
    t.frame(p,.04)
    for(const c of t.cars){
      if(Math.hypot(c.x-5576.27,c.z-6256.07)>25)continue
      const ticks=c.speed<.1?(stopped.get(c.seed)??0)+1:0
      stopped.set(c.seed,ticks)
      assert.ok(ticks<220,'station queue has not moved for nearly nine seconds')
    }
  }
  assert.ok(stopped.size>=3)
})

test('traffic wheel angles follow accepted turns and freeze when blocked',()=>{
  const p=new Player(world),t=new Traffic(world)
  p.place(city.places.find(a=>a.id==='station')!)
  t.reset(p)
  const signs=new Set<number>()
  let stopped=0
  // Allow the station traffic to reach a stop even when the first wave has a clear run.
  for(let i=0;i<750;i++){
    const previous=new Map(t.cars.filter(c=>!c.service).map(c=>[c,{...c}]))
    t.frame(p,.04)
    for(const [car,old] of previous){
      const distance=Math.hypot(car.x-old.x,car.z-old.z)
      if(!distance){
        assert.equal(car.metres,old.metres)
        assert.equal(car.curvature,old.curvature)
        assert.equal(car.sweep,old.sweep)
        stopped++
        continue
      }
      const turn=Math.atan2(old.u*car.v-old.v*car.u,old.u*car.u+old.v*car.v)
      if(Math.abs(turn)<.001)continue
      signs.add(Math.sign(turn))
      assert.ok(Math.abs(car.curvature!*distance-turn)<1e-8)
      assert.ok(Math.abs(car.sweep!-(old.sweep??0)-turn)<1e-8)
    }
  }
  assert.equal(signs.size,2)
  assert.ok(stopped>0)
})

test('ZAZ wheels follow the grade break on way 799673467',()=>{
  const lane=graph.find(l=>l.road.id===799673467&&Math.abs((l.a[0]+l.b[0])/2-l.v*l.offset+3612.066)<.01)!
  const {a,b,u,v,offset}=lane
  const x=(a[0]+b[0])/2-v*offset,z=(a[1]+b[1])/2+u*offset
  const pose=trafficCarPose(new Matrix4(),world,{x,z,u,v},7)
  for(const axle of [1.1625,-.9975])for(const side of [-.614,.614]){
    const p=new Vector3(axle,0,side).applyMatrix4(pose)
    assert.ok(Math.abs(p.y-world.ground(p.x,p.z))<.022)
  }
})

const shallow=graph.filter(l=>l.road.oneway&&l.next.some(k=>!k.road.oneway&&
  l.u*k.u+l.v*k.v>.75&&l.u*k.v-l.v*k.u<-.1))
test('shallow left merges cover all imported sites',()=>{
  assert.deepEqual(shallow.map(l=>l.road.id).sort(),[1083796917,1280519797,34228952,351113755,488518872,797605538,87174610])
})
test('every one-way joining or forking from a two-way road reaches the node clear of the oncoming lane',()=>{
  const point=(l:Lane,at:number,seed:number)=>{
    const side=lateral(l,seed,undefined,at)
    return [l.a[0]+l.u*at-l.v*side,l.a[1]+l.v*at+l.u*side]
  }
  const before=(l:Lane)=>graph.filter(o=>o.next.includes(l))
  const seams=[],crossing=new Set<number>()
  for(const l of graph){
    if(!l.road.oneway)continue
    for(const [joins,links] of [[true,l.next],[false,before(l)]] as const)for(const k of links){
      if(k.road.oneway||k.u*l.u+k.v*l.v<=.75)continue
      const node=(joins?l.b:l.a).join()
      // The two-way lane running the other way through the same node.
      const oncoming=graph.find(o=>o.road===k.road&&o.sign!==k.sign&&(joins?o.b:o.a).join()===node)
      if(!oncoming)continue
      // Shallow left feeders cross the oncoming lanes under a merge slot.
      if(joins&&l.u*k.v-l.v*k.u<-.1){crossing.add(l.road.id);continue}
      seams.push(`${l.road.id} ${joins?'into':'from'} ${k.road.id}`)
      for(let seed=0;seed<20;seed++){
        const [x,z]=point(l,joins?l.len:0,seed),[ox,oz]=point(oncoming,joins?oncoming.len:0,seed+1)
        assert.ok(Math.hypot(x-ox,z-oz)>=2.6,`${seams.at(-1)} at ${node}, seed ${seed}`)
      }
    }
  }
  assert.ok(seams.length>80,`${seams.length} seams`)
  // Every skipped feeder is a known shallow merge site with its own tests.
  const merges=new Set(shallow.map(l=>l.road.id))
  assert.ok(crossing.size>0&&[...crossing].every(id=>merges.has(id)),`${[...crossing]}`)
})
for(const site of shallow){
  const [x,z]=site.b
  const entries=graph.filter(l=>l.b[0]===x&&l.b[1]===z)
  const views=[site.b]
  if(site.road.id===87174610)views.push([-2640.45,999.15])
  for(const [px,pz] of views)test(`traffic clears every approach at ${site.road.id} from ${px}`,()=>{
    const p=new Player(world),t=new Traffic(world)
    p.x=px;p.z=pz;p.belowStreet=true
    t.reset(p)
    // Some short entries receive fewer than three ambient arrivals in
    // 180 seconds. Put the remaining drivers upstream on the same stream.
    const add=(lane:Lane,at:number,seed:number)=>{
      const {a,u,v,offset}=lane
      assert.ok(at>=0&&at<lane.len)
      const x=a[0]+u*at-v*offset,z=a[1]+v*at+u*offset
      assert.ok(t.cars.every(c=>Math.hypot(c.x-x,c.z-z)>5),String(lane.road.id))
      t.cars.push({lane,at,seed,x,z,u,v,speed:6,cruise:.83,paint:.4,shape:.5,metres:0,braking:false,exit:lane.next[0]})
    }
    if(site.road.id===351113755){
      const lane=entries.find(l=>l.road.id===213540540)!
      const before=graph.find(l=>l.road===lane.road&&l.next.includes(lane))!
      add(lane,0,91000000)
      add(before,before.len-31,91000001)
    }
    if(site.road.id===1280519797)add(site,1,91000002)
    if(site.road.id===488518872){
      const lane=graph.find(l=>l.road.id===30909488&&l.next.some(k=>entries.includes(k)))!
      for(const at of [lane.len-36,lane.len-75])add(lane,at,92000000+Math.round(at))
    }
    const stopped=new Map<number,number>()
    // Count a departure only after the centre clears the common node.
    const approaches=entries.map(l=>({l,seen:new Set<number>(),passed:new Set<number>()}))
    let worst=0,feeder=0
    const dt=.04
    // Observe two full 90-second windows so sparse approaches contribute at least three cars.
    for(let i=0;i<180/dt;i++){
      t.frame(p,dt)
      const local=t.cars.filter(c=>Math.hypot(c.x-x,c.z-z)<55)
      for(const c of local){
        const ticks=c.speed<.1?(stopped.get(c.seed)??0)+1:0
        stopped.set(c.seed,ticks)
        worst=Math.max(worst,ticks)
        if(c.lane.road.id===site.road.id)feeder=Math.max(feeder,ticks)
        for(const {l,seen,passed} of approaches){
          if(c.lane.road.id===l.road.id&&c.lane.sign===l.sign)seen.add(c.seed)
          if(seen.has(c.seed)&&l.next.some(k=>k.road.id===c.lane.road.id&&k.sign===c.lane.sign)&&c.at>4)passed.add(c.seed)
        }
        for(const o of local){
          if(c===o||c.u*o.u+c.v*o.v>=0||Math.hypot(c.x-o.x,c.z-o.z)>8)continue
          const r=c.service?.coach?1.17:c.service?1.01:.97
          const end=c.service?.coach?2.48:c.service?1.96:1.24
          for(const a of c.service?[-end,-end/2,0,end/2,end]:[-end,0,end])assert.ok(!hits(o,c.x+a*c.u,c.z+a*c.v,r),'oncoming overlap')
        }
      }
    }
    assert.ok(feeder*dt<16,`feeder stalled ${feeder*dt}s`)
    assert.ok(worst*dt<20,`approach stalled ${worst*dt}s`)
    for(const {l,seen,passed} of approaches){
      assert.ok(passed.size>=3&&passed.size>=seen.size/2,`${l.road.id} cleared ${passed.size}/${seen.size}`)
    }
  })
}

for(const [x,z] of [[-2535,1106],[-2640.45,999.15],[-2624.8,1018.73]]){
  test(`Sich interchange keeps both streams moving with bus clearance from ${x}`,()=>{
    const p=new Player(world),t=new Traffic(world)
    p.x=x;p.z=z;p.belowStreet=true
    t.reset(p)
    const stopped=new Map<number,number>()
    const flows=new Map([97232881,88536883].map(id=>[id,{seen:new Set<number>(),passed:new Set<number>()}]))
    let worst=0,coach=false
    for(let i=0;i<5000;i++){
      t.frame(p,.04)
      for(const c of t.cars){
        const id=c.lane.road.id,dx=c.x+2535,dz=c.z-1106
        if(Math.hypot(dx,dz)>35&&id!==88536883)continue
        const ticks=c.speed<.1?(stopped.get(c.seed)??0)+1:0
        stopped.set(c.seed,ticks)
        worst=Math.max(worst,ticks)
        const flow=flows.get(id)
        if(flow){
          const along=dx*c.u+dz*c.v
          if(along<0)flow.seen.add(c.seed)
          if(along>6&&flow.seen.has(c.seed))flow.passed.add(c.seed)
        }
        if(!c.service)continue
        coach ||= c.service.coach
        const end=c.service.coach?2.48:1.96
        for(const d of [-end,-end/2,0,end/2,end]){
          assert.ok(!t.obstacle(c.x+c.u*d,c.z+c.v*d,c.service.coach?1.17:1.01,c),'bus overlap')
        }
      }
    }
    assert.ok(worst<400,`stalled for ${worst*.04}s`)
    assert.ok(coach,'no coach sampled')
    for(const [id,{seen,passed}] of flows){
      assert.ok(passed.size>=15&&passed.size>=seen.size*.75,`${id} cleared ${passed.size}/${seen.size}`)
    }
  })
}
test('every junction drains: no cars hold one another past the longest red',async()=>{
  // A 500 m grid of lane ends puts every junction inside some view's
  // 338 m traffic ring. Fifty seconds stopped outlasts the 35 s red, so a
  // pair still held then is a lock, not a queue. Solidarnosti at
  // Shevchenka gets five phases: an acute wedge there locked in four.
  const step=500,cells=new Map<string,[number,number,number]>()
  for(const l of graph){
    const x=Math.round(l.b[0]/step),z=Math.round(l.b[1]/step)
    cells.set(`${x},${z}`,[x*step,z*step,0])
  }
  const views=[...cells.values(),[4879,976,0],[4909,976,7],[4879,1006,19],[4849,956,33],[4899,946,51]] as [number,number,number][]
  // Avoid oversubscribing V8 isolates when already running inside qa/specs.mjs's worker pool.
  const cap=process.env.ZP_TEST_POOL?4:8
  const threads=Math.max(1,Math.min(cap,availableParallelism()-1))
  const locks=await Promise.all(Array.from({length:threads},(_,k)=>new Promise<string[]>((resolve,reject)=>{
    const worker=new Worker(new URL('./trafficDrain.ts',import.meta.url),{
      workerData:{views:views.filter((_,i)=>i%threads===k),seconds:75,limit:50}
    })
    worker.once('message',resolve)
    worker.once('error',reject)
  })))
  assert.ok(views.length>250)
  assert.deepEqual(locks.flat(),[])
})

test('a car the player drives into is shoved, spins on an offset hit, passes the shove on and then drives on',async()=>{
  const {targetAt}=await import('../src/contactTargets.ts')
  const {throughCoach}=await import('../src/busNetwork.ts')
  function crash(offset:number,{throttle=0,queue=false,bus=false}={}){
    const p=new Player(world),t=new Traffic(world)
    p.place(city.places[0]);t.reset(p)
    const car=t.cars.find(a=>!a.service&&a.lane.len-a.at>60&&a.lane.limit>=11&&!a.lane.road.bridge)
    assert.ok(car)
    if(bus)car.service=throughCoach()
    const ahead={...car,seed:car.seed+1,service:undefined,x:car.x+car.u*(bus?10:5.2),z:car.z+car.v*(bus?10:5.2),at:car.at+(bus?10:5.2)}
    t.cars=queue?[car,ahead]:[car]
    car.speed=ahead.speed=0
    p.drive=true;p.yaw=Math.atan2(car.u,-car.v);p.speed=18
    const back=bus?11:9
    p.x=car.x-car.u*back-car.v*offset;p.z=car.z-car.v*back+car.u*offset
    p.obstacle=(x,z,r)=>t.obstacle(x,z,r)
    p.vehicleTarget=(x,z,r)=>targetAt(world,{pages:new Map()} as never,t.cars,x,z,r,{shove:t.shove,loose:{at:()=>undefined}} as never)
    const start={x:car.x,z:car.z,heading:Math.atan2(car.v,car.u)},next={x:ahead.x,z:ahead.z}
    let spin=0,knocked=false,shoved=0
    for(let i=0;i<900;i++){
      p.tick(1/60,i<120?throttle:0,0,false,false,false)
      t.frame(p,1/60)
      // Neither body ever ends a step overlapping the other.
      assert.ok(p.free(p.x,p.z))
      knocked||=!!car.knock
      spin=Math.max(spin,Math.abs(Math.atan2(Math.sin(Math.atan2(car.v,car.u)-start.heading),Math.cos(Math.atan2(car.v,car.u)-start.heading))))
      if(car.knock)shoved=Math.hypot(car.x-start.x,car.z-start.z)
    }
    return {car,ahead:t.cars.includes(ahead)?Math.hypot(ahead.x-next.x,ahead.z-next.z):0,spin,knocked,shoved,speed:p.speed}
  }
  const straight=crash(0)
  assert.ok(straight.knocked&&straight.shoved>4&&straight.spin<.05,JSON.stringify({...straight,car:0}))
  for(const side of [-1.1,1.1]){
    const glancing=crash(side,{throttle:1})
    assert.ok(glancing.spin>.3,String(glancing.spin))
  }
  const pushed=crash(0,{throttle:1})
  assert.ok(pushed.shoved>8)
  // Every shoved car settles, then resumes its lane at speed.
  for(const r of [straight,pushed])assert.ok(!r.car.knock&&r.car.speed>3,String(r.car.speed))
  const chain=crash(0,{queue:true})
  assert.ok(chain.ahead>.5,String(chain.ahead))
  const coach=crash(0,{bus:true})
  assert.ok(coach.shoved<2.5&&coach.knocked,JSON.stringify({...coach,car:0}))
})

test('the dam approach dispatches a narrow motorcycle that remains on its own deck',()=>{
  const p=new Player(world),t=new Traffic(world)
  p.x=-1342;p.z=-1579;p.y=world.ground(p.x,p.z,undefined,true)
  t.reset(p)
  const bike=t.cars.find(c=>c.bike)
  assert.ok(bike)
  t.cars=[bike]
  const {x,z,u,v}=bike,y=world.ground(x,z,undefined,true)
  assert.equal(t.carAt(x,z,.32,undefined,y),bike)
  assert.equal(t.carAt(x,z,.32,undefined,y-6),undefined)
  assert.equal(t.carAt(x+.85*v,z-.85*u,.32),undefined)
  assert.equal(t.carAt(x-.8*u,z-.8*v,.32),bike)
  for(let i=0;i<12;i++)t.frame(p,.04)
  assert.ok(bike.metres>0&&bike.bike)
  assert.equal(t.carAt(bike.x,bike.z,.32),bike)
})
