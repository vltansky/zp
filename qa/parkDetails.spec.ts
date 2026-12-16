import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {World} from '../src/geography.ts'
import {buildLandmarkObstacles,fountainAngle} from '../src/landmark-collision.ts'
import {bay,bridgeLength,bridgePoint,parkFountain,terrace,tread} from '../src/parkPlan.ts'
import type {City} from '../src/types.ts'
const city:City=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8'))
const world=new World(city),blocked=buildLandmarkObstacles(city)
test('six pools and two pond jets replace exactly eight generic fountains',()=>{
  const fountains=city.items.filter(o=>o.type==='fountain')
  const jets=fountains.filter(o=>parkFountain(...o.p)==='pond')
  assert.equal(jets.length,2)
  for(const jet of jets)assert.ok(world.wet(...jet.p)&&blocked(...jet.p,.31))
  const pools=fountains.filter(o=>parkFountain(...o.p)==='cascade')
  assert.equal(pools.length,6)
  for(const pool of pools)assert.ok(blocked(...pool.p,.31))
})
test('both stair routes descend without hitting a basin',()=>{
  for(const side of [-1,1]){
    let previous=Infinity
    for(let i=0;i<72;i++){
      const p=terrace(15*side,(i+.5)*tread-bay/2)
      assert.ok(!blocked(...p,.31))
      const y=world.ground(...p)
      assert.ok(previous>y&&(!i||previous-y<.2))
      previous=y
    }
  }
})
test('the bridge stays traversable between columns and the basin has an entrance',()=>{
  for(let x=-bridgeLength/2;x<bridgeLength/2;x+=.5){
    const p=bridgePoint(x,0)
    assert.ok(!world.wet(...p)&&!blocked(...p,.31))
  }
  assert.ok(blocked(...bridgePoint(1.67,1.7),.31))
  for(const a of [0,.9]){
    const u=7.82*Math.sin(a),v=6.86*Math.cos(a)
    assert.equal(blocked(376+u*Math.cos(fountainAngle)+v*Math.sin(fountainAngle),
      923-u*Math.sin(fountainAngle)+v*Math.cos(fountainAngle),.31),a!==0)
  }
})
