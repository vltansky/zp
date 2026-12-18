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

test('the boulevard rows start behind the two tower fronts and preserve all mapped pathways',async()=>{
  const {avenueCanopy}=await import('../src/poliakCanopy.ts')
  const roads=city.roads.filter(r=>r.name==='Соборний проспект'&&r.p.some(([x,z])=>x>90&&x<110&&z> -470&&z< -455)&&r.p.some(([x])=>x>230))
  assert.equal(roads.length,2)
  const rows=avenueCanopy(w)
  for(const road of roads){
    const found=rows.filter(([x,z])=>road.p.some((a,i)=>i&&distance([x,z],nearest(x,z,road.p[i-1],a))<11.1))
    assert.ok(found.length>=6,String(road.id))
  }
  for(const [i,[x,z,h,d]] of rows.entries()){
    const p:Point=[x,z]
    assert.ok(h>=4.5&&d<h&&d>2.1)
    clear(p)
    assert.ok(rows.every(([u,v],k)=>k===i||distance([u,v],p)>4),'duplicate '+p)
    assert.ok(!hit(x,z,.4))
    assert.ok(!beds.some(b=>inside(x,z,b)))
  }
})
