import assert from 'node:assert/strict'
import test from 'node:test'
import {packedWorld} from './packedWorld.ts'
import {importSource} from './mount.mjs'
import {inside} from '../src/geography.ts'
import {clockwise} from '../src/storefronts.ts'
import {zalk,axes,depth,plinth} from '../src/places/entrances/zalk.ts'
import type {Point} from '../src/types.ts'

const {world}=packedWorld
const building=world.city.buildings.find(b=>b.id===zalk)!
const gate=world.approaches.find(a=>a.buildingId===zalk)!
const at=(s:number,d:number):Point=>[gate.x+s*gate.u-d*gate.v,gate.z+s*gate.v+d*gate.u]

test('ZAlK faces Metalurhiv, with six columns, five open bays and an empty pedestal',()=>{
  assert.ok(gate.u<0&&gate.v>0)
  assert.equal(axes.length,6)
  const square=world.city.areas.find(a=>a.id===-zalk)!
  for(const s of axes)assert.ok(world.wall(...at(s,depth),.28))
  for(const s of [-10.4,-5.2,0,5.2,10.4])
    for(let d=.6;d<12;d+=.25)assert.ok(!world.wall(...at(s,d),.32),[s,d].join(','))
  for(const r of [.28,1.05]){
    assert.ok(world.wall(...at(0,plinth),r))
    for(const s of [-4,4]){
      assert.ok(inside(...at(s,plinth),square.p))
      assert.ok(!world.wall(...at(s,plinth),r))
    }
  }
})

test('ZAlK keeps the roof, six shafts and bare stepped base at all distances',async()=>{
  const {buildingHooks,batches}=await importSource(`
    export {buildingHooks} from './src/places/registry.ts'
    export {batches} from './src/masonry.ts'`)
  for(const lod of [0,1,2]){
    const b=batches(),ring=clockwise(building.p)
    assert.equal(buildingHooks.get(zalk).facade({building,b,ring,elevation:()=>10,bottom:9,top:21,lod}),true)
    const p=b.plain.positions,points=[]
    for(let i=0;i<p.length;i+=3){
      const x=p[i]-gate.x,z=p[i+2]-gate.z
      points.push([x*gate.u+z*gate.v,z*gate.u-x*gate.v,p[i+1]-10])
    }
    assert.ok(points.every(v=>v.every(Number.isFinite)))
    for(const s of axes)assert.ok(points.some(([x,d,y])=>Math.abs(x-s)<.8&&Math.abs(d-depth)<.8&&y>8&&y<9.1))
    const base=points.filter(([,d])=>d>20)
    assert.ok(base.length>100)
    assert.ok(Math.abs(Math.max(...base.map(p=>p[2]))-3.76)<.01)
    assert.ok(points.some(([,d,y])=>d>4&&y>12))
  }
})
