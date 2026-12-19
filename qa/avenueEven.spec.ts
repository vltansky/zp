import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {World} from '../src/geography.ts'
import {shopDoor,shopfronts,walls} from '../src/storefronts.ts'
import type {City} from '../src/types.ts'

test('the bakery at no. 186 occupies three arcade bays with a raised, clear approach',()=>{
  const world=new World(JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8')) as City)
  const building=world.city.buildings.find(b=>b.id===112577435)!
  const [edge,fronts]=[...shopfronts.get(building)!].find(([,list])=>list.some(s=>s.name==='ПЛЯЦКИ'))!
  const shop=fronts.find(s=>s.name==='ПЛЯЦКИ')!
  const {a,end,length}=walls(building).find(w=>w.a===edge)!
  const step=length/40
  assert.ok(Math.abs(shop.width/step-3)<.01)
  assert.ok(Math.abs(shop.center/step-29.5)<.01)
  const door=shopDoor(shop)
  assert.ok(Math.abs(door/step-28.5)<.1)
  const u=(end[0]-a[0])/length,v=(end[1]-a[1])/length
  const prev=[]
  for(const depth of [2.6,1.3,.65]){
    const x=a[0]+door*u-depth*v,z=a[1]+door*v+depth*u
    assert.ok(!world.wall(x,z,.24))
    prev.push(world.ground(x,z)-world.height(x,z))
  }
  assert.ok(prev[2]>.3&&prev[1]>prev[0],String(prev))
  for(const other of fronts.filter(s=>s!==shop))assert.ok(Math.abs(other.center-shop.center)>=(other.width+shop.width)/2)
})
