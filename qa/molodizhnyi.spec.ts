import test from 'node:test'
import {market} from '../src/places/scenery/almaznaPlan.ts'
import assert from 'node:assert/strict'
import {surveyWorld} from './surveyWorld.ts'
import {buildingStyle} from '../src/buildingStyle.ts'
import {Player} from '../src/motion.ts'
import {stair} from '../src/places/entrances/molodizhnyi.ts'
import {arcade,palace,supermarket,withTenisna} from '../src/places/scenery/tenisnaPlan.ts'
import type {Point} from '../src/types.ts'

const {world,city}=surveyWorld
const building=world.city.buildings.find(b=>b.id===palace)!
const at=(s:number,d:number):Point=>[2871.67+.921755*s+.387773*d,-5047.32-.387773*s+.921755*d]

test('the Tenisna hall and the three photographed houses acquire three storeys',()=>{
  const patched=withTenisna(city)
  assert.equal(patched,withTenisna(patched))
  assert.equal(patched.buildings.find(b=>b.id===arcade)?.levels,2)
  const houses=new Set([311086320,311086418,311086585])
  for(const [i,b] of city.buildings.entries()){
    if(houses.has(b.id))assert.deepEqual(patched.buildings[i],{...b,levels:3,material:'brick',roof:'hipped'})
    else if(b.id===arcade)assert.deepEqual(patched.buildings[i],{...b,material:'brick'})
    else if(b.id!==palace&&b.id!==supermarket&&b.id!==market)assert.equal(patched.buildings[i],b)
  }
  assert.equal(building.number,'42/50')
  const style=buildingStyle(building)
  assert.equal(style.levels,3)
  assert.ok(style.publicHall&&!style.domesticBalconies)
})
test('the four piers and two walls leave a walkable path to all three doors',()=>{
  const entry=world.approaches.find(a=>a.buildingId===palace)!
  assert.deepEqual(entry.steps,stair)
  for(const s of [-16.1,-10.8,-3.6,3.6,10.8,16.1])assert.ok(world.wall(...at(s,3.18),.32))
  assert.ok(world.wall(...at(0,2),.93))
  for(let s=-4;s<=4;s+=.25)assert.ok(!world.wall(...at(s,1.2),.32))
  const player=new Player(world),end=at(0,0)
  player.place({...city.places[0],p:at(0,7),target:end})
  for(let i=0;i<210;i++)player.tick(1/60,1,0,false,false,false)
  const gap=Math.hypot(player.x-end[0],player.z-end[1])
  assert.ok(gap>.31&&gap<1.1,String(gap))
  assert.ok(Math.abs(player.y-entry.floor)<.04)
  for(let i=0;i<270;i++)player.tick(1/60,-1,0,false,false,false)
  assert.ok(Math.hypot(player.x-end[0],player.z-end[1])>5)
})
