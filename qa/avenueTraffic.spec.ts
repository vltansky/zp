import {test} from 'node:test'
import assert from 'node:assert/strict'
import {bustle,clock} from '../src/bustle.ts'
import {capacity,hits,most,Traffic,trafficHull,type Motorist} from '../src/traffic.ts'
import {packedWorld} from './packedWorld.ts'

const world=packedWorld.world
// The lights come with the payload, and queues at them shape this traffic.
assert.ok(world.signals)
const near=(t:Traffic,p:{x:number;z:number},r:number)=>t.cars.filter(c=>Math.hypot(c.x-p.x,c.z-p.z)<r).length
const dt=.05

test('the middle of Sobornyi is full of cars from the first frame and stays so',()=>{
  const t=new Traffic(world)
  for(const [x,z] of [[101,-449],[800,60],[1490,790],[2448,1407]]){
    const p={x,z,yaw:0,drive:false,belowStreet:true}
    t.reset(p)
    assert.ok(near(t,p,150)>=26,`${near(t,p,150)} cars on arrival at ${x},${z}`)
    let seen=0,n=0
    for(let i=0;i<20*70;i++){
      t.frame(p,dt)
      assert.ok(t.cars.length<=most)
      if(i>20*30&&i%20===0){seen+=near(t,p,200);n++}
    }
    assert.ok(seen/n>=32,`${(seen/n).toFixed(1)} cars within 200 m of ${x},${z}`)
  }
})

test('a driver on Sobornyi keeps meeting cars, and none appears close by',()=>{
  const t=new Traffic(world),named=(l:Motorist['lane'])=>/^(проспект )?Соборний( проспект)?$/.test(l.road.name??'')
  for(const speed of [11,17,24]){
    let lane=t.lanes.filter(l=>named(l)&&l.u>0&&l.a[0]>0).sort((a,b)=>a.a[0]-b.a[0])[0],at=0
    const p={x:lane.a[0],z:lane.a[1],yaw:0,drive:true,belowStreet:true}
    t.reset(p)
    const known=new Set(t.cars)
    let seen=0,n=0
    for(let i=0;i<20*90;i++){
      at+=speed*dt
      while(at>lane.len){at-=lane.len;lane=lane.next.find(named)??lane.next[0]}
      p.x=lane.a[0]+lane.u*at-lane.v*lane.offset;p.z=lane.a[1]+lane.v*at+lane.u*lane.offset
      p.yaw=Math.atan2(lane.u,-lane.v)
      if(bustle(world,p.x,p.z)<.9)break
      t.frame(p,dt)
      for(const c of t.cars)if(!known.has(c)){
        known.add(c)
        assert.ok(Math.hypot(c.x-p.x,c.z-p.z)>185,'a car appeared next to the player')
      }
      if(i>20*20&&i%20===0){seen+=near(t,p,150);n++}
    }
    assert.ok(n>20)
    assert.ok(seen/n>=14,`${(seen/n).toFixed(1)} cars within 150 m at ${speed} m/s`)
  }
})

test('cars clear the crossings and median turns on Sobornyi without touching',()=>{
  const t=new Traffic(world),signals=world.signals!,time=signals.time,hour=clock.hour
  try{
    // Match the light phases at the three affected views in qa/traffic.mjs.
    for(const [x,z,yaw,h,shot] of [[101.476375,-448.955029,2.266926,14,1],[576.128,-54.084,-.423328,22.3,5],[101.476375,-448.955029,2.27,21,6]]){
      const p={x,z,yaw,drive:false}
      signals.time=shot*720*.04
      clock.hour=h
      t.reset(p)
      assert.ok(t.cars.length>0)
      for(let i=0;i<720;i++){
        t.frame(p,.04)
        for(const c of t.cars){
          if(c.service)continue
          for(const d of [-1.24,0,1.24]){
            assert.ok(!t.obstacle(c.x+d*c.u,c.z+d*c.v,.969,c),`overlap on ${c.lane.road.id} at step ${i}`)
          }
        }
      }
    }
  }finally{signals.time=time;clock.hour=hour}
})

test('the dense traffic keeps moving through the junctions of the avenue',()=>{
  for(const [x,z] of [[101,-449],[1490,790],[1558,715]]){
    const t=new Traffic(world),p={x,z,yaw:0,drive:false,belowStreet:true},held=new Map<Motorist,number>()
    t.reset(p)
    for(let i=0;i<20*170;i++){
      t.frame(p,dt)
      for(const c of t.cars)held.set(c,c.speed<.15?(held.get(c)??0)+dt:0)
      // The longest red lasts 35 s. A car may miss one green, not two.
      const stuck=t.cars.filter(c=>held.get(c)!>80)
      assert.equal(stuck.length,0,`${stuck.length} cars stand still at ${stuck[0]?.x.toFixed(0)},${stuck[0]?.z.toFixed(0)}`)
    }
  }
})

test('quiet streets keep the ordinary number of cars',()=>{
  const t=new Traffic(world),p={x:5512,z:1122,yaw:0,drive:false,belowStreet:true}
  assert.equal(bustle(world,p.x,p.z),0)
  t.reset(p)
  for(let i=0;i<20*40;i++){t.frame(p,dt);assert.ok(t.cars.length<=capacity)}
})

