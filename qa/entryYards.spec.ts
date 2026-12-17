import {test} from 'node:test'
import assert from 'node:assert/strict'
import {pipeRoute,railPattern,tyreSite} from '../src/entryYards.ts'

test('service drops fit the wall and avoid neighbouring canopies',()=>{
  const route=pipeRoute(20,[1,5,8,14,19],37)
  assert.ok(route.length)
  for(const x of route){
    assert.ok(x>.4&&x<19.6)
    assert.ok([1,5,8,14,19].every(a=>Math.abs(a-x)>1.35))
  }
  assert.deepEqual(route,pipeRoute(20,[19,14,8,5,1],37))
})

test('only inferred rail returns vary, both segments retain their pattern',()=>{
  assert.equal(railPattern('garden/114432041/0'),0)
  assert.equal(railPattern('return/42/1'),railPattern('return/42/1'))
  assert.equal(new Set(Array.from({length:50},(_,i)=>railPattern('return/'+i+'/1'))).size,4)
})

test('tyres stay off entrance routes, walls and road edges',()=>{
  const clear={walks:[],edges:[]}
  assert.ok(tyreSite(clear,0,0,false))
  assert.ok(!tyreSite(clear,0,0,true))
  assert.ok(!tyreSite({...clear,walks:[{p:[0,-3],to:[0,3]}]},0,0,false))
  assert.ok(!tyreSite({...clear,edges:[{a:[-3,0],b:[3,0],r:{w:3}}]},0,2,false))
})
