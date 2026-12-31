import {firstStepSample} from '../src/pivot.ts'
import {Traffic} from '../src/traffic.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {footPaths,publicPath} from '../src/footPaths.ts'
import {FootTraffic,pedestrianLimit} from '../src/footTraffic.ts'
import {surveyWith} from './surveyWith.ts'

const {city,world}=surveyWith('details','signals','trees')
const p={x:34,z:-164,yaw:5.385,drive:true}
test('mapped pedestrian routes skip crossings, stairs, tracks and vehicle lanes',()=>{
  const paths=city.roads.filter(publicPath)
  assert.ok(paths.length>1800)
  for(const r of paths){
    assert.ok(['footway','pedestrian','path'].includes(r.type))
    assert.ok(!r.bridge&&r.footway!=='crossing')
  }
})
test('a camera jump reseeds a bounded, repeatable population with clear arrivals',()=>{
  const flow=new FootTraffic(world)
  const keys=()=>flow.people.map(w=>[w.seed,w.x,w.z,w.phase])
  flow.reset(p)
  const home=keys()
  assert.ok(home.length>=2)
  flow.reset({...p,x:5670,z:6089})
  assert.ok(flow.people.every(w=>Math.hypot(w.x-p.x,w.z-p.z)>1000))
  flow.reset(p)
  assert.deepEqual(keys(),home)
  assert.equal(new Set(home.map(v=>v[0])).size,home.length)
  assert.ok(flow.people.every(w=>Math.hypot(w.x-p.x,w.z-p.z)>6))
})
test('foot traffic keeps to connected paths and clear ground in each neighborhood',()=>{
  const flow=new FootTraffic(world)
  let busy=0
  for(const place of city.places){
    const observer={...p,x:place.p[0],z:place.p[1]}
    flow.reset(observer)
    const paths=new Map(flow.people.map(w=>[w.seed,w]))
    for(let i=0;i<260;i++){
      const prev=new Map(flow.people.map(w=>[w.seed,[w.x,w.z]]))
      flow.frame(observer,.08)
      assert.ok(flow.people.length<=pedestrianLimit)
      for(const w of flow.people){
        const before=prev.get(w.seed)
        if(before)assert.ok(Math.hypot(w.x-before[0],w.z-before[1])<=.15)
        assert.ok(!world.wall(w.x,w.z,.29)&&!world.wet(w.x,w.z))
        assert.ok(!flow.people.some(o=>o!==w&&Math.hypot(w.x-o.x,w.z-o.z)<.56))
      }
    }
    if([...paths.values()].some(w=>w.metres>8))busy++
  }
  assert.ok(busy>=9,'moving pedestrians in '+busy+' destinations')
})

test('hand-painted paths and paved shoulders participate without changing the OSM road graph',()=>{
  const roads=world.city.roads.length
  const f=new FootTraffic(world)
  f.reset(p)
  assert.ok(f.people.some(w=>w.edge.source==='courtyard'))
  assert.ok(f.people.some(w=>w.edge.source==='block'&&w.edge.r.w===1.56))
  const observers=city.places.map(v=>({...p,x:v.p[0],z:v.p[1]}))
  assert.ok(observers.some(o=>{f.reset(o);return f.people.some(w=>w.edge.source==='verge')}))
  assert.equal(world.city.roads.length,roads)
})

test('waiting passengers linger on a connected pavement and resume walking without jumping',()=>{
  const flow=new FootTraffic(world)
  const observer={...p,x:-486.11253,z:-832.19822,drive:false}
  flow.reset(observer)
  const waiting=flow.people.find(w=>Math.hypot(w.x+511.8,w.z+840.27)<9&&w.speed===0)
  assert.ok(waiting)
  for(let i=0;i<70;i++)flow.frame(observer,.04)
  assert.equal(waiting.metres,0)
  for(let i=0;i<600;i++)flow.frame(observer,.04)
  assert.ok(waiting.metres>1)
})

