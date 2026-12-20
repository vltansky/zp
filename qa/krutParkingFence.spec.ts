import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {frontages} from '../src/enclosure-data.ts'
import {enclosures} from '../src/enclosures.ts'
import {World,distance,nearest} from '../src/geography.ts'
import type {Blocker} from '../src/street.ts'
import type {City,Point} from '../src/types.ts'

const city:City=JSON.parse(readFileSync('data/city.json','utf8'))

test('only the reported parking frontage is fenced and parked cars clear its posts',()=>{
  const lots=city.areas.filter(a=>a.parking)
  const lotsWithRails=lots.filter(a=>frontages.some(f=>f.way===a.parking!.id))
  assert.deepEqual(lotsWithRails.map(a=>a.parking!.id),[1441597770])
  const lot=lotsWithRails[0]
  const [a,b]=lot.p.slice(2)
  const rails=frontages.filter(f=>f.way===lot.parking!.id)
  assert.deepEqual(rails.map(f=>f.p),[[a,b]])
  for(const [x,z] of lot.parking!.cars)
    assert.ok(distance([x,z],nearest(x,z,a,b))>2.5)
  const drive=city.roads.find(r=>r.id===1441597769)!
  for(const [x,z] of drive.p)
    assert.ok(distance([x,z],nearest(x,z,a,b))>drive.w/2+1)
})

test('the stadium lot rail blocks the full street edge at both visible levels',()=>{
  const world=new World(city)
  const [a,b]=city.areas.find(a=>a.parking?.id===1441597770)!.p.slice(2)
  for(const lod of [0,1]){
    const blocks:Blocker[]=[]
    const group=enclosures(world,world.near(...a),lod,blocks)
    assert.ok(group.children.length)
    for(let k=0;k<=300;k++){
      const p:Point=[a[0]+k*(b[0]-a[0])/300,a[1]+k*(b[1]-a[1])/300]
      assert.ok(blocks.some(([x,z])=>distance(p,[x,z])<.23),'missing rail at '+p)
    }
  }
})
