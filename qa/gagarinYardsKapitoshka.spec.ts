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

test('confirmed historic college and school roofs are building volumes without synthetic perimeter fences',()=>{
  const roofs: [number,string,number,number][]=[
    [60905839,'college',3200,2150],
    [60905885,'college',3238,2229],
    [353744512,'college',5759,4130],
    [354840752,'school',4629,2945],
  ]
  for(const [id,kind,x,z] of roofs){
    const buildings=city.buildings.filter(b=>b.id===id)
    assert.equal(buildings.length,1,String(id))
    assert.equal(institutions.get(buildings[0])?.kind,kind,String(id))
    assert.ok(!city.campuses?.some(c=>c.id===`w${id}`),String(id))
    assert.ok(!world.campus.fences.some(f=>f.id.startsWith(`campus/w${id}/`)),String(id))
    assert.ok(world.wall(x,z,.32),String(id))
  }
})

test('unconfirmed ways remain campus records during the footprint correction',()=>{
  for(const id of [107799709,113220534,1389270456,1393982432]){
    assert.ok(city.campuses?.some(c=>c.id===`w${id}`),String(id))
    assert.ok(!city.buildings.some(b=>b.id===id),String(id))
  }
})
