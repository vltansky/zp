import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import type {Building,City,Road} from '../src/types.ts'
import {World,nearest,distance} from '../src/geography.ts'

const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
const world=new World(city)
test('the 5A / 7A service loop goes around the island and keeps both old junctions',()=>{
  const center:[number,number]=[171.575,-220.3]
  const drive=world.street(...center,false,true)
  assert.ok(drive.d>4.6&&drive.d<8)
  for(const p of city.roads.find(r=>r.id===130036894)!.p)assert.ok(world.street(...p,false,true).d<.01)
  for(const [id,count] of [[118587479,2],[118587482,1]]){
    const b=city.buildings.find(b=>b.id===id)!
    assert.equal(world.doors.get(b)?.length,count)
  }
})
const slab:Building={type:'apartments',number:'10',id:11,p:[[0,0],[0,12],[48,12],[48,0]],levels:5}
const lane:Road={type:'service',p:[[-3,20],[55,20]],id:99,w:3.6}
const stub:Road={type:'footway',p:[[29,-13],[29,-1.3]],id:100,w:1.8}
function small(b:Building,roads:Road[],obstacles:Building[]=[]){
  return new World({...city,buildings:[b,...obstacles],roads,items:[],details:[],areas:[],places:[],trees:undefined}).doors.get(b)
}
test('an actual footpath endpoint takes priority over a lane on the opposite wall',()=>{
  const doors=small(slab,[lane,stub])
  assert.deepEqual(doors?.map(d=>d.p),[[29,0]])
  assert.equal(small(slab,[{...stub,p:[[29,-1.3],[29,-13]]}])?.length,1)
  assert.equal(small(slab,[{...stub,p:[[5,-1.3],[29,-1.3]]}]),undefined)
})
test('a single parallel service road suggests courtyard stairs, without crossing a building',()=>{
  assert.deepEqual(small(slab,[lane])?.map(d=>d.p),[[12,12],[36,12]])
  assert.equal(small(slab,[lane],[{id:12,type:'shed',p:[[6,14],[6,16],[40,16],[40,14]]}]),undefined)
  assert.equal(small(slab,[{...lane,bridge:true}]),undefined)
  assert.equal(small(slab,[lane,{...lane,id:13,p:[[0,-8],[48,-8]]}]),undefined)
  assert.equal(small({...slab,id:138150860},[lane]),undefined)
})
test('mapped entrances outrank estimated entrances and still receive a path',()=>{
  const mapped:Building={...slab,entrances:[[28,12]]}
  const doors=small(mapped,[lane,stub])
  assert.deepEqual(doors?.map(d=>d.p),[[28,12]])
  assert.ok(doors?.[0].to&&distance(doors[0].to,[28,20])<1e-8)
})
test('all inferred door links reach their target across streaming boundaries',()=>{
  let total=0
  for(const [b,doors] of world.doors){
    for(const d of doors){
      if(!d.to)continue
      assert.ok(b.p.some((a,i)=>distance(nearest(...d.p,a,b.p[(i+1)%b.p.length]),d.p)<.02))
      assert.ok(world.street(...d.to).d<.01)
      for(const p of [d.p,d.to])assert.ok(world.near(...p).walks.includes(d))
      total++
    }
  }
  assert.ok(total>100)
})

test('a water index keeps exact ray crossings on bucket edges, holes and reversed rings',async()=>{
  const {shoreline}=await import('../src/shoreline.ts')
  const {inArea}=await import('../src/geography.ts')
  const trial={type:'water',p:[[0,-16],[8,-8],[12,0],[9,16],[0,16],[0,-16]],holes:[[[3,-4],[6,1],[3,4]]]} as City['areas'][number]
  for(const area of [trial,{...trial,p:[...trial.p].reverse()},...city.areas.filter(a=>a.type==='water'&&a.p.length>300)]){
    const hit=shoreline(area)
    for(const [x,z] of area.p.filter((_,i)=>i%Math.ceil(area.p.length/95)===0)){
      for(const dz of [0,-.001,.001])assert.equal(hit(x,z+dz),inArea(x,z+dz,area))
    }
    for(const z of [-32,-16,-8,0,1,16,32])for(const x of [0,1,4,5,9,12])assert.equal(hit(x,z),inArea(x,z,area))
  }
})

