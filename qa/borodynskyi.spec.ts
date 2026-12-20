import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import {distance, isDrive, nearest, World} from '../src/geography.ts'
import type {City, Point} from '../src/types.ts'

const city:City=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8'))
const world=new World(city)
const [left,top]=city.bounds

test('the playable map reaches the Borodinskyi market and the whole of Shchaslyva street',()=>{
  assert.ok(left<= -4650&&top<= -5270)
  assert.ok(city.terrain.x<left&&city.terrain.z<top)
  const buildings=new Map(city.buildings.map(b=>[b.id,b]))
  assert.equal(buildings.get(154157904)?.name,'Бородинський ринок')
  assert.equal(buildings.get(154154981)?.levels,9)
  assert.equal(buildings.get(725956111)?.levels,16)
  assert.equal(buildings.get(154159415)?.amenity,'school')
  for(const id of [117347689,117362576,117335821,337659353])assert.ok(buildings.has(id),String(id))
})

test('Shchaslyva is driveable across the former west edge at x -4114',()=>{
  const road=city.roads.find(r=>r.id===56227130)!
  assert.ok(isDrive(road))
  assert.ok(road.p.some(([x])=>x < -4500)&&road.p.some(([x])=>x> -4114))
  for(const [i,b] of road.p.slice(1).entries()){
    const a=road.p[i]
    const n=Math.ceil(distance(a,b)/4)
    for(let j=0;j<=n;j++){
      const p:Point=[a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n]
      assert.ok(!world.wall(...p,1)&&!world.wet(...p),p.join())
    }
  }
})

test('a driveable street serves the market north of the former edge at z -4820',()=>{
  const market=city.buildings.find(b=>b.id===154157904)!
  const c:Point=[market.p.reduce((s,p)=>s+p[0],0)/market.p.length,market.p.reduce((s,p)=>s+p[1],0)/market.p.length]
  assert.ok(c[1]< -4820)
  const gap=Math.min(...city.roads.filter(isDrive).flatMap(r=>r.p.slice(1).map((b,i)=>distance(c,nearest(...c,r.p[i],b)))))
  assert.ok(gap<90,String(gap))
})
