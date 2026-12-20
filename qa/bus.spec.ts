import {shuttleMotion} from '../src/shuttleBody.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Traffic} from '../src/traffic.ts'
import {World} from '../src/geography.ts'
const read=(k:string)=>JSON.parse(readFileSync('data/'+k+'.json','utf8'))
const world=new World({...read('city'),details:read('details'),signals:read('signals')})
const p={x:-486.11253,z:-832.19822,drive:false,yaw:0}

test('a right-side bus at Metalurhiv dwells, closes the doors and leaves without clipping the platform',()=>{
  const t=new Traffic(world)
  t.reset(p)
  const bus=t.cars.find(c=>c.service?.atStop===4126457164)
  assert.ok(bus,'missing service at Baburka boarding point')
  assert.equal(bus.speed,0)
  assert.ok(t.obstacle(bus.x+bus.u*3.45,bus.z+bus.v*3.45,.18))
  assert.equal(t.obstacle(p.x,p.z,.34),false)
  t.cars=[bus]
  for(let i=0;i<400;i++){
    t.frame(p,.04)
    if(bus.service!.door>0)assert.equal(bus.speed,0)
    assert.ok(!world.wall(bus.x,bus.z,1.15))
  }
  assert.ok(bus.metres>12)
  assert.equal(bus.service!.door,0)
})

test('a second service can reach the same platform from upstream in rain and depart with the door shut',()=>{
  const t=new Traffic(world)
  const stop=t.buses.starts.find(b=>b.id===4126457164)!
  const service=t.buses.dispatch(stop,2,false)
  const start=t.buses.upstream(stop,service,222)
  assert.ok(start)
  t.reset(p)
  t.cars=[]
  let reached=false,left=false
  for(let tick=0;tick<2250;tick++){
    t.frame(p,.04,true)
    for(const car of t.cars){
      const s=car.service
      if(!s)continue
      if(s.door>0)assert.equal(car.speed,0)
      if(s.atStop===stop.id&&s.door>.98)reached=true
      if(s.last===stop.id&&car.speed>2)left=true
    }
    if(left)break
  }
  assert.ok(reached&&left,'a waiting pedestrian never sees a second vehicle')
})

test('every numbered service is backed by a stop member and every approach faces the boarding side',()=>{
  const t=new Traffic(world)
  const nodes=new Map([...world.cells.values()].flatMap(c=>c.details.filter(s=>s.kind==='bus_stop').map(s=>[Number(s.id.slice(5)),s] as const)))
  const berths=[...t.buses.stops.values()].flat()
  assert.ok(berths.length>=90)
  assert.equal(t.buses.served.size,berths.filter(b=>b.lines.length).length)
  for(const berth of berths)assert.equal(t.buses.served.get(berth.id),berth.lines.length?berth:undefined)
  for(const b of berths){
    const {lane:l,id}=b
    const [x,z]=nodes.get(id)!.p[0]
    assert.ok((z-l.a[1])*l.u-(x-l.a[0])*l.v>=l.road.w/2)
    for(const line of b.lines){
      assert.ok(line.roads.has(l.road.id))
      if(line.stops.length)assert.ok(line.nodes.has(id))
    }
  }
})

test('the Metalurhiv rank has a coach between two departing white minibuses',()=>{
  const t=new Traffic(world)
  t.reset(p)
  const rank=t.cars.filter(c=>c.service?.atStop===4126457164).sort((a,b)=>a.at-b.at)
  assert.deepEqual(rank.map(c=>c.service!.coach),[false,true,false])
  assert.deepEqual(rank.map(c=>c.service!.line.stops.length?c.service!.line.ref:''),['','87',''])
  const fleet=()=>[rank[0],rank[2]].map(c=>shuttleMotion(c.seed,c.service!.door,c.service!.shuttle).ruta)
  assert.deepEqual(fleet(),[false,false],'white Sprinters in frame 190')
  for(const van of [rank[0],rank[2]]){
    const spacing=Math.abs(van.at-rank[1].at)
    assert.ok(spacing>8&&spacing<8.5,"rank spacing "+spacing)
  }
  for(let i=0;i<380;i++)t.frame(p,.04)
  assert.ok(rank.every(c=>c.metres>4))
  assert.deepEqual(fleet(),[false,false],'keep each van after departure')
})

test('traffic includes moving full-size buses between stops near home and on Sobornyi',()=>{
  for(const [x,z] of [[34,-164],[101,-449]]){
    const t=new Traffic(world)
    const player={x,z,drive:true,yaw:5.385}
    t.reset(player)
    const bus=t.cars.find(c=>c.service?.coach&&c.speed>0&&Math.hypot(c.x-x,c.z-z)<175)
    assert.ok(bus)
    for(let i=0;i<50;i++)t.frame(player,.04)
    assert.ok(bus.metres>1)
    assert.ok(t.obstacle(bus.x,bus.z,.32))
  }
})
