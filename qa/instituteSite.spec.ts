import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {inside,World} from '../src/geography.ts'
import {civicLabels} from '../src/schoolSites.ts'
import type {City,Point} from '../src/types.ts'

const city:City=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8'))
const world=new World(city)
const campus=city.campuses!.find(c=>c.id==='w996855988')!
const place=city.places.find(p=>p.id==='zieit')!
const building=city.buildings.find(b=>b.id===place.way)!
const entry=world.approaches.find(a=>a.buildingId===building.id)!

test('the 16-Б building and its arrival belong to the mapped college campus',()=>{
  const east=(lon:number)=>(lon-35.11)*74800
  const south=(lat:number)=>(47.85-lat)*111180
  // Independent anchors from the OSM address and campus ways.
  assert.ok(building.p.some(([x,z])=>Math.hypot(x-east(35.0677452),z-south(47.8717426))<.02))
  assert.ok(building.p.every(p=>inside(...p,campus.p)))
  assert.ok(inside(...place.p,campus.p),'arrival is outside the college grounds')
  assert.ok(!world.wall(...place.p,.32),'arrival intersects a solid object')
})

test('the portico faces the southeast court along the arrival sightline',()=>{
  assert.ok(entry.u>.8&&entry.v<-.58,'portico faces the wrong side of the building')
  assert.ok(Math.hypot(place.target![0]-entry.x,place.target![1]-entry.z)<.35)
  const approach=(d:number):Point=>[entry.x-entry.v*d,entry.z+entry.u*d]
  for(let d=1;d<20;d+=.25){
    const p=approach(d)
    assert.ok(inside(...p,campus.p))
    assert.ok(!world.wall(...p,.32),'central approach is blocked at '+d)
  }
})

test('mapped educational landmarks arrive within their matched campuses',()=>{
  const sites=city.campuses!.filter(c=>['school','college','university'].includes(c.type))
  const buildings=new Map(city.buildings.map(b=>[b.id,b]))
  for(const destination of city.places){
    const outline=buildings.get(destination.way!)?.p
    if(!outline)continue
    const matches=sites.filter(site=>outline.filter(point=>inside(...point,site.p)).length>=outline.length/2)
    if(matches.length)assert.ok(matches.some(site=>inside(...destination.p,site.p)),destination.id)
  }
})

test('the institute label resolves to 16-Б inside its campus',()=>{
  const label=civicLabels(city).find(([,name])=>name===place.name)
  assert.equal(building.number,'16-Б')
  assert.ok(label&&inside(...label[0],campus.p))
})

test('courtyard trees leave the central and cross paths clear',async()=>{
  const {courtPoint,instituteTrees}=await import('../src/institutePlan.ts')
  for(const [start,end] of [
    [courtPoint(0,3.6),courtPoint(0,24.7)],
    [courtPoint(-27,5.55),courtPoint(0,5.55)],
    [courtPoint(-11,5.55),courtPoint(-11,18.75)],
  ] as const){
    const dx=end[0]-start[0],dz=end[1]-start[1]
    for(const [x,z,height] of instituteTrees){
      const t=Math.max(0,Math.min(1,((x-start[0])*dx+(z-start[1])*dz)/(dx*dx+dz*dz)))
      assert.ok(Math.hypot(x-start[0]-t*dx,z-start[1]-t*dz)>.29+height*.014,
        'courtyard tree obstructs a clear walking line')
    }
  }
})
