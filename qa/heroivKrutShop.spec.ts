import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import {eraItems} from '../src/eraShops.ts'
import {World} from '../src/geography.ts'
import {shopDoor,shopfronts,walls} from '../src/storefronts.ts'
import type {City} from '../src/types.ts'

const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
const world=new World(city)
// The world corrects some outlines, so the wall vertices refer to its rings.
const additions=eraItems([],world.city.buildings).filter(i=>i.type==='shop'&&i.node===undefined)

test('every reconstructed shop without a map pin resolves to exactly one frontage',()=>{
  const fronts=world.city.buildings.flatMap(b=>[...shopfronts.get(b)?.values()??[]].flat())
  for(const item of additions){
    const matches=fronts.filter(s=>s.name===item.name&&!('id' in s.source)&&s.source.type==='shop'&&
      s.source.p[0]===item.p[0]&&s.source.p[1]===item.p[1])
    assert.equal(matches.length,1,item.name)
  }
})

test('Heroiv Krut 5 has a single generic shop facing the street with a clear approach',()=>{
  const b=world.city.buildings.find(b=>b.id===312042783)!
  const wall=walls(b).find(w=>w.a===b.p[1]&&w.end===b.p[0])!
  const shops=shopfronts.get(b)!
  assert.equal(shops.size,1)
  const list=shops.get(wall.a)!
  assert.deepEqual(list.map(s=>s.name),['Магазин'])
  const door=shopDoor(list[0]),u=(wall.end[0]-wall.a[0])/wall.length,v=(wall.end[1]-wall.a[1])/wall.length
  for(const d of [.7,1.35,2.1]){
    const x=wall.a[0]+u*door-v*d,z=wall.a[1]+v*door+u*d
    assert.ok(!world.wall(x,z,.32)&&!world.wet(x,z))
  }
})
