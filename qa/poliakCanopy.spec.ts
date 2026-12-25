import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {World,inside,nearest,distance,isDrive} from '../src/geography.ts'
import {buildLandmarkObstacles} from '../src/landmark-collision.ts'
import {beds} from '../src/aprilPlan.ts'
import type {City,Point} from '../src/types.ts'

const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
const w=new World(city)
const hit=buildLandmarkObstacles(city)
function clear(p:Point){
  const [x,z]=p
  assert.ok(!w.wall(x,z,1.35)&&!w.wet(x,z),String(p))
  for(const e of w.near(...p).edges){
    assert.ok(distance(p,nearest(x,z,e.a,e.b))>e.r.w*.5+(isDrive(e.r)?.68:.17),e.r.id+' at '+p)
  }
  assert.ok(city.items.every(i=>!['bus_stop','crossing'].includes(i.type)||distance(p,i.p)>3.58),'near platform '+p)
}

test('the western lawn frames both tower crowns from the 2012 witness position',async()=>{
  const {westTrees}=await import('../src/poliakCanopy.ts')
  const witness:Point=[18.21,-459.91]
  const towers=city.buildings.filter(b=>b.id===312042971||b.id===92417267)
  assert.equal(towers.length,2)
  assert.ok(westTrees.length>=4)
  for(const [x,z,h] of westTrees){
    const p:Point=[x,z]
    assert.ok(beds.slice(0,3).some(b=>inside(x,z,b)),String(p))
    assert.ok(hit(x,z,.09),String(p))
    clear(p)
    for(const b of towers){
      for(const q of b.p.slice(0,3)){
        assert.ok(distance(p,nearest(x,z,witness,q))>h*.26,'occluded tower '+p)
      }
    }
  }
})
