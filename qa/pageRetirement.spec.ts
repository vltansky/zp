import assert from 'node:assert/strict'
import {test} from 'node:test'
import {PageRetirement} from '../src/pageRetirement.ts'

test('retired instances share a deadline and drain once even after a turn',()=>{
  const retired=new PageRetirement()
  let clock=0
  const disposed:number[]=[]
  function add(i:number){
    retired.add({dispose(){disposed.push(i);clock+=.25}})
  }
  for(let i=0;i<10;i++)add(i)
  retired.flush(.5,()=>clock)
  assert.equal(disposed.length,2)
  add(10)
  retired.flush(Infinity,()=>clock)
  retired.flush(Infinity,()=>clock)
  assert.deepEqual(disposed,Array.from({length:11},(_,i)=>i))
})
