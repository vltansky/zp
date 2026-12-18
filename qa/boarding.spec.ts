import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {World} from '../src/geography.ts'
import {Traffic} from '../src/traffic.ts'
import {FootTraffic} from '../src/footTraffic.ts'
import type {City} from '../src/types.ts'

const read=(file:string)=>JSON.parse(readFileSync('data/'+file+'.json','utf8'))
const world=new World({...read('city'),details:read('details'),signals:read('signals'),trees:read('trees')} as City)
const cases=[
  [4126457164,-486.11253,-832.19822],
  [622289924,1204.66,446.62],
  [1054380481,1604.53,780.20],
  [13432089245,-397,-937],
  [1738581416,167.88,-382.4]
] as const

for(const [id,x,z] of cases)test('passenger enters through a stationary open door and stays with the vehicle '+id,()=>{
  const player={x,z,yaw:0,drive:false}
  const traffic:Traffic=new Traffic(world,(x,z,r)=>foot.obstacle(x,z,r+.05))
  const foot:FootTraffic=new FootTraffic(world,(x,z,r)=>traffic.obstacle(x,z,r),()=>traffic.cars)
  traffic.reset(player)
  foot.reset(player)
  const bus=traffic.cars.find(c=>c.service?.atStop===id)!
  const eligible=foot.people.filter(w=>w.stop===id&&!w.seated)
  const stages=new Set<string>()
  let seed:number|undefined,moving=0
  for(let i=0;i<340;i++){
    traffic.frame(player,.04)
    foot.frame(player,.04)
    const occupants=eligible.filter(w=>w.ride?.car===bus)
    if(!occupants.length){
      assert.equal(seed,undefined,'passenger lost while riding')
      continue
    }
    assert.equal(occupants.length,1)
    const w=occupants[0],ride=w.ride!
    seed??=w.seed
    assert.equal(w.seed,seed)
    stages.add(ride.phase)
    const dx=w.x-bus.x,dz=w.z-bus.z
    const along=dx*bus.u+dz*bus.v,side=dz*bus.u-dx*bus.v
    if(ride.phase!=='aboard'){
      assert.equal(bus.speed,0)
      assert.ok(bus.service!.door>.98)
    }
    if(ride.phase==='climb')assert.ok(Math.abs(along-(bus.service!.coach?-2.9:.55))<.055)
    if(ride.phase==='aboard'){
      assert.ok(Math.abs(side)<.18)
      assert.ok(w.y-world.ground(bus.x,bus.z)>.55)
      if(bus.speed>.1)moving++
    }
  }
  assert.deepEqual([...stages],['approach','climb','aboard'])
  assert.ok(moving>10)
  assert.ok(bus.metres>5)
})

test('a blocked approach cannot hold the doors indefinitely or teleport a passenger',()=>{
  const [id,x,z]=cases[1]
  const player={x,z,yaw:0,drive:false}
  let sign=0,barrier=Infinity
  const traffic=new Traffic(world)
  const foot=new FootTraffic(world,(x,z,r)=>traffic.obstacle(x,z,r)||(x-barrier)*sign>0,()=>traffic.cars)
  traffic.reset(player)
  foot.reset(player)
  const bus=traffic.cars.find(c=>c.service?.atStop===id)!
  for(let i=0;i<12;i++){traffic.frame(player,.04);foot.frame(player,.04)}
  const w=foot.people.find(w=>w.ride?.car===bus)!
  const {startX,startZ,endX,endZ}=w.ride!
  sign=Math.sign(endX-startX)
  barrier=(endX+startX)*.5
  let lastX=w.x,lastZ=w.z
  for(let i=0;i<180;i++){
    traffic.frame(player,.04);foot.frame(player,.04)
    assert.ok(Math.hypot(w.x-lastX,w.z-lastZ)<.075)
    assert.ok((w.x-barrier)*sign<=0)
    lastX=w.x;lastZ=w.z
  }
  assert.ok(Math.hypot(w.x-startX,w.z-startZ)<.025)
  assert.equal(w.ride,undefined)
  assert.ok(bus.metres>1)
  assert.notEqual(startZ,endZ)
})

test('a longer clear walk along the platform can reach a door near the end of the vehicle',()=>{
  const traffic=new Traffic(world)
  const flow=new FootTraffic(world,(x,z,r)=>traffic.obstacle(x,z,r),()=>traffic.cars)
  for(const id of [1748616261,1748616249,7444544802]){
    const s=[...world.cells.values()].flatMap(c=>c.details).find(s=>s.id==='stop/'+id)!
    const [a,b]=s.p[0]
    const observer={x:a+Math.cos(s.angle!)*17,z:b+Math.sin(s.angle!)*17,yaw:s.angle!,drive:false}
    traffic.reset(observer);flow.reset(observer)
    const car=traffic.cars.find(c=>c.service?.atStop===id)!
    flow.frame(observer,.04)
    assert.ok(flow.people.some(w=>w.ride?.car===car),String(id))
  }
})

test('an open door can restore its waiting rider near a pedestrian without spawning on the player',()=>{
  const observer={x:167.88,z:-382.4,yaw:.99,drive:false}
  const traffic=new Traffic(world)
  const flow=new FootTraffic(world,(x,z,r)=>traffic.obstacle(x,z,r),()=>traffic.cars)
  const id=1738581416
  traffic.reset(observer)
  const van=traffic.cars.find(c=>c.service?.atStop===id)
  assert.equal(van?.service?.line.ref,'17')
  const queue=(p=observer)=>{
    flow.reset(p)
    return flow.people.filter(w=>w.stop===id)
  }
  const [rider]=queue()
  assert.ok(rider)
  assert.ok(Math.hypot(rider.x-observer.x,rider.z-observer.z)>=3)
  assert.deepEqual(queue({...observer,x:rider.x,z:rider.z}),[])
  assert.deepEqual(queue({...observer,drive:true}),[])
  assert.equal(queue()[0].seed,rider.seed)
  van!.service!.door=0
  assert.deepEqual(queue(),[])
})
