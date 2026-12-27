import test from 'node:test'
import assert from 'node:assert/strict'
import {entrances} from '../src/entrances.ts'
import {avenueHeritage} from '../src/avenueHeritage.ts'
import city from '../data/city.json' with {type:'json'}
import type {Building} from '../src/types.ts'
import {importSource} from './mount.mjs'

const buildings=(city.buildings as Building[]).filter(b=>[3999289,163552853].includes(b.id))
test('both civic porticos have four solid supports and an open pedestrian axis',()=>{
  assert.equal(buildings.length,2)
  for(const b of buildings){
    const entries=entrances([b],()=>10)
    assert.equal(entries.length,1)
    const [a]=entries
    assert.equal(a.steps?.edge,avenueHeritage.get(b.id)?.[0])
    assert.equal(a.solids.length,4)
    for(const [u,d] of a.solids)assert.ok(a.blocked(a.x+a.u*u-a.v*d,a.z+a.v*u+a.u*d,.1))
    for(let d=.33;d<3;d+=.05)assert.ok(!a.blocked(a.x-a.v*d,a.z+a.u*d,.3))
  }
})

test('projecting porticos match their approach at every distance',async()=>{
  const {buildingHooks,batches,buildingStyle}=await importSource(`
    export {buildingHooks} from './src/places/registry.ts'
    export {batches} from './src/masonry.ts'
    export {buildingStyle} from './src/buildingStyle.ts'`)
  for(const building of buildings)for(const lod of [0,1,2]){
    const [a]=entrances([building],()=>10),b=batches()
    const {levels,rise}=buildingStyle(building)
    assert.equal(buildingHooks.get(building.id)?.facade({building,b,y:10,top:10+levels*rise+.66,lod}),false)
    const xyz=b.plain.positions,points=[]
    for(let i=0;i<xyz.length;i+=3){
      const x=xyz[i]-a.x,z=xyz[i+2]-a.z
      points.push([x*a.u+z*a.v,z*a.u-x*a.v,xyz[i+1]-10])
    }
    for(const [u,d,w,h] of a.solids){
      assert.ok(points.some(([x,z,y])=>y<.5&&Math.abs(x-u)<=w*.51&&Math.abs(z-d)<=h*.51))
    }
    assert.ok(points.some(([,d,y])=>d>1.4&&y>4))
    assert.ok(points.every(p=>p.every(Number.isFinite)))
  }
})
