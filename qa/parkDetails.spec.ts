import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {paved} from '../src/groundGrid.ts'
import {World} from '../src/geography.ts'
import {balkaCentre,dishes,fountainAngle,radius,depth} from '../src/labourParkPlan.ts'
import {buildLandmarkObstacles} from '../src/landmark-collision.ts'
import {bay,bridgeLength,bridgePoint,cascadeLevels,catchDepth,parkFountain,terrace,tread,stepCount} from '../src/parkPlan.ts'
import type {City,Point} from '../src/types.ts'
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
test('each waterfall lands in a lower pool above the terrain, including the catch basin',()=>{
  const levels=cascadeLevels(world.height)
  assert.equal(levels.length,7)
  for(const [i,y] of levels.entries()){
    if(i>0)assert.ok(y<levels[i-1],`no drop at pool ${i}`)
    const length=i===6?catchDepth:bay
    for(let u=-8;u<=8;u+=2)for(let k=0;k<=12;k++){
      const p=terrace(u,(i-.5)*bay+.1+k*(length-.2)/12)
      assert.ok(y>world.height(...p)+.05,`pool ${i} buried at ${p}`)
      assert.ok(blocked(...p,.31),`pool ${i} walkable at ${p}`)
    }
  }
})
test('both stair routes descend without hitting a basin',()=>{
  assert.ok(stepCount>72&&tread<1)
  assert.ok(paved(515,1584))
  for(const side of [-1,1]){
    assert.ok(paved(...terrace(side*15,-bay/2-2)))
    const lip=terrace(15*side,-bay/2)
    let previous=world.ground(...lip)
    assert.ok(Math.abs(previous-world.height(...lip))<.02)
    assert.ok(previous-world.ground(...terrace(15*side,5.5*bay))>10)
    for(let i=0;i<stepCount;i++){
      const p=terrace(15*side,(i+.5)*tread-bay/2)
      assert.ok(!blocked(...p,.31))
      const y=world.ground(...p)
      assert.ok(i?previous-y>.1&&previous-y<.16:Math.abs(previous-y)<.02)
      previous=y
    }
  }
})
test('the bridge stays traversable between columns',()=>{
  for(let x=-bridgeLength/2;x<bridgeLength/2;x+=.5){
    const p=bridgePoint(x,0)
    assert.ok(!world.wet(...p)&&!blocked(...p,.31))
  }
  assert.ok(blocked(...bridgePoint(1.67,1.7),.31))
})

test('the dry fountain faces the field between the cafe and the transverse walk',()=>{
  const jump=city.places.find(p=>p.id==='balka')!
  assert.deepEqual(jump.target,balkaCentre)
  assert.equal(jump.way,36928210)
  assert.ok(!blocked(...jump.p,.32))
  const c=Math.cos(fountainAngle),s=Math.sin(fountainAngle)
  const at=(u:number,v:number):Point=>[balkaCentre[0]+u*c+v*s,balkaCentre[1]-u*s+v*c]
  for(const [u,,v] of dishes)assert.ok(blocked(...at(u,v),.31))
  for(let i=-8;i<=8;i++){
    const a=i*Math.PI/16
    const p=at(radius*Math.sin(a),-depth*Math.cos(a))
    assert.ok(blocked(...p,.31))
    assert.ok(Math.abs(world.ground(...p)-world.ground(...balkaCentre))<.08)
  }
  const rear=at(0,-depth*1.15)
  assert.ok(world.ground(...rear)>world.ground(...balkaCentre)+.8)
  for(let v=1;v<=17;v+=.5)assert.ok(!blocked(...at(0,v),.32))
})