test('waiting pedestrians advance independent idle clocks without sliding or spending walking distance',()=>{
  const flow=new FootTraffic(world)
  const observer={...p,x:-486.11253,z:-832.19822,drive:false}
  flow.reset(observer)
  const waiting=flow.people.filter(w=>w.waiting)
  assert.ok(waiting.length>1)
  const initial=waiting.map(({x,z,phase,rest})=>({x,z,phase,rest}))
  assert.ok(new Set(initial.map(w=>w.rest)).size>1)
  for(let i=0;i<55;i++)flow.frame(observer,.04)
  for(const [i,w] of waiting.entries()){
    assert.deepEqual([w.x,w.z,w.phase],[initial[i].x,initial[i].z,initial[i].phase])
    assert.ok(Math.abs(w.rest-initial[i].rest)>.1)
    assert.ok(w.rest>=0&&w.rest<1)
  }
  flow.reset(observer)
  assert.deepEqual(flow.people.filter(w=>w.waiting).map(w=>w.rest),initial.map(w=>w.rest))
})

test('turning away from an obstacle plants the feet without consuming a walking stride',()=>{
  for(const dt of [1/60,.04]){
    const flow=new FootTraffic(world)
    flow.reset(p)
    const w=flow.people.find(a=>!a.waiting&&!a.edge.crossing)!
    const {phase,x,z,heading}=w
    // Turned back by an obstacle that is still there.
    Object.assign(w,{speed:0,pause:.01,blend:0,halted:w.metres})
    let frames=0,last=heading
    for(let i=0;i<2/dt;i++){
      flow.frame(p,dt)
      if(w.metres>0)break
      assert.equal(w.phase,phase,'a stationary turn advanced the walking clip')
      assert.deepEqual([w.x,w.z,w.speed],[x,z,0])
      assert.ok(Math.abs(w.heading-last)<dt*5,'instant rotation')
      if(Math.abs(w.heading-last)>1e-5)frames++
      last=w.heading
    }
    assert.ok(frames*dt>.6)
    assert.ok(Math.cos(last-heading)<-.999,'resume only after facing the path')
    assert.ok(w.metres>0,'never left the turn')
    const right=.37*w.stride.length/1.53-w.phase+w.metres/w.scale
    assert.ok(Math.abs(right+.03)<.002,'first step lost the resting heel '+right)
    while(w.blend<1&&w.speed){
      const z=.37*w.stride.length/1.53-firstStepSample(w)*w.stride.length
      const sole=(z+.03)*w.blend*w.scale+w.metres
      assert.ok(Math.abs(sole)<.002,'first step skated '+sole)
      flow.frame(p,dt)
    }
  }
})

test('pedestrian cadence follows pace and body scale through a complete stride',()=>{
  const flow=new FootTraffic(world)
  flow.reset(p)
  const cycles=new Set<number>()
  for(const w of flow.people){
    const steps=120*w.cruise/(w.scale*w.stride.length)
    assert.ok(steps>92&&steps<140,'steady cadence '+steps)
    cycles.add(w.stride.length)
  }
  assert.ok(cycles.size>1)
})

test('passengers wait on the boarding side with a continuous exit onto a public path',()=>{
  const flow=new FootTraffic(world)
  for(const [id,x,z] of [[4126457164,-486.11253,-832.19822],[622289924,1204.66,446.62],[1054380481,1604.53,780.20],[13432089245,-397,-937]]){
    const observer={...p,x,z,drive:false}
    flow.reset(observer)
    const s=[...world.cells.values()].flatMap(c=>c.details).find(d=>d.id==='stop/'+id)!
    const [a,b]=s.p[0],angle=s.angle!
    const beside=flow.people.filter(w=>w.waiting&&Math.hypot(w.x-a,w.z-b)<9)
    assert.ok(beside.length>=2,'empty platform '+id)
    for(const w of beside){
      const depth=(w.z-b)*Math.cos(angle)-(w.x-a)*Math.sin(angle)
      assert.ok(depth>.1,id+' behind platform '+depth)
      assert.equal(w.stop,id)
      assert.ok(Math.cos(w.heading+angle)>.48)
    }
    for(let i=0;i<850;i++){
      const prev=beside.map(w=>[w.x,w.z])
      flow.frame(observer,.04)
      // Beyond 45 m a walker takes a double step on every other frame.
      beside.forEach((w,j)=>assert.ok(Math.hypot(w.x-prev[j][0],w.z-prev[j][1])<
        (Math.hypot(w.x-x,w.z-z)>44?.14:.07)))
    }
    assert.ok(beside.some(w=>w.metres>3&&!w.edge.access),id+' no exit')
  }
})

