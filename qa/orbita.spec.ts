import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {AddressIndex} from '../src/addressSearch.ts'
import {inside} from '../src/geography.ts'
import {riser,tread} from '../src/stairDimensions.ts'
import type {Point} from '../src/types.ts'
// @ts-expect-error untyped QA helper
import {importSource} from './mount.mjs'
import {surveyWorld} from './surveyWorld.ts'

const {world,city}=surveyWorld
const search=new AddressIndex(JSON.parse(readFileSync('data/addresses.json','utf8')),city.places)
const {buildingHooks,batches,cap}=await importSource(`
  export {buildingHooks} from './src/places/registry.ts'
  export {batches} from './src/masonry.ts'
  export {cap} from './src/roofline.ts'`)
const cases=[
  {id:117093256,type:'civic',x:1353,z:992,heading:165,query:'Зайцева 9',levels:3},
  {id:117093249,type:'sports_centre',x:1389,z:995,heading:110,query:'Басейн Орбіта',levels:2},
]
const find=(id:number)=>world.city.buildings.find(b=>b.id===id)!

test('Orbita search results and first footprints along the two player rays agree',()=>{
  const hits=search.search('Орбіта')
  assert.equal(hits.length,2)
  assert.ok(!hits.some(h=>/fit haus/i.test(h.label)))
  for(const {id,type,x,z,heading,query,levels} of cases){
    const b=find(id),a=heading*Math.PI/180
    assert.equal(b.type,type)
    assert.equal(b.levels,levels)
    assert.ok(inside(...search.search(query)[0].p,b.p))
    assert.equal(hits.filter(h=>inside(...h.p,b.p)).length,1)
    const nearby=city.buildings.filter(b=>b.p.some(([u,v])=>Math.hypot(u-x,v-z)<100))
    let first
    for(let d=0;d<70&&!first;d+=.25)first=nearby.find(q=>inside(x+d*Math.sin(a),z-d*Math.cos(a),q.p))
    assert.equal(first?.id,id)
  }
  assert.equal(find(117093249).abandoned,true)
  assert.equal(find(523522957).type,'yes')
  assert.ok(!buildingHooks.has(523522957))
})

for(const {id} of cases){
  test(id+' approach meets grade, supports walking and blocks vehicles and wall entry',()=>{
    const a=world.approaches.find(a=>a.buildingId===id)!,s=a.steps!
    const pt=(d:number):Point=>[a.x-a.v*d,a.z+a.u*d]
    let last=world.ground(...pt(s.landing+tread*s.count+.05))
    for(let d=s.landing+tread*s.count;d>.32;d-=.06){
      const p=pt(d),h=world.ground(...p)
      assert.ok(!world.wall(...p,.28))
      assert.ok(Math.abs(h-last)<=riser+.01)
      last=h
    }
    assert.ok(Math.abs(last-a.floor)<.001)
    assert.ok(world.wall(...pt(.5),1))
    assert.ok(world.wall(...pt(-.3),.28))
  })

  test(id+' custom shell keeps its skyline and excludes residential windows at all distances',()=>{
    const building=find(id),ring=building.p.slice().reverse()
    const heights=building.p.map(p=>world.height(...p)),y=heights.reduce((a,b)=>a+b)/heights.length
    const top=y+building.height!+.66
    const peaks=[0,1,2].map(lod=>{
      const b=batches()
      assert.ok(buildingHooks.get(id).shell({building,ring,b,cap,y,top,bottom:Math.min(...heights)-1.2,lod,elevation:world.height}))
      assert.equal(b.sign.positions.length,0)
      const vertices=Object.values(b).flatMap((batch:any)=>batch.positions as number[])
      assert.ok(vertices.every(Number.isFinite))
      assert.ok(vertices.length>600)
      const peak=Math.max(...vertices.filter((_,i)=>i%3===1))
      assert.ok(peak>=top&&peak<top+1.2)
      return peak
    })
    assert.equal(new Set(peaks).size,1)
  })
}
