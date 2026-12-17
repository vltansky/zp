import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World,distance,nearest} from '../src/geography.ts'
import {clearFootway} from '../src/stopWalks.ts'
import {boardingPoint,waitingPlaces} from '../src/platformAccess.ts'
import {footPaths} from '../src/footPaths.ts'

test('every trolley mast leaves the continuous exit from a stop clear, including short connectors',()=>{
  const w=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64'))))
  const cells=[...w.cells.values()]
  const edges=[...new Set(cells.flatMap(c=>c.edges))]
  const poles=edges.flatMap(e=>e.wires?.flatMap(s=>s.poles)??[])
  const conflicts=new Set<string>()
  for(const s of cells.flatMap(c=>c.details).filter(s=>s.kind==='bus_stop')){
    const paths=footPaths(w,s.p[0],18)
    const placements=waitingPlaces(w,boardingPoint(w,s),paths,[],(x,z)=>clearFootway(w,x,z))
    for(const {step} of placements)for(let e=step.edge;e.access;e=e.access.edge){
      for(const {x,z} of poles)if(distance([x,z],nearest(x,z,e.a,e.b))<.13+.32)conflicts.add(s.id)
    }
  }
  assert.deepEqual([...conflicts],[])
  // Both sites were tied to the opposite side. Removing a pole would
  // clear the test route but also remove its supporting cross-wire.
  for(const [a,b] of [[2430.647,589.647],[877.497,-1174.409]]){
    assert.ok(poles.some(p=>p.tie&&Math.hypot(p.x-a,p.z-b)<3.5))
  }
})
