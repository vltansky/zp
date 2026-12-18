import assert from 'node:assert/strict'
import {test} from 'node:test'
import {buildingStyle} from '../src/buildingStyle.ts'
import type {Building} from '../src/types.ts'

const shop:Building={id:300802201,type:'yes',p:[],shop:'supermarket',name:'АТБ-Маркет'}
test('the round supermarket and other standalone shops avoid apartment rows',()=>{
  const ring=buildingStyle(shop)
  assert.equal(ring.levels,1)
  assert.ok(ring.rise>4)
  assert.equal(buildingStyle({...shop,id:112577430}).levels,1)
  assert.equal(buildingStyle({...shop,id:200,type:'retail',levels:1}).levels,1)
  assert.equal(buildingStyle({...shop,id:220,type:'apartments',levels:5}).levels,5)
  assert.equal(buildingStyle({...shop,id:221,levels:2}).levels,2)
})
