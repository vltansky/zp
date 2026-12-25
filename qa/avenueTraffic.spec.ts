import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World} from '../src/geography.ts'
import {bustle} from '../src/bustle.ts'
import {capacity,most,Traffic,type Motorist} from '../src/traffic.ts'

const world=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()))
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
