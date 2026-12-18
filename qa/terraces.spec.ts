import {test} from 'node:test'
import assert from 'node:assert/strict'
import {terraces} from '../src/terraces.ts'
import type {Point} from '../src/types.ts'

const block:Point[]=[[0,0],[0,13],[148,13],[148,0]]
const slope=(x:number)=>72-.065*x

test('keep one shell on flat sites and on buildings too short to split',()=>{
  assert.equal(terraces(block,()=>64,[]),undefined)
  assert.equal(terraces(block.map(([x,z])=>[x/4,z]),x=>70-.2*x,[]),undefined)
})
test('step long slabs without holes in the roof or seams at doors',()=>{
  for(const ring of [block,block.slice().reverse()]){
    const t=terraces(ring,slope,[[74,0]])
    assert.ok(t&&t.length>2)
    let total=0
    for(const {ring,level,joints} of t){
      const xs=ring.map(p=>p[0])
      const width=Math.max(...xs)-Math.min(...xs)
      assert.ok(width>17)
      total+=width
      for(const p of ring){
        const [x]=p
        assert.ok(Math.abs(level-slope(x))<2)
        if(joints.has(p))assert.ok(Math.abs(x-74)>2.5)
      }
    }
    assert.equal(total,148)
    assert.equal(t.flatMap(s=>[...s.joints]).length,2*(t.length-1))
  }
})

