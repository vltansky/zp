import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {indexedPayload} from '../indexedPayload.mjs'
import {World} from '../src/geography.ts'
import {avenueLayout} from '../src/avenueLayout.ts'
import {institutions} from '../src/institutionPlan.ts'

const digest=(x:unknown)=>createHash('sha256').update(JSON.stringify(x)).digest('hex')

// Compare each layer separately, without retaining two complete cities in CI.
function snapshot(w:World){
  const {city,campus}=w,cells=[...w.cells.values()]
  const joints=new Map<object,number>()
  for(const c of cells)for(const e of c.edges)for(const span of e.wires??[])for(const p of span.poles){
    if(p.tie)joints.set(p.tie.mid,(joints.get(p.tie.mid)??0)+1)
  }
  for(const [b,doors] of w.doors)assert.ok(w.walkPlans.get(b)===doors)
  return {
    campus:digest([city.roads,campus,city.buildings.map(b=>{
      const i=institutions.get(b)
      if(i?.campus)assert.ok(city.campuses?.includes(i.campus))
      return i&&[b.id,i.kind,i.main,i.number,i.name,i.campus?.id,i.front]
    })]),
    cells:digest(cells.map(c=>[c.i,c.j])),
    entrances:digest(w.approaches),
    doors:digest(city.buildings.map(b=>[w.doors.get(b),w.walkPlans.get(b)])),
    walks:digest(cells.map(c=>c.walks)),
    walls:digest(cells.map(c=>c.walls.map(b=>b.id))),
    collision:digest(city.buildings.map(({p:[[x,z]]})=>w.wall(x+.8,z+.8,.35))),
    details:digest(cells.map(c=>[c.solids,c.details])),
    parking:digest(cells.map(c=>c.parked)),
    furniture:digest([...avenueLayout(w)]),
    bridges:digest(city.roads.map(r=>[w.bridges.get(r),w.deckProfiles.get(r)])),
    rail:digest(cells.map(c=>c.railEdges?.map(e=>w.railHeight(e,.5)))),
    wires:digest(cells.map(c=>c.edges.filter(e=>e.wires).map(e=>e.wires))),
    joints:digest([...joints.values()]),
    trams:digest(cells.map(c=>c.tramTies)),
    bulbs:digest(cells.map(c=>c.bulbs))
  }
}

test('production survey restores static geography and collision even before tree packs arrive',async()=>{
  let expected:ReturnType<typeof snapshot>|undefined
  const encoded=indexedPayload(cityPayload(),(w:World)=>{expected=snapshot(w)})
  const bytes=Buffer.from(encoded,'base64')
  assert.ok(bytes.length<8*1024*1024)
  const input=JSON.parse(gunzipSync(bytes).toString())
  input.trees.pages=[]
  input.trees.woodland=[]
  input.trees.gardens=[]
  assert.deepEqual(snapshot(await World.background(input)),expected)
})
