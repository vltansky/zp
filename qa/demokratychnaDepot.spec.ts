import test from 'node:test'
import assert from 'node:assert/strict'
import {surveyWorld} from './surveyWorld.ts'
import {depotSidings,withDemokratychnaDepot} from '../src/places/scenery/demokratychnaDepot.ts'
import {trackGraph} from '../src/tramTrack.ts'
import {lanesFor} from '../src/trafficLanes.ts'
import type {Road} from '../src/types.ts'

const {city,world}=surveyWorld
const ids=new Set(depotSidings.map(r=>r.id))
const yard=world.city.roads.filter(r=>ids.has(r.id))

test('the former second depot retains its hall and shed footprints without flats',()=>{
  assert.equal(withDemokratychnaDepot(world.city),world.city)
  for(const [id,height] of [[311086242,9],[1251127685,4.6]]){
    const b=world.city.buildings.find(b=>b.id===id)!
    assert.deepEqual(b.p,city.buildings.find(b=>b.id===id)!.p)
    assert.deepEqual([b.type,b.levels,b.height],['industrial',1,height])
  }
})

test('the two rows of disused sidings neither feed tram routes nor carry traffic or wires',()=>{
  assert.equal(yard.length,12)
  assert.equal(ids.size,12)
  const graph=(roads:Road[])=>trackGraph(roads).map(t=>[t.road.id,t.id,...t.next.map(n=>n.id)])
  assert.deepEqual(graph(world.city.roads),graph(world.city.roads.filter(r=>!ids.has(r.id))))
  assert.deepEqual(lanesFor(yard),[])
  for(const cell of world.cells.values())for(const tie of cell.tramTies??[]){
    for(const {at:[x,,z]} of tie.hangers)assert.ok(Math.hypot(x-2412,z+4903)>120)
  }
  for(const r of yard){
    assert.deepEqual([r.type,r.tramPower,r.yard],['tram','no',true])
    const [a,b]=r.p
    for(let i=0;i<=250;i++){
      const x=a[0]+(b[0]-a[0])*i/250,z=a[1]+(b[1]-a[1])*i/250
      assert.ok(!world.wall(x,z,.88)&&!world.wet(x,z),String(r.id))
    }
  }
})
