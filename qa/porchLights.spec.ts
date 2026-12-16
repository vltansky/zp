import test from 'node:test'
import assert from 'node:assert/strict'
import {fixture,selectPorches,limit} from '../src/porchLights.ts'

const wall={x:3,z:4,u:.6,v:.8}
const eye={x:0,y:2,z:0}
test('lamp faces out of the same wall as its mounting plate',()=>{
  const light=fixture(wall,5,2.2,.25,'globe')
  assert.equal(light.x,5.8)
  assert.equal(light.z,8.15)
  assert.equal(light.y,2.2)
  assert.deepEqual([light.nx,light.nz],[-.8,.6])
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
