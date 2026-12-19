import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {World,distance,nearest,inside} from '../src/geography.ts'
import {typed,sectionModule} from '../src/doorPlan.ts'
import {estimatedFloors} from '../src/residential.ts'
import type {City} from '../src/types.ts'

const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
const world=new World(city)
const homes=world.city.buildings.filter(b=>typed(world,b))

// Avenue homes of the class left without doors: hand-built or reviewed
// yards, avenue-only frontages, or no clear yard path within 20 m.
// See docs/places/type-doors.md. A change here must be checked in the views.
const exceptions=new Set([47497951,47497954,47497958,47497963,52501585,60905827,60905829,60905863,60905866,60905894,
  60905908,60905939,60905948,60908565,60908568,60908598,87150230,87150243,90815162,91461846,113511904,116446845,
  117691343,118587477,118587614,122620115,127596084,162939770,163553735,163559988,163559995,164033358,164041875,
  164356382,164367169,164367202,164367209,164425763,164425764,164425766,176074424,214177913,312042980,335996603,
  335996605,353733800,353755043,353919015,354667587,354667596,449195455,469058677,516781902,520861620,528070136,
  1343688695,1354006762,1383635459])

test('every avenue home of the class has stair doors or a named exception',()=>{
  assert.ok(homes.length>200)
  const doorless=homes.filter(b=>!world.doors.get(b)?.length).map(b=>b.id)
  assert.deepEqual(new Set(doorless),exceptions)
  assert.ok(homes.filter(b=>world.doors.get(b)?.[0].source==='type').length>=50)
})

test('type doors sit on one yard wall, at the section module, each with a clear link',()=>{
  for(const [b,doors] of world.doors){
    const row=doors.filter(d=>d.source==='type')
    if(!row.length)continue
    assert.ok(typed(world,b),`${b.id} is outside the class`)
    assert.equal(row.length,doors.length,`${b.id} mixes estimated and evidenced doors`)
    const edges=row.map(d=>b.p.findIndex((a,i)=>distance(d.p,nearest(...d.p,a,b.p[(i+1)%b.p.length]))<.03))
    assert.ok(edges.every(e=>e>=0&&e===edges[0]),`${b.id} doors leave one wall`)
    const a=b.p[edges[0]],end=b.p[(edges[0]+1)%b.p.length]
    const module=sectionModule(b.levels??estimatedFloors(b)??5)
    assert.ok(row.length<=Math.max(1,Math.round(distance(a,end)/module)),`${b.id} has more doors than sections`)
    for(const d of row){
      assert.ok(d.to&&!d.posts,`${b.id} type door without a link or with porch posts`)
      const run=distance(d.p,d.to)
      assert.ok(run>1&&run<=20,`${b.id} link ${run}`)
      const mid:[number,number]=[(d.p[0]+d.to[0])/2,(d.p[1]+d.to[1])/2]
      assert.ok(!inside(...mid,b.p),`${b.id} link runs through the house`)
      assert.ok(world.walkPlans.get(b)?.includes(d))
    }
  }
})

test('type doors are deterministic across rebuilds',()=>{
  const again=new World(JSON.parse(readFileSync('data/city.json','utf8')) as City)
  const pick=(w:World)=>[...w.doors].filter(([,d])=>d[0].source==='type').map(([b,d])=>[b.id,d.map(x=>[x.p,x.to])])
  assert.deepEqual(pick(again),pick(world))
})
