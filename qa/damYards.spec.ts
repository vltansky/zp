import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import {entrances} from '../src/entrances.ts'
import type {Building,Point} from '../src/types.ts'

const {buildings}=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8')) as {buildings:Building[]}

test('the two courtyard annexes flank the existing stepped entrance',()=>{
  const [porch]=entrances(buildings.filter(b=>b.id===162960849),()=>50)
  assert.ok(porch,'the drawn entrance needs a physical approach')
  const at=(u:number,d:number):Point=>[porch.x+porch.u*u-porch.v*d,porch.z+porch.v*u+porch.u*d]
  for(const u of [-3,3]){
    assert.ok(porch.blocked(...at(u,.7),.3))
    assert.ok(!porch.blocked(...at(u,2),.3))
  }
  for(const d of [.4,.92,1.26,1.65])assert.ok(!porch.blocked(...at(0,d),.3))
  assert.ok(porch.blocked(...at(0,.4),.9))
  for(const [d,h] of [[.4,50.42],[.92,50.27],[1.26,50.12],[1.65,50]]){
    assert.ok(Math.abs(porch.ground(...at(0,d),50)-h)<.001)
  }
})
