import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {World} from '../src/geography.ts'
import {commercialWall} from '../src/centrePlan.ts'
import {batches} from '../src/masonry.ts'
import {oldTownLevels} from '../src/oldTown.ts'
import {finish,withMasonry} from '../src/places/towns/landmarkWalls.ts'
import {markSilicateBrick} from '../src/silicateBrick.ts'
import type {Building,City,Point} from '../src/types.ts'

const read=(path:string):City=>JSON.parse(readFileSync(new URL(path,import.meta.url),'utf8'))
const plan=(w:number,d:number):Point[]=>[[0,0],[w,0],[w,d],[0,d]]
const house=(p:Point[],more:Partial<Building>={}):Building=>({id:1,type:'yes',p,...more}) as Building

test('an old centre house is low, shallow and not a dated modern block',()=>{
  const row=plan(20,12)
  assert.equal(oldTownLevels(house(row,{levels:2}),300),2)
  assert.equal(oldTownLevels(house(row,{levels:5}),300),undefined)
  assert.equal(oldTownLevels(house(row,{levels:4}),300),undefined)
  assert.equal(oldTownLevels(house(row,{levels:4,startDate:'1912'}),300),4)
  assert.equal(oldTownLevels(house(row,{levels:2,startDate:'1965'}),300),undefined)
  assert.equal(oldTownLevels(house(plan(60,40),{levels:2}),300),undefined)
})

test('town wall classes reach every town, own their malls and never reach home',()=>{
  for(const id of ['kherson','mykolaiv','dnipro','kharkiv','mariupol']){
    const {buildings}=World.precompute(read(`../data/towns/${id}.json`)).world.city
    const halls=buildings.filter(b=>b.tradeHall)
    assert.ok(buildings.filter(b=>b.oldTown).length>20,id+' has no old houses')
    assert.ok(halls.length>10,id+' has no trade halls')
    for(const b of buildings){
      assert.ok(!(b.oldTown&&b.tradeHall),`${id} ${b.id} wears two fronts`)
      for(const edge of [...b.oldTown?.street??[],...b.tradeHall??[]])assert.ok(edge>=0&&edge<b.p.length,`${id} ${b.id} edge ${edge}`)
    }
    assert.ok(!halls.some(commercialWall),id+' hall goes to the curtain wall path')
  }
  const home=World.precompute(read('../data/city.json')).world.city.buildings
  assert.ok(!home.some(b=>b.oldTown||b.tradeHall))
})

test('landmark paint becomes masonry while glass and gilding stay flat',()=>{
  assert.equal(finish(.7,.6,.4),'stucco')
  assert.equal(finish(.3,.1,.07),'brick')
  assert.equal(finish(.1,.1,.1),'basement')
  assert.equal(finish(.1,.2,.4),undefined)
  assert.equal(finish(.8,.5,.05),undefined)
})

test('only upright planes of a landmark move, and the rest stays a valid mesh',()=>{
  const b=batches(),quad=(...v:number[][])=>{
    const n=b.plain.positions.length/3
    for(const p of v){b.plain.positions.push(...p);b.plain.colors.push(.7,.6,.4);b.plain.uvs.push(0,0)}
    b.plain.indices.push(n,n+1,n+2,n,n+2,n+3)
  }
  const floor=[[0,0,0],[4,0,0],[4,0,4],[0,0,4]]
  quad(...floor)
  const place=withMasonry({buildings:new Map([[1,{replace:()=>{
    quad([0,0,0],[4,0,0],[4,3,0],[0,3,0])
    quad(...floor)
    return true
  }}]])} as never)
  const [[,hooks]]=place.buildings as Iterable<readonly [number,{replace:(c:object)=>boolean}]> as [[number,{replace:(c:object)=>boolean}]]
  assert.ok(hooks.replace({b}))
  assert.deepEqual(b.stucco.indices,[0,1,2,0,2,3])
  assert.deepEqual(b.plain.indices,[0,1,2,0,2,3,4,5,6,4,6,7])
  assert.equal(b.plain.positions.length,8*3)
  assert.equal(b.plain.uvs.length,8*2)
})

test('a mapped dark grey brick becomes light silicate masonry, other paint stays',()=>{
  const grey=house(plan(20,12),{material:'brick',colour:'#666666'}),red=house(plan(20,12),{material:'brick',colour:'#cc6633'})
  const slab=house(plan(20,12),{material:'concrete',colour:'#666666'}),light=house(plan(20,12),{material:'brick',colour:'#cccccc'})
  markSilicateBrick([grey,red,slab,light])
  assert.deepEqual([grey,red,slab,light].map(b=>b.colour),['#bdb9b0','#cc6633','#666666','#cccccc'])
  const {buildings}=World.precompute(read('../data/towns/mariupol.json')).world.city
  assert.ok(!buildings.some(b=>b.material==='brick'&&b.colour==='#666666'))
})
