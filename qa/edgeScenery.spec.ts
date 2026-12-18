import assert from 'node:assert/strict'
import test from 'node:test'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World,distance} from '../src/geography.ts'
import type {City} from '../src/types.ts'

const city:City=JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString())
const world=new World(city)
test('Dudykina continues past the last driveable metre without creating a new route',()=>{
  const end=city.roads.find(r=>r.id===117329710)!.p.at(-1)!
  assert.deepEqual(end,[-4114,-2688.77])
  const cell=world.near(-4150,-2660)
  const road=cell.roads.find(r=>r.id===117329710&&r.p.some(([x])=>x < -4150))
  assert.ok(road)
  assert.deepEqual(road.p[0],end)
  assert.ok(!cell.edges.some(e=>e.r===road))
  assert.ok(world.wall(-4150,-2660,.3))
})

test('the school and outer blocks have one render owner and leave map indexes unchanged',()=>{
  const buildings=[...world.cells.values()].flatMap(c=>c.buildings)
  for(const id of [117363617,117336308,117346693,117336309]){
    const matches=buildings.filter(b=>b.id===id)
    assert.equal(matches.length,1,String(id))
    assert.ok(matches[0].p.some(([x])=>x < -4114),String(id))
  }
  assert.ok(!world.city.buildings.some(b=>b.id===117336309))
  assert.ok(world.city.buildings.find(b=>b.id===117363617)!.p.every(([x])=>x>=-4114))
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
  assert.equal(count,175)
  assert.deepEqual(missing,[])
})

test('the Dudykina sidewalk and surveyed canopy continue past the limit without a new collider',async()=>{
  const {pavement}=await import('../src/pavement.ts')
  const {decodeCrowns}=await import('../src/treeSurvey.ts')
  const cell=world.near(-4150,-2660)
  const bands=pavement(world,cell)
  assert.ok([...bands.walks,...bands.margins].some(s=>s.a[0]<-4130||s.b[0]<-4130))
  assert.ok(cell.outerCrowns)
  assert.ok([...decodeCrowns(cell.i,cell.j,cell.outerCrowns)].some(([x,z])=>x<-4114&&Math.hypot(x+4150,z+2660)<48))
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
