import {school18Flowers} from '../src/edu/school18Flowers.ts'
import {surveyWorld} from './surveyWorld.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import type {Area} from '../src/types.ts'
import {distance,inArea,nearest} from '../src/geography.ts'
import {gardenType,plants,festivalXY,blocksTufts} from '../src/plantingPlan.ts'

const {city,world:w}=surveyWorld
const beds=city.areas.filter(a=>gardenType(a)==='flowers')
test('all mapped beds including the two rows opposite the administration survive import',()=>{
  assert.equal(beds.length,37)
  assert.equal(new Set(beds.map(a=>a.id)).size,37)
  assert.equal(beds.filter(a=>a.id!==undefined&&a.id>=915605010&&a.id<=915605028).length,19)
  assert.equal(city.areas.filter(a=>gardenType(a)==='civic').length,2)
  assert.equal(city.areas.filter(a=>gardenType(a)==='civic'&&inArea(...festivalXY(0,32),a)).length,0)
})
test('borders follow polygons, preserve holes, and keep the same positions after streaming',()=>{
  const ring:Area={type:'flowerbed',id:42,p:[[0,0],[8,0],[8,7],[0,7]],holes:[[[1,1],[1,6],[6,6],[6,1]]]}
  const samples=plants(ring)
  assert.ok(samples.length>10)
  assert.deepEqual(plants(structuredClone(ring)),samples)
  assert.ok(samples.every(({x,z})=>inArea(x,z,ring)))
  for(const a of beds){
    const ps=plants(a)
    assert.ok(ps.length>0)
    assert.ok(ps.every(({x,z})=>inArea(x,z,a)&&w.near(x,z).areas.includes(a)))
  }
})

test('roadside tufts cannot grow through station paving or other sealed areas',()=>{
  assert.ok(blocksTufts(w.near(5714,6182).areas,5714,6182))
  for(const type of ['parking','pedestrian','square','pitch','sand']){
    const area:Area={type,p:[[0,0],[10,0],[10,10],[0,10]],holes:[[[4,4],[6,4],[6,6],[4,6]]]}
    assert.ok(blocksTufts([area],2,2),type)
    assert.ok(!blocksTufts([area],5,5),type)
    assert.ok(!blocksTufts([{...area,type:'grass'}],2,2))
  }
})

test('single middle-distance patches keep their broad side along the planted border',()=>{
  for(const a of beds){
    const edges=[a.p,...a.holes??[]].flatMap(r=>r.map((v,i)=>[v,r[(i+1)%r.length]] as const))
    for(const [i,{x,z,angle}] of plants(a).entries()){
      if(i%2)continue
      // Offset and jitter put the source edge within 77 cm. At a corner
      // either adjoining edge can have supplied this patch.
      assert.ok(edges.some(([u,v])=>{
        if(distance([x,z],nearest(x,z,u,v))>.77)return false
        const along=-Math.atan2(v[1]-u[1],v[0]-u[0])
        return Math.abs(Math.cos(along-angle))>.95
      }),String(a.id))
    }
  }
})

test('school 18 flowers line the inside of the fence, clear of the gate and the walk',()=>{
  const yard=w.city.campuses!.find(c=>c.id==='w476436546')!
  const fence=w.campus.fences.find(f=>f.id==='campus/'+yard.id+'/3')!
  assert.equal(school18Flowers.length,6)
  for(const [x,z,s] of school18Flowers){
    const margin=distance([x,z],nearest(x,z,fence.p[0],fence.p.at(-1)!))
    assert.ok(margin>.57*s&&margin<1.3)
    assert.ok(inArea(x,z,{type:'grass',p:yard.p}))
    assert.ok(!w.wall(x,z,.57*s)&&!blocksTufts(w.near(x,z).areas,x,z))
    assert.ok(w.campus.walks.every(({a,b,width})=>distance([x,z],nearest(x,z,a,b))>width/2+.89*s))
  }
})