test('the citywide waiting survey keeps the kerb side, clearances and the shared path graph',()=>{
  const flow=new FootTraffic(world)
  let served=0,people=0,seated=0
  const stops=[...world.cells.values()].flatMap(c=>c.details).filter(s=>s.kind==='bus_stop')
  const ways=world.city.roads.length
  for(const s of stops){
    const [a,b]=s.p[0],u=Math.cos(s.angle!),v=Math.sin(s.angle!)
    flow.reset({x:a+u*17,z:b+v*17,yaw:s.angle!,drive:false})
    const local=flow.people.filter(w=>w.stop===Number(s.id.slice(5)))
    if(local.length)served++
    const jerseys=local.map(w=>w.jersey??(w.seed>>>3)%9)
    assert.equal(new Set(jerseys).size,local.length,'duplicate shirts at '+s.id)
    for(const w of local){
      people++
      assert.ok((w.z-b)*u-(w.x-a)*v>.1,s.id+' behind shelter')
      assert.ok(!world.wall(w.x,w.z,.35)&&!world.wet(w.x,w.z))
      if(w.seated){
        seated++
        assert.ok(s.stop?.bench&&Math.abs((w.x-a)*u+(w.z-b)*v)<1.34)
        assert.ok((w.seed>>>6)%3!==0,'rucksack against backrest')
      }
    }
  }
  assert.equal(world.city.roads.length,ways)
  assert.ok(served>=242&&seated>=36&&people>=364)
  console.log({stops:stops.length,served,seated,people})
})

test('only open doors at this boarding point draw the waiting crowd, then release their gaze',()=>{
  const traffic=new Traffic(world)
  const flow=new FootTraffic(world,()=>false,()=>traffic.cars)
  const observer={x:-486.11253,z:-832.19822,yaw:0,drive:false}
  traffic.reset(observer)
  flow.reset(observer)
  const id=4126457164
  const riders=flow.people.filter(w=>w.stop===id&&!w.seated)
  const pose=riders.map(w=>w.heading)
  const rank=traffic.cars.filter(c=>c.service?.atStop===id)
  assert.equal(rank.length,3)
  // Keep the group waiting while this test isolates the gaze response.
  for(const c of rank){c.service!.door=0;c.service!.onboard=[1,2]}
  for(let i=0;i<4;i++)flow.frame(observer,.04)
  assert.ok(riders.some((w,i)=>(w.lead??0)*Math.sign(w.heading-pose[i])>.1),'eyes lead the turn')
  for(let i=4;i<45;i++)flow.frame(observer,.04)
  assert.ok(riders.every(w=>Math.abs(w.lead??0)<.04),'head settles over the shoulders')
  assert.ok(riders.some((w,i)=>Math.abs(w.heading-pose[i])>.4))
  for(const c of rank)c.service!.door=1
  for(let i=0;i<45;i++)flow.frame(observer,.04)
  assert.ok(riders.every((w,i)=>Math.abs(w.heading-pose[i])<.03&&w.metres===0))
})

test('opposing walkers pass on open pavement and return to their route',()=>{
  for(const dt of [.025,.08]){
    const flow=new FootTraffic(world)
    flow.reset(p)
    const actor=flow.people[0]
    const edge={...actor.edge,a:[0,0] as [number,number],b:[0,40] as [number,number],len:40,
      r:{...actor.edge.r,w:2.4},crossing:undefined,access:undefined}
    const walkers=[1,-1].map(sign=>{
      const z=20-sign*4
      return {...actor,edge,sign,at:z,x:0,z,y:0,heading:sign===1?0:Math.PI,seed:sign+2,cruise:1.35,speed:1.35}
    })
    // Isolate the encounter from map furniture and road exclusions.
    const open=Object.create(world)
    Object.assign(open,{ground:()=>0,wall:()=>false,wet:()=>false,near:()=>({edges:[],crossings:[]})})
    const sim=new FootTraffic(open)
    sim.reset(p)
    sim.people=walkers
    const [a,b]=walkers
    for(let t=0;t<7;t+=dt){
      sim.frame(p,dt)
      assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>=.83)
      assert.ok(Math.abs(a.x)<.9&&Math.abs(b.x)<.9)
    }
    assert.ok(a.z>23&&b.z<17,'walkers reversed instead of passing')
    assert.ok(Math.abs(a.x)+Math.abs(b.x)<.01)
  }
})

