import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {World} from '../src/geography.ts'
import {shopDoor,shopfronts,walls} from '../src/storefronts.ts'
import type {City} from '../src/types.ts'

test('the dated bookstore at 58 has one avenue frontage and a free approach',()=>{
  const world=new World(JSON.parse(readFileSync('data/city.json','utf8')) as City)
  const building=world.city.buildings.find(b=>b.id===1317965994)!
  const avenue=walls(building).find(w=>w.a===building.p[0]&&w.end===building.p[13])!
  const list=shopfronts.get(building)?.get(avenue.a)??[]
  const books=list.filter(s=>s.name==='Книжковий клуб')
  assert.equal(books.length,1)
  const [shop]=books
  assert.ok(shop.width>7)
  assert.ok(!list.some(s=>'node' in s.source&&s.source.node===6846944493))
  const door=shopDoor(shop),u=(avenue.end[0]-avenue.a[0])/avenue.length,v=(avenue.end[1]-avenue.a[1])/avenue.length
  for(const d of [.7,1.35,2.1]){
    const x=avenue.a[0]+u*door-v*d,z=avenue.a[1]+v*door+u*d
    assert.ok(!world.wall(x,z,.32))
    assert.ok(!world.wet(x,z))
  }
})
