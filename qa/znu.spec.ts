import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {World} from '../src/geography.ts'
import {buildingStyle} from '../src/buildingStyle.ts'
import {boulevardCanopy} from '../src/boulevardCanopy.ts'
import type {City} from '../src/types.ts'

const city:City=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8'))
const world=new World(city)
test('four storeys at ZNU block two leave the separate sports hall at two',()=>{
  const levels=(id:number)=>buildingStyle(city.buildings.find(b=>b.id===id)!).levels
  assert.equal(levels(60905887),4)
  assert.equal(levels(60905904),2)
})
test('both paired shafts flank a clear approach aligned to the campus footway',()=>{
  const a=world.approaches.find(a=>a.buildingId===60905887)
  assert.ok(a?.steps)
  const point=(u:number,d:number):[number,number]=>[a.x+u*a.u-d*a.v,a.z+u*a.v+d*a.u]
  assert.ok(Math.hypot(...point(0,3.02).map((v,i)=>v-[5363.58,3352.94][i]))<.15)
  for(const u of [-7.2,-6.25,-.48,.48,6.25,7.2])assert.ok(a.blocked(...point(u,1.68),.25))
  for(const u of [-3.3,3.3])for(let i=0;i<48;i++)assert.ok(!a.blocked(...point(u,.5+i*.1),.32))
  assert.equal(a.ground(...point(3.3,1),0),a.floor)
  assert.ok(a.blocked(...point(0,3),.85))
})
test('shade around the sports hall and university yard leaves paved paths clear',()=>{
  const trees=[...world.cells.values()].flatMap(c=>boulevardCanopy(world,c))
  for(const [x,z] of [[5421,3454],[5359,3356],[5483,3380],[5393,3273]]){
    const count=trees.filter(t=>Math.hypot(t.x-x,t.z-z)<24).length
    assert.ok(count>=2,JSON.stringify({x,z,count}))
  }
})

test('the philharmonic doors open onto paving all the way to the avenue sidewalk',async()=>{
  const {onFrontage}=await import('../src/frontageSurvey.ts')
  for(const [x,z] of [[-706,-1091],[-702,-1084],[-697,-1074]])assert.ok(onFrontage(x,z),String(x))
  assert.ok(!onFrontage(-729,-1108))
})

test('canopy continues beside the library, the oak grove clearing and the Kosmichna approach',()=>{
  const trees=[...world.cells.values()].flatMap(c=>boulevardCanopy(world,c))
  for(const [x,z] of [[323,1460],[4370,4868],[6034,5442]]){
    assert.ok(trees.filter(t=>Math.hypot(t.x-x,t.z-z)<24).length>=2,String(x))
  }
})
