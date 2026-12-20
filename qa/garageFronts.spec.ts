import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {garageFronts} from '../src/garageFronts.ts'
import {clockwise} from '../src/storefronts.ts'
import {World} from '../src/geography.ts'
import type {City,Point} from '../src/types.ts'

test('a 2.1 m steel box opens on its narrow end',()=>{
  const box:Point[]=[[0,0],[0,5.5],[2.1,5.5],[2.1,0]]
  const [edge]=[...garageFronts(box)]
  const [a,b]=[box[edge],box[(edge+1)%4]]
  assert.ok(Math.abs(Math.hypot(b[0]-a[0],b[1]-a[1])-2.1)<1e-9)
})

test('a row deeper than its straight sides still opens on the longest one',()=>{
  const bent:Point[]=[[0,0],[0,16],[6,16],[6,22],[14,22],[14,10],[18,10],[18,0]]
  assert.ok([...garageFronts(bent)].includes(7))
})

// Issue #25 class check: 8 of 407 mapped garages (seven steel boxes and a bent
// row) drew blank walls. Every garage in the city now shows at least one door.
test('every mapped garage and garage row draws a door facade',()=>{
  const city:City=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8'))
  const world=new World(city)
  const garages=city.buildings.filter(b=>b.type==='garage'||b.type==='garages')
  assert.ok(garages.length>400,`garages ${garages.length}`)
  const blank=garages.filter(b=>!garageFronts(clockwise(b.p),(x,z,r)=>world.wall(x,z,r)).size).map(b=>b.id)
  assert.deepEqual(blank,[])
})
