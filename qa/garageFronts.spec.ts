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

test('a deep garage between rows can open on the exposed end',()=>{
  const box:Point[]=[[0,0],[0,14],[4,14],[4,0]]
  assert.deepEqual([...garageFronts(box,(x,z)=>x<0||x>4||z>14)],[3])
  assert.equal(garageFronts(box,()=>true).size,0)
})

// Issue #25 class check, including garages in the expanded northern strip.
test('every mapped garage and garage row draws a door facade',()=>{
  const city:City=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8'))
  const world=new World(city)
  const garages=city.buildings.filter(b=>b.type==='garage'||b.type==='garages')
  assert.equal(garages.length,450)
  const blank=garages.filter(b=>!garageFronts(clockwise(b.p),(x,z,r)=>world.wall(x,z,r)).size).map(b=>b.id)
  assert.deepEqual(blank,[])
})
