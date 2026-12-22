import test from 'node:test'
import assert from 'node:assert/strict'
import {streetAcoustics} from '../src/streetAcoustics.ts'
import {key} from '../src/grid.ts'
import type {World} from '../src/geography.ts'

test('street shadows follow walls across tile seams and clear when turning a corner',()=>{
  const walls=[{type:'apartments',p:[[130,-10],[140,-10],[140,10],[130,10]]}]
  const cell={edges:[],walls:[]}
  const room=streetAcoustics({near:()=>cell,cells:new Map([[key(1,0),{walls}]])} as unknown as World)
  const street=room(123,0,0)
  assert.equal(street.shadow(130,0),0)
  assert.equal(street.shadow(150,0),1)
  assert.equal(street.shadow(115,0),0)
  assert.ok(street.reflection>0)
  assert.equal(room(123,20,0).shadow(150,20),0)
  assert.equal(room(0,0,0).reflection,0)
})

test('under a deck the return is stronger than on the deck or beyond the edge',()=>{
  const cell={edges:[{a:[0,0],b:[10,0],len:10,r:{bridge:true,w:8}}]}
  const room=streetAcoustics({near:()=>cell,deck:()=>8,cells:new Map()} as unknown as World)
  assert.equal(room(5,0,0).reflection,1)
  assert.equal(room(5,0,8).reflection,0)
  assert.equal(room(5,6,0).covered,false)
})
