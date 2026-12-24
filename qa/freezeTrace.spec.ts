import assert from 'node:assert/strict'
import test from 'node:test'
import {longGaps} from './freezeTrace.mjs'

const profile=(id:string,tid:number,name:string)=>[
  {name:'Profile',pid:1,tid,id,args:{data:{startTime:1000}}},
  // Chrome's sampler thread writes the chunks of every profile.
  {name:'ProfileChunk',pid:1,tid:9,id,args:{data:{cpuProfile:{nodes:[{id:1,callFrame:{functionName:name}}],samples:[1,1]},timeDeltas:[10_000,10_000]}}}
]

test('a long gap names main thread work, not what a worker did meanwhile',()=>{
  const events=[{name:'freeze-origin',pid:1,tid:2,ts:1000},...profile('0x1',2,'drive'),...profile('0x2',3,'simplify')]
  const [gap]=longGaps({frames:[{at:0,gap:60,work:60,scopes:{}}]},50,events)
  assert.deepEqual(gap.samples,['drive 20'])
})
