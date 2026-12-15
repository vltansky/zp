import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {World} from '../src/geography.ts'
import {buildLandmarkObstacles} from '../src/landmark-collision.ts'
import type {City} from '../src/types.ts'
const city:City=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8'))
const world=new World(city)
const blocked=buildLandmarkObstacles(city)
test('the training pitch matches the 74 m plan and admits players through the side gate',()=>{
  const at=(u:number,v:number):[number,number]=>[-161.885+.79*u-.613*v,-255.585+.613*u+.79*v]
  for(const u of [-47,0,47])for(const v of [-24,0,24]){
    assert.ok(Math.abs(world.ground(...at(u,v))-74)<.08)
    assert.ok(!blocked(...at(u,v),.32))
  }
  assert.equal(blocked(...at(0,-28),.32),true)
  assert.equal(blocked(...at(16,-28),.32),false)
  assert.equal(blocked(...at(50,0),.32),true)
})
