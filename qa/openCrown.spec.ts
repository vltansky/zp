import {test} from 'node:test'
import assert from 'node:assert/strict'
import {openCrown} from '../src/crownPlacement.ts'
import type {Edge} from '../src/geography.ts'

const road=(z:number)=>({a:[-50,z],b:[50,z],r:{type:'primary',w:12}}) as unknown as Edge
const open={wall:()=>false}

test('a kerbside crown opens where there is room and never shrinks',()=>{
  assert.ok(openCrown(open,[],0,0,8)>11)
  assert.equal(openCrown({wall:()=>true},[],0,0,8),8)
})

test('a crown keeps out of the middle of the carriageway and off balconies',()=>{
  // The kerb is .9 m from this stem, then 3 m.
  const tight=openCrown(open,[road(6.9)],0,0,8),free=openCrown(open,[road(9)],0,0,8)
  assert.ok(tight<free)
  for(const [z,width] of [[6.9,tight],[9,free]])assert.ok(width===8||width*.37<=z-6+2.4)
  // A wall 5 m away leaves 1.2 m for a balcony.
  const near=openCrown({wall:(_x,_z,r)=>r>5},[],0,0,9)
  assert.ok(near>9&&near*.37<=3.8)
})