test('checking open space once per stretch never lets a car into a wall',()=>{
  // The same traffic with every disc of every car asked in every step.
  class Careful extends Traffic{}
  Object.defineProperty(Careful.prototype,'walled',{value:()=>true})
  const p={x:1490,z:790,yaw:0,drive:false,belowStreet:true}
  const run=(t:Traffic)=>{
    if(world.signals)world.signals.time=0
    t.reset(p)
    for(let i=0;i<20*60;i++)t.frame(p,dt)
    return t.cars.map(c=>[c.seed,c.x,c.z,c.speed])
  }
  assert.deepEqual(run(new Traffic(world)),run(new Careful(world)))
})

test('through traffic leaves room for the turn from Sobornyi into Nezalezhnoi Ukrainy',()=>{
  const t=new Traffic(world),signals=world.signals!,time=signals.time,hour=clock.hour
  const p={x:145,z:-419,y:world.ground(145,-419),drive:true,yaw:133*Math.PI/180}
  try{
    signals.time=40;clock.hour=14
    t.reset(p)
    // At this phase a straight car used to pin the turning car at 21 s.
    // On the next green a bus and a car overlapped by almost a metre.
    const through=new Set<number>(),turned=new Set<number>()
    for(let tick=0;tick<2500;tick++){
      t.frame(p,.04)
      for(const c of t.cars){
        if(Math.abs(c.x-102.53)>15||Math.abs(c.z+466.86)>15)continue
        if(c.at>7){
          if(c.lane.road.id===160348220)through.add(c.seed)
          if(c.lane.road.id===32591156)turned.add(c.seed)
        }
        // Check actual body discs without querying the broad-phase grid.
        // At other light phases bumpers in this queue touch by up to 5 cm;
        // the fault this guards against was almost a metre.
        const {discs,radius}=trafficHull(c)
        for(const o of t.cars){
          if(c===o||Math.abs(c.x-o.x)>12||Math.abs(c.z-o.z)>12)continue
          for(const d of discs)assert.ok(!hits(o,c.x+d*c.u,c.z+d*c.v,radius-.06),
            `overlap between ${c.seed} and ${o.seed} at step ${tick}`)
        }
      }
    }
    assert.ok(through.size>=3&&turned.size>=2,`only ${through.size} passed and ${turned.size} turned`)
  }finally{signals.time=time;clock.hour=hour}
})

test('the Heroiv Krut median keeps its own priority when a minibus enters Sobornyi',()=>{
  const t=new Traffic(world),signals=world.signals!,time=signals.time,hour=clock.hour
  const p={x:145,z:-419,y:world.ground(145,-419),drive:true,yaw:133*Math.PI/180}
  try{
    signals.time=50;clock.hour=14
    t.reset(p)
    const held=new Map<Motorist,number>()
    let busiest=0
    for(let i=0;i<2600;i++){
      t.frame(p,.05)
      for(const c of t.cars){
        if(Math.hypot(c.x-94.19,c.z+457.39)>22)continue
        const ticks=c.speed<.15?(held.get(c)??0)+1:0
        held.set(c,ticks)
        busiest=Math.max(busiest,ticks)
      }
    }
    assert.ok(held.size>=10)
    assert.ok(busiest*.05<80,`blocked for ${busiest*.05} s`)
  }finally{signals.time=time;clock.hour=hour}
})

test('cars brake to a stop: none loses its speed within one frame',()=>{
  const signals=world.signals!,time=signals.time,hour=clock.hour,frame=1/60
  const sudden:string[]=[]
  let metres=0
  try{
    clock.hour=14
    // The avenue where lanes join, and the merges of the Sich ring.
    for(const [x,z] of [[1490,790],[2448,1407],[-2548,1083]]){
      signals.time=0
      const t=new Traffic(world),p={x,z,yaw:0,drive:false,belowStreet:true,ghost:true}
      t.reset(p)
      let before=new Map<Motorist,{metres:number;pace?:number}>()
      for(let i=0;i<60*100;i++){
        t.frame(p,frame)
        const now:typeof before=new Map()
        for(const c of t.cars){
          const old=before.get(c),pace=old&&(c.metres-old.metres)/frame
          now.set(c,{metres:c.metres,pace})
          if(!old||pace===undefined)continue
          metres+=pace*frame
          if(old.pace!==undefined&&old.pace-pace>2.5)
            sudden.push(`${old.pace.toFixed(1)} to ${pace.toFixed(1)} m/s at ${Math.round(c.x)}, ${Math.round(c.z)}`)
        }
        before=now
      }
    }
  }finally{signals.time=time;clock.hour=hour}
  // Hard contact between cars that block each other is still resolved at once.
  assert.ok(sudden.length<=5,`${sudden.length} sudden stops: ${sudden.slice(0,6).join('; ')}`)
  assert.ok(metres>45_000,`the traffic covered only ${Math.round(metres)} m`)
})
