import test from 'node:test'
import assert from 'node:assert/strict'
import {surveyWorld} from './surveyWorld.ts'
import {depotApproach,depotSidings,withDemokratychnaDepot} from '../src/places/scenery/demokratychnaDepot.ts'
import {distance,nearest} from '../src/geography.ts'
import {trackBed} from '../src/tramPlan.ts'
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
  assert.deepEqual(graph(world.city.roads),graph(world.city.roads.filter(r=>!ids.has(r.id)&&r.id!==depotApproach.id)))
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

test('the single depot approach crosses the westbound lanes and follows the median to the loop',()=>{
  const approach=world.city.roads.filter(r=>r.id===depotApproach.id)
  assert.equal(approach.length,1)
  const [r]=approach
  assert.deepEqual([r.type,r.tramPower,r.yard,r.gauge],['tram','no',true,1524])
  assert.deepEqual(lanesFor(approach),[])
  const loop=world.city.roads.find(t=>t.id===82379376)!
  assert.ok(loop.p.some(p=>distance(p,r.p.at(-1)!)<.01))
  for(const [i,b] of r.p.slice(1).entries()){
    const a=r.p[i],n=Math.ceil(distance(a,b)*3)
    for(let j=0;j<=n;j++){
      const x=a[0]+(b[0]-a[0])*j/n,z=a[1]+(b[1]-a[1])*j/n
      assert.ok(!world.wall(x,z,1.35)&&!world.wet(x,z),[x,z].join())
    }
  }
  for(const [x,z,bed] of [[2442,-4762,'crossing'],[2551,-4796,'open']] as const){
    const edge=world.near(x,z).edges.find(e=>e.r.id===r.id&&distance([x,z],nearest(x,z,e.a,e.b))<.75)!
    assert.ok(edge)
    assert.equal(trackBed(world,edge,x,z),bed)
  }
})
