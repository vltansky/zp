import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {World} from '../src/geography.ts'
import {onPaving,pavement} from '../src/pavement.ts'
import {buildLandmarkObstacles} from '../src/landmark-collision.ts'
import type {City,Point} from '../src/types.ts'

const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
const world=new World(city),blocked=buildLandmarkObstacles(city)
const point=(u:number,d:number):Point=>[1436.09+.773841*u-.63338*d,594.12+.63338*u+.773841*d]

test('the postal arcade opens onto paving along Sobornyi 186 even where footway has no subtype',()=>{
  for(const u of [6,14,51,76,98,124,141]){
    const p=point(u,1)
    const plan=pavement(world,world.near(...p))
    assert.ok(onPaving(plan.walks,...p),'grass against shop at '+u)
    assert.ok(!onPaving(plan.walks,...point(u,14.8)),'path over avenue at '+u)
  }
})
test('four column shafts guard the portico, clear passage through the middle',()=>{
  for(const u of [67.37,70.97,74.57,78.17])assert.ok(blocked(...point(u,1.48),.3))
  assert.ok(!blocked(...point(72.77,1.48),.3))
  assert.ok(!blocked(...point(70.97,3.3),.3))
})

test('the ground follows the portico landing and returns to the pavement outside the last step',()=>{
  const rise=(d:number)=>world.ground(...point(72.77,d))-world.height(...point(72.77,d))
  assert.ok(rise(.4)>.59)
  assert.ok(rise(2.85)>.08&&rise(2.85)<rise(.4))
  assert.equal(rise(4.3),0)
})
