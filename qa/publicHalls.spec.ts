import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World} from '../src/geography.ts'
import {buildingStyle} from '../src/buildingStyle.ts'

const w=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()))
test('the library and theatre have distinct heights, accessible landings and protected columns',()=>{
  for(const [id,levels] of [[60905925,6],[127596501,3]]){
    const b=w.city.buildings.find(b=>b.id===id)!
    assert.equal(buildingStyle(b).levels,levels)
    const a=w.approaches.find(a=>a.buildingId===id)!
    assert.ok(a)
    for(const d of [1,2,3,4,5,6,7,8]){
      const x=a.x-a.v*d,z=a.z+a.u*d
      assert.ok(!w.wall(x,z,.3))
      if(d===1)assert.ok(w.wall(x,z,.95))
      if(d===8)assert.equal(a.ground(x,z,w.height(x,z)),w.height(x,z))
    }
    if(id===127596501){
      assert.equal(a.solids.length,8)
      for(const [u,v] of a.solids)assert.ok(w.wall(a.x+a.u*u-a.v*v,a.z+a.v*u+a.u*v,.32))
    }
  }
})

test('public buildings and named museums do not inherit projecting home balconies',()=>{
  for(const id of [127570682,2090338,127596501,60905925]){
    assert.equal(buildingStyle(w.city.buildings.find(b=>b.id===id)!).publicHall,true)
  }
  assert.equal(buildingStyle(w.city.buildings.find(b=>b.id===138150860)!).publicHall,false)
})

test('the Khortytsia gallery keeps a low roof above the rising ground and a paved north entrance',async()=>{
  const b=w.city.buildings.find(b=>b.id===2090338)!
  const {levels,rise}=buildingStyle(b)
  assert.equal(levels,1)
  const heights=b.p.map(p=>w.ground(...p))
  const roof=heights.reduce((a,b)=>a+b)/heights.length+rise+.66
  assert.ok(roof>Math.max(...heights)+1.9&&roof<Math.min(...heights)+8)
  const {museumCourt}=await import('../src/civicPlan.ts')
  const {inside}=await import('../src/geography.ts')
  assert.ok(inside(-2880,-1167,museumCourt))
  assert.ok(!inside(-2876,-1202,museumCourt))
})

test('museum service windows rise with the hill instead of sinking below the grass',async()=>{
  const {museumWindow}=await import('../src/civicPlan.ts')
  for(const grade of [51.7,54.1,55.8,56.61]){
    const {base,height}=museumWindow(grade,59.3)
    assert.ok(base>=grade+.35&&height>.8&&base+height<=58.43)
  }
})

test('bus and river terminals do not receive residential balconies',()=>{
  const terminals=w.city.buildings.filter(b=>/^(автовокзал|автостанція|річковий вокзал)/iu.test(b.name??''))
  assert.ok(terminals.length>=4)
  for(const b of terminals)assert.equal(buildingStyle(b).publicHall,true,b.name)
  const station=terminals.find(b=>b.id===198779500)!
  assert.equal(buildingStyle(station).levels,1)
  // The canopy is overhead. The full approach must stay walkable.
  for(const d of [1,2,3,4,5])assert.ok(!w.wall(5612.735-.966*d,5058.11-.256*d,.32))
})

test('the bus forecourt connects the doors to the pavement without paving the side lawns',async()=>{
  const {stationApron}=await import('../src/stationApron.ts')
  for(const d of [1,8,14,23])assert.ok(stationApron(5612.735-.966*d,5058.11-.256*d))
  assert.ok(stationApron(5635,5063))
  assert.ok(stationApron(5653.62,5056.8))
  assert.ok(!stationApron(5590,5073))
  assert.ok(!stationApron(5618,5058))
})
