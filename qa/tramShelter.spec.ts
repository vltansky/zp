import {packedWorld} from './packedWorld.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {distance,nearest,isRail} from '../src/geography.ts'
import {detailBlocked,frame} from '../src/mapDetail.ts'
import {underCanopy} from '../src/platforms.ts'

const {city,world}=packedWorld

test('Park Peremohy has its own tram shelter with a clear approach and rail clearance',()=>{
  const stop=world.near(2926.63,2120.23).details.find(d=>d.id==='tram-platform/628637947')
  assert.ok(stop)
  assert.equal(stop.kind,'shelter')
  assert.equal(stop.estimated,true)
  assert.equal(city.items.find((p:{node:number})=>p.node===4788872121)?.type,'bus_stop')
  const at=frame(stop)
  for(const u of [-2.21,2.21])for(const v of [-.95,.95]){
    const p=at(u,v)
    assert.ok(underCanopy(stop,...p))
    assert.ok(world.near(...p).edges.every(e=>!isRail(e.r)||distance(nearest(...p,e.a,e.b),p)>e.r.w/2))
  }
  for(const u of [-1.93,1.93])assert.ok(world.wall(...at(u,-.59),.1))
  const [x,z]=at(0,1.12)
  for(let n=0;n<=10;n++){
    const u=2923.45+(x-2923.45)*n/10,v=2116.18+(z-2116.18)*n/10
    assert.ok(!detailBlocked(stop,u,v,.32)&&!world.wall(u,v,.32))
  }
})

test('the rolling-mill shelter faces the northbound rails with a walk-in front and three solid walls',()=>{
  const stop=world.near(4964,-3127).details.find(d=>d.id==='tram-platform/2098298410')
  assert.ok(stop)
  assert.equal(stop.kind,'shelter')
  assert.equal(stop.material,'corrugated_metal')
  const at=frame(stop)
  const rail=(u:number,v:number)=>{
    const p=at(u,v)
    return Math.min(...world.near(...p).edges.filter(e=>isRail(e.r)).map(e=>distance(nearest(...p,e.a,e.b),p)))
  }
  assert.ok(rail(0,1)<rail(0,0)-.95)
  for(const side of [-1,1]){
    for(let i=0;i<=16;i++)assert.ok(world.wall(...at(side*2.11,-.77+i*.1),.28))
    assert.ok(rail(side*2.21,1.04)>2)
  }
  for(let i=0;i<=40;i++)assert.ok(world.wall(...at(-2+i*.1,-.8),.28))
  assert.ok(underCanopy(stop,...at(0,.62)))
  for(let i=0;i<=10;i++)assert.ok(!world.wall(...at(0,.32+i*.3),.32))
})