test('a mapped entrance in a shop bay keeps its original apron only',()=>{
  const building=city.buildings.find(b=>b.id===163553722)!
  const plan=world.doors.get(building)
  assert.equal(plan?.[0].source,'mapped')
  assert.equal(plan?.[0].to,undefined)
})
test('uphill windows keep their lintel above a raised sill, skipping fully buried openings',async()=>{
  const {clearSill}=await import('../src/residential.ts')
  assert.equal(clearSill(2,1.6,1.5),2)
  assert.equal(clearSill(2,1.6,1.8),2.16)
  assert.equal(clearSill(2,1.6,2.5),2.86)
  assert.equal(clearSill(2,1.6,3.1),undefined)
})

test('the service lane on Ukrainska 8 picks one side even when it ends before the slab',()=>{
  const building=city.buildings.find(b=>b.id===117530583)!
  const doors=world.doors.get(building)??[]
  assert.ok(doors.length>=3)
  for(const d of doors){
    assert.equal(d.to,undefined)
    assert.equal(d.source,'frontage')
    assert.ok(distance(d.p,nearest(...d.p,building.p[3],building.p[2]))<.01)
  }
})
test('partial service lanes can orient a panel block but cannot manufacture a path',()=>{
  const b:Building={...slab,number:undefined,material:'concrete',levels:9}
  const part:Road={...lane,p:[[0,21],[36,21]]}
  const facing=small(b,[part])
  assert.ok(facing?.length)
  assert.ok(facing.every(d=>d.source==='frontage'&&d.p[1]===12&&!d.to))
  assert.deepEqual(small({...b,p:[...b.p.slice(1),b.p[0]]},[part]),facing)
  assert.equal(small(b,[part,{...lane,id:13,p:[[0,-8],[48,-8]]}]),undefined)
  assert.equal(small(b,[{...part,bridge:true}]),undefined)
  assert.equal(small(b,[{...part,p:[[0,21],[9,21]]}]),undefined)
  assert.equal(small(b,[part],[{id:55,type:'shed',p:[[0,14],[0,16],[48,16],[48,14]]}]),undefined)
})

const elbow:Building={...slab,p:[[0,0],[0,36],[12,36],[12,12],[60,12],[60,0]]}
const inner:Road={...lane,p:[[14,20],[60,20]]}
test('the served inside of a bent apartment block gets a full accessible row in either winding',()=>{
  for(const p of [elbow.p,elbow.p.slice().reverse(),[...elbow.p.slice(3),...elbow.p.slice(0,3)]]){
    const entries=small({...elbow,p},[inner])
    assert.deepEqual(entries?.map(d=>[d.source,d.p,d.to]),[
      ['wing',[24,12],[24,20]],['wing',[48,12],[48,20]]
    ])
  }
})
test('a second opposing lane, a short stub, a deep hall or a blocked approach cannot establish a wing',()=>{
  const opposite:Road={...lane,id:108,p:[[0,-8],[60,-8]]}
  assert.equal(small(elbow,[inner,opposite]),undefined)
  assert.equal(small(elbow,[{...inner,p:[[23,20],[49,20]]}]),undefined)
  assert.equal(small(elbow,[inner],[{id:55,type:'shed',p:[[21,15],[21,17],[26,17],[26,15]]}]),undefined)
  assert.equal(small({...elbow,p:[[0,-12],[0,36],[12,36],[12,12],[60,12],[60,-12]]},[inner]),undefined)
  assert.equal(small({...elbow,entrances:[[27,0]]},[inner])?.[0].source,'mapped')
})
