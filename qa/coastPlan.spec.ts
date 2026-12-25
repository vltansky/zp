import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World,distance,nearest} from '../src/geography.ts'
import {akvariumId,towerId} from '../src/places/scenery/coastPlan.ts'
import type {City,Point} from '../src/types.ts'

const world=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()) as City)

test('the City Mall car park is busy and every mapped aisle stays open',()=>{
  const lot=world.city.areas.find(a=>a.parking?.id===162939767)!
  const parked=new Set([...world.cells.values()].flatMap(c=>c.parked).map(c=>c.x+','+c.z))
  const cars=lot.parking!.cars.filter(([x,z])=>parked.has(x+','+z))
  assert.ok(cars.length>120&&cars.length<200)
  const aisles=world.city.roads.filter(r=>r.id>=743188738&&r.id<=743188741)
  assert.equal(aisles.length,4)
  for(const [x,z] of cars)for(const r of aisles)for(let i=1;i<r.p.length;i++){
    assert.ok(distance([x,z],nearest(x,z,r.p[i-1],r.p[i]))>3.9,String([x,z]))
  }
})

test('the coast pavilion and the bridge tower leave the road and the footway clear',()=>{
  for(const id of [akvariumId,towerId]){
    const b=world.city.buildings.find(b=>b.id===id)!
    // The tracks run overhead beside the tower.
    for(const [x,z] of b.p)for(const e of world.near(x,z).edges)if(e.r.type!=='rail'){
      assert.ok(distance([x,z],nearest(x,z,e.a,e.b))>e.r.w/2+.6,id+' '+e.r.id)
    }
  }
  // Around the river side of the first bend, between the kerb and the tower.
  const path:Point[]=[[-2210.5,667.4],[-2213.2,670.6],[-2215.6,676.2]]
  for(let i=1;i<path.length;i++)for(let t=0;t<=1;t+=.1){
    const [a,b]=[path[i-1],path[i]]
    assert.ok(!world.wall(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,.32),String([i,t]))
  }
})
