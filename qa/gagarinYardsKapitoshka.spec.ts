import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {World} from '../src/geography.ts'
import {institutions} from '../src/institutionPlan.ts'
import type {City} from '../src/types.ts'

const city:City=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8'))
const world=new World(city)

test('the kindergarten roof at Novytskoho 4-A is one solid footprint without a fence around its walls',()=>{
  const buildings=city.buildings.filter(b=>b.id===112577446)
  assert.equal(buildings.length,1)
  assert.equal(city.campuses?.some(c=>c.id==='w112577446'),false)
  assert.equal(world.campus.fences.some(f=>f.id.startsWith('campus/w112577446/')),false)
  const [building]=buildings
  assert.equal(building.levels,2)
  assert.equal(institutions.get(building)?.kind,'kindergarten')
  assert.match(building.name??'',/Капітошка/)
  assert.equal(world.wall(1870,810,.32),true)
  assert.equal(world.wall(1891,823,.32),false)
  assert.equal(world.wall(1850,808,.32),false)
})
