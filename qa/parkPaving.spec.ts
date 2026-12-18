import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World,inArea,distance,nearest} from '../src/geography.ts'
import {parkPockets,unionLawns} from '../src/parkPaving.ts'
import {insideGardenBed} from '../src/civicGardenPlan.ts'

const w=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64'))))
const points=[...w.cells.values()].flatMap(c=>parkPockets(w,c))
test('a pedestrian overlay leaves measured crowns in the garden beside the trade union square',()=>{
  const garden=points.filter(([x,z])=>Math.hypot(x-2450,z-939)<65)
  assert.equal(garden.length,8)
  assert.equal(new Set(garden.map(p=>p.join())).size,8)
  assert.ok(points.some(([x,z])=>x===-2140.25&&z===-2978.25))
  for(const [x,z] of points){
    const c=w.near(x,z)
    assert.ok(!insideGardenBed(x,z)&&!w.wall(x,z,1)&&!w.wet(x,z))
    assert.ok(c.edges.every(e=>distance([x,z],nearest(x,z,e.a,e.b))>e.r.w/2+1.25))
    assert.ok(parkPockets(w,c).some(p=>p[0]===x&&p[1]===z))
  }
})

test('the park lawn stops before the car park and keeps the island crossing the page boundary',()=>{
  assert.ok(unionLawns(w.near(2402,949)))
  assert.ok(unionLawns(w.near(2472,942)))
  assert.equal(unionLawns(w.near(2100,1250)),undefined)
})

test('both shaded flanks and the street strip leave the through paths and parking clear',async()=>{
  const {unionTrees}=await import('../src/unionTrees.ts')
  const trees=[...w.cells.values()].flatMap(c=>unionTrees(w,c))
  assert.ok(trees.length>=24)
  for(const [x,z] of trees){
    const c=w.near(x,z)
    assert.ok(unionTrees(w,c).some(t=>t[0]===x&&t[1]===z))
    assert.ok(!c.areas.some(a=>a.type==='parking'&&inArea(x,z,a)))
    assert.ok(!insideGardenBed(x,z)&&!w.wall(x,z,3)&&!w.wet(x,z))
    assert.ok(c.edges.every(e=>distance([x,z],nearest(x,z,e.a,e.b))>e.r.w/2+1.4))
    for(const [u,v] of trees)if(x!==u||v!==z)assert.ok(Math.hypot(x-u,z-v)>4.8)
  }
})

test('street verge paint follows both owners across the 1024 m texture seam',async()=>{
  const {hasUnionVerge}=await import('../src/unionTrees.ts')
  assert.ok(hasUnionVerge(w.near(2347,1016)))
  assert.ok(hasUnionVerge(w.near(2362,1031)))
  assert.ok(!hasUnionVerge(w.near(2450,939)))
})
