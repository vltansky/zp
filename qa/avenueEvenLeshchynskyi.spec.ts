import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {World} from '../src/geography.ts'
import {shopDoor,shopfronts,walls} from '../src/storefronts.ts'
import type {City} from '../src/types.ts'

test('the three photographed shops at 52 occupy distinct bays on the two streets',()=>{
  const world=new World(JSON.parse(readFileSync('data/city.json','utf8')) as City)
  const building=world.city.buildings.find(b=>b.id===163935769)!
  const fronts=shopfronts.get(building)
  for(const [vertex,name] of [[0,'Jersey'],[0,'Оптика Зір'],[7,'Магазинчикъ']] as const){
    const wall=walls(building).find(w=>w.a===building.p[vertex])!
    const row=fronts?.get(wall.a)??[]
    const shops=row.filter(s=>s.name===name)
    assert.equal(shops.length,1,name)
    const door=shopDoor(shops[0])
    const u=(wall.end[0]-wall.a[0])/wall.length,v=(wall.end[1]-wall.a[1])/wall.length
    for(const d of [.8,1.4,2]){
      const x=wall.a[0]+u*door-v*d,z=wall.a[1]+v*door+u*d
      assert.ok(!world.wall(x,z,.32),name)
      assert.ok(!world.wet(x,z),name)
    }
  }
  const avenue=fronts?.get(building.p[0])??[]
  const [jersey,optics]=avenue.slice().sort((a,b)=>a.center-b.center)
  assert.ok(jersey.center+jersey.width/2<optics.center-optics.width/2)
})
