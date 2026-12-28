import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from './sharedPayload.ts'
import {indexedPayload} from '../indexedPayload.mjs'
import {districtPayload} from '../districtPayload.mjs'
import {applyDistrict,type DistrictRows} from '../src/districtPacks.ts'
import {alleyEnds} from '../src/alleyPlan.ts'
import {pavedFronts} from '../src/storefronts.ts'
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
    outlines:digest(cells.map(c=>c.buildings.map(b=>[b.id,b.p]))),
    tenants:digest(city.buildings.map(b=>[b.id,...(pavedFronts(b)??[])])),
    alleys:digest(city.buildings.map(b=>[b.id,...(alleyEnds.get(b)??[])])),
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

test('production districts restore all street and collision geometry in reverse load order',async()=>{
  let reference!:World
  const bytes=Buffer.from(indexedPayload(cityPayload(),(w:World)=>{reference=w}),'base64')
  const files=new Map<string,Buffer>()
  const core=districtPayload(bytes,(name:string,data:Buffer)=>{
    assert.ok(data.length<1024*1024)
    files.set(name,data)
    return name
  },reference)
  assert.ok(core.length<bytes.length)
  const expected=snapshot(reference)
  const input=JSON.parse(gunzipSync(core).toString())
  assert.ok(input.buildings.filter(Array.isArray).length>0)
  // The far streets read every lamp from a file of their own, not a district.
  assert.equal(input.lamps,'lamps')
  const packed=gunzipSync(files.get('lamps')!)
  files.delete('lamps')
  const lamps=new Set([...reference.cells.values()].flatMap(c=>c.bulbs??[]))
  assert.equal(packed.length,lamps.size*2*Int32Array.BYTES_PER_ELEMENT)
  const world=await World.background(input)
  const layers=new Set<string>()
  for(const file of [...files.values()].reverse()){
    const rows:DistrictRows=JSON.parse(gunzipSync(file).toString())
    for(const [,,field,data] of rows){
      if(field==='geometry')for(const kind of Object.keys(data))layers.add(kind)
      else layers.add(field)
    }
    applyDistrict(world,rows)
  }
  for(const field of ['bulbs','trams','poles','footprints','exterior'])assert.ok(layers.has(field))
  assert.deepEqual(snapshot(world),expected)
})
