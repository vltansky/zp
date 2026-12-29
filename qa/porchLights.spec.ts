import {shopHour} from '../src/shopHours.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {ceilingStrip,fixture,selectPorches,limit} from '../src/porchLights.ts'

const wall={x:3,z:4,u:.6,v:.8}
const eye={x:0,y:2,z:0}
test('lamp faces out of the same wall as its mounting plate',()=>{
  const light=fixture(wall,5,2.2,.25,'globe')
  assert.equal(light.x,5.8)
  assert.equal(light.z,8.15)
  assert.equal(light.y,2.2)
  assert.deepEqual([light.nx,light.nz],[-.8,.6])
})
test('a passage strip casts down the centreline and ends at its side walls',()=>{
  const s=ceilingStrip(wall,2,7,-3)
  assert.equal(s.mount,'passage')
  assert.equal(s.halfSpan,2)
  assert.ok(Math.abs(s.x-6.6)<1e-6&&Math.abs(s.z-3.8)<1e-6)
  assert.equal(s.y,7)
  assert.equal(fixture(wall,2,7,-3,'hood').halfSpan,undefined)
})
test('the two adjacent pedestrian passages do not starve the high central road of light',()=>{
  const axis={x:0,z:0,u:1,v:0}
  const row=(x:number,h:number,r:number)=>Array.from({length:6},(_,i)=>ceilingStrip({...axis,x:x-r},r,h,1+2.6*i))
  const lamps=[...row(0,6.75,2.36),...row(-4.18,5.97,1.01),...row(4.18,5.97,1.01)]
  const here=selectPorches(lamps,{x:0,y:1.67,z:6.2})
  const inner=here.filter(s=>s.source.x===0&&s.weight>.7)
  assert.ok(inner.length>=3)
  assert.ok(here.length<=limit)
})

test('the active set fades competing lamps before eviction and ignores load order',()=>{
  const sources=Array.from({length:limit+2},(_,i)=>fixture({...wall,x:i+2,z:0,u:0,v:-1},0,2,0,'hood'))
  const forward=selectPorches(sources,eye)
  assert.deepEqual(selectPorches(sources.toReversed(),eye),forward)
  assert.equal(forward.length,limit)
  assert.equal(forward[0].weight,1)
  assert.ok(forward.at(-1)!.weight<.4)
  const tie=selectPorches([...sources.slice(0,limit),{...sources[limit-1],x:-sources[limit-1].x}],eye)
  assert.ok(tie.every(r=>r.source.x!==sources[limit-1].x||r.weight===0))
  assert.deepEqual(selectPorches(sources,{...eye,z:100}),[])
})
test('a single porch stays bright up close and fades before distant pages unload',()=>{
  const source=fixture({x:0,z:0,u:1,v:0},0,2,0,'hood')
  const weight=(x:number)=>selectPorches([source],{...eye,x})[0]?.weight??0
  assert.equal(weight(9),1)
  assert.ok(weight(42)>0&&weight(42)<1)
  assert.equal(weight(64),0)
})

test('a closed shop frees its pavement spill slot for nearby doors',()=>{
  const source={...fixture(wall,2,2,.28,'box','shop'),halfSpan:2,shopRow:3}
  const previous=shopHour.value
  try{
    shopHour.value=20
    assert.equal(selectPorches([source],eye).length,1)
    shopHour.value=22
    assert.equal(selectPorches([source],eye).length,0)
  }finally{shopHour.value=previous}
})