test('waiting passengers check upstream at different times, without moving their feet',()=>{
  const flow=new FootTraffic(world)
  const observer={x:-486.11253,z:-832.19822,yaw:0,drive:false}
  flow.reset(observer)
  const queue=flow.people.filter(w=>w.stop===4126457164&&!w.seated)
  assert.ok(queue.length>=2)
  const start=queue.map(w=>[w.x,w.z,w.heading])
  const turns=queue.map(()=>[] as number[])
  for(let n=0;n<150;n++){
    flow.frame(observer,.04)
    queue.forEach((w,i)=>{
      assert.deepEqual([w.x,w.z,w.heading],start[i])
      if((w.lead??0)>.18)turns[i].push(n)
    })
  }
  assert.ok(turns.some(points=>points.length>5))
  assert.ok(turns.some(points=>points[0]!==turns[0][0]))
})

test('conversations leave a passing lane, use planted poses, then turn and walk apart',()=>{
  const flow=new FootTraffic(world)
  for(const [x,z] of [[458,1687],[479,734],[1255,141]]){
    const observer={x,z,yaw:0,drive:false}
    flow.reset(observer)
    const pairs=flow.people.filter(w=>w.chat)
    assert.ok(pairs.length===2||pairs.length===4)
    assert.ok(flow.people.length<=pedestrianLimit)
    for(const w of pairs){
      const other=pairs.find(o=>o.seed===w.chat?.partner)!
      assert.equal(other.chat!.partner,w.seed)
      assert.ok(!w.waiting&&!w.edge.crossing&&!w.edge.access&&w.edge.r.w>=2.7)
      assert.ok(Math.abs(Math.hypot(other.x-w.x,other.z-w.z)-1.32)<.001)
      assert.ok(Math.sin(w.heading)*(other.x-w.x)+Math.cos(w.heading)*(other.z-w.z)>1.2)
    }
    const start=pairs.map(w=>[w.x,w.z,w.phase]),looks=pairs.map(()=>false)
    for(let i=0;i<120;i++){
      flow.frame(observer,.05)
      pairs.forEach((w,j)=>{
        assert.deepEqual([w.x,w.z,w.phase],start[j])
        if(w.chat!.turn*w.lead!<0)looks[j]=true
      })
    }
    assert.ok(looks.every(Boolean))
    for(let i=0;i<390;i++)flow.frame(observer,.05)
    for(const w of pairs)assert.ok(!w.chat&&w.metres>.5)
  }
})

test('Sobornyi near Metalurhiv keeps walkers on the mapped outer sidewalks, off the green divider',()=>{
  const observer={x:-331,z:-818,yaw:306*Math.PI/180,drive:true}
  const road=world.near(observer.x,observer.z).edges.find(e=>e.r.id===57016218&&e.a[0]===-293.94)!
  const u=(road.b[0]-road.a[0])/road.len,v=(road.b[1]-road.a[1])/road.len
  const median=(x:number,z:number)=>{
    const along=(x-road.a[0])*u+(z-road.a[1])*v,left=(x-road.a[0])*v-(z-road.a[1])*u
    return along>10&&along<134&&left>road.r.w/2&&left<13
  }
  const routes=footPaths(world,[observer.x,observer.z],120)
  for(const id of [115537716,1442414626])assert.ok(routes.some(e=>e.r.id===id))
  for(const e of routes)if(e.source==='verge'){
    for(let i=0;i<e.len;i+=2)assert.ok(!median(e.a[0]+i/e.len*(e.b[0]-e.a[0]),e.a[1]+i/e.len*(e.b[1]-e.a[1])))
  }
  const flow=new FootTraffic(world)
  flow.reset(observer)
  assert.ok(flow.people.some(w=>w.edge.r.id===115537716)&&flow.people.some(w=>w.edge.r.id===1442414626))
  for(let tick=0;tick<260;tick++){
    assert.ok(flow.people.every(w=>w.edge.zebra||!median(w.x,w.z)))
    flow.frame(observer,.08)
  }
})
