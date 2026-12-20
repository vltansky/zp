import assert from 'node:assert/strict'
import test from 'node:test'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World,distance} from '../src/geography.ts'
import type {City} from '../src/types.ts'

const city:City=JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString())
const world=new World(city)
// Probe on Verkhnokhortytska west of the Borodinskyi edge (x -4650).
const probe=[-4685,-2872] as const
test('Verkhnokhortytska continues past the last driveable metre without creating a new route',()=>{
  const end=city.roads.filter(r=>r.id===110229622).flatMap(r=>[r.p[0],r.p.at(-1)!]).find(([x])=>x===city.bounds[0])
  assert.deepEqual(end,[-4650,-2829.69])
  const cell=world.near(...probe)
  const road=cell.roads.find(r=>r.id===110229622&&r.p.some(([x])=>x < -4685))
  assert.ok(road)
  assert.deepEqual(road.p[0],end)
  assert.ok(!cell.edges.some(e=>e.r===road))
  assert.ok(world.wall(...probe,.3))
})

test('the Shchaslyva school and blocks once beyond the edge now have one playable owner',()=>{
  const buildings=[...world.cells.values()].flatMap(c=>c.buildings)
  for(const id of [117363617,117336308,117346693,117336309]){
    const matches=buildings.filter(b=>b.id===id)
    assert.equal(matches.length,1,String(id))
    assert.ok(world.city.buildings.some(b=>b.id===id),String(id))
    assert.ok(matches[0].p.some(([x])=>x < -4114),String(id))
  }
  assert.ok(!city.scenery!.buildings.some(b=>b.p.some(([x,z])=>x>city.bounds[0]&&z>city.bounds[1])&&city.buildings.some(c=>c.id===b.id)))
})

test('each main road cut at a map edge has a matching exterior endpoint',()=>{
  const [l,t,r,b]=city.bounds
  const types=new Set(['primary','secondary','tertiary','residential','unclassified','trunk'])
  const missing=[]
  let count=0
  for(const road of city.roads){
    if(road.bridge||!types.has(road.type))continue
    for(const p of [road.p[0],road.p.at(-1)!]){
      if(p[0]!==l&&p[0]!==r&&p[1]!==t&&p[1]!==b)continue
      count++
      if(!world.near(...p).roads.some(q=>q.id===road.id&&q!==road&&!world.city.roads.includes(q)&&
        Math.min(distance(p,q.p[0]),distance(p,q.p.at(-1)!))<.1))missing.push(road.id)
    }
  }
  assert.equal(count,159)
  assert.deepEqual(missing,[])
})

test('the Verkhnokhortytska sidewalk and surveyed canopy continue past the limit without a new collider',async()=>{
  const {pavement}=await import('../src/pavement.ts')
  const {decodeCrowns}=await import('../src/treeSurvey.ts')
  const cell=world.near(...probe)
  const bands=pavement(world,cell)
  assert.ok([...bands.walks,...bands.margins].some(s=>s.a[0]<-4666||s.b[0]<-4666))
  assert.ok(cell.outerCrowns)
  assert.ok([...decodeCrowns(cell.i,cell.j,cell.outerCrowns)].some(([x,z])=>x<-4650&&Math.hypot(x-probe[0],z-probe[1])<48))
})

test('outer peaks clear roads and closed footprints including restored school outlines',async()=>{
  const {decodeCrowns}=await import('../src/treeSurvey.ts')
  const {inside,nearest}=await import('../src/geography.ts')
  const {buildings,outlines,crowns}=city.scenery!
  const rings=[...buildings.map(b=>b.p),...outlines.map(([,p])=>p)]
  const [l,t,r,b]=city.bounds
  for(const [i,j,code] of crowns){
    const cell=world.at(i,j)
    for(const [x,z] of decodeCrowns(i,j,code)){
      assert.ok(x<l||x>r||z<t||z>b)
      for(const e of cell.outerEdges??[]){
        assert.ok(distance([x,z],nearest(x,z,e.a,e.b))>e.r.w/2+2)
      }
      assert.ok(!rings.some(p=>inside(x,z,p)))
    }
  }
})
