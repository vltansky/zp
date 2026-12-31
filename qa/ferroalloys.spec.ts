import test from 'node:test'
import assert from 'node:assert/strict'
import {packedWorld} from './packedWorld.ts'
import {distance,nearest} from '../src/geography.ts'
import {frame} from '../src/mapDetail.ts'
import {skyline,walk,avenue,zebra} from '../src/places/scenery/ferroPlan.ts'

const {world}=packedWorld
test('Diahonalna avenue runs from one dashed crossing through the gap between two blue shelters',()=>{
  const marks=world.near(...zebra).crossings.filter(c=>distance(c.center,zebra)<4)
  assert.equal(marks.length,1)
  assert.equal(marks[0].id,walk)
  assert.equal(marks[0].paint,'dashes')
  assert.equal(marks[0].signs,false)
  assert.ok(distance(marks[0].center,zebra)<.1)
  const shelters=world.city.details!.filter(s=>s.material==='blue_frame')
  assert.equal(shelters.length,2)
  for(const s of shelters){
    const at=frame(s)
    assert.ok(distance(at(0,1),zebra)<distance(at(0,-1),zebra))
    assert.ok(world.wall(...at(1.93,-.59),.19))
    assert.ok(!world.wall(...at(0,.74),.3))
  }
  for(const u of [-3.36,3.36])for(let i=4;i<135;i+=.5){
    const p=avenue(u,i)
    assert.ok(!world.wall(...p,.32),p.toString())
  }
})

test('one outward facing factory silhouette beyond the avenue, clear of the rail lines',()=>{
  const hits=world.city.buildings.filter(b=>b.id===skyline)
  assert.equal(hits.length,1)
  const {p}=hits[0]
  assert.ok(distance(p[0],zebra)<distance(p[3],zebra))
  assert.ok(world.wall(...avenue(0,179),.31))
  for(const [x,z] of p){
    for(const {a,b,r} of world.near(x,z).edges){
      if(r.type==='rail')assert.ok(distance([x,z],nearest(x,z,a,b))>r.w/2+.65,String(r.id))
    }
    const adjacent=world.city.buildings.filter(o=>o.id!==skyline&&o.p.some(a=>distance(a,[x,z])<3))
    assert.equal(adjacent.length,0)
  }
})

test('the centre bed has lamps and low shrubs, with no planting on either walkway',async()=>{
  const {parkWalks}=await import('../src/parkWalks.ts')
  const cells=new Set([10,60,120].map(t=>world.near(...avenue(0,t))))
  const fixtures=[...cells].flatMap(c=>parkWalks(world,c))
  for(let t=13;t<129;t+=20){
    assert.equal(fixtures.filter(f=>f.kind==='lamp'&&distance([f.x,f.z],avenue(0,t))<.1).length,1)
  }
  for(const u of [-3.36,3.36])for(let t=9;t<129;t++){
    assert.ok(!fixtures.some(f=>distance([f.x,f.z],avenue(u,t))<1.65))
  }
})
