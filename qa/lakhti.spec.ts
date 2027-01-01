import assert from 'node:assert/strict'
import test from 'node:test'
import {inArea} from '../src/geography.ts'
import {roofTop} from '../src/roofTops.ts'
import type {Point} from '../src/types.ts'
import {importSource} from './mount.mjs'
import {packedWorld} from './packedWorld.ts'
import {surveyWorld} from './surveyWorld.ts'

function area(p:Point[]){
  return Math.abs(p.reduce((s,[x,z],i)=>{
    const [a,c]=p[(i+1)%p.length]
    return s+x*c-z*a
  },0))/2
}

const id=1498754240
test('Lakhti keeps the combined footprint and apartment approaches on 144–146',()=>{
  for(const {world,city} of [packedWorld,surveyWorld]){
    const raw=city.buildings.find(b=>b.id===id)!
    const tower=world.city.buildings.find(b=>b.id===id)!
    const mall=world.city.buildings.find(b=>b.id===-id)!
    assert.equal(roofTop(world,tower).style.levels,9)
    assert.equal(roofTop(world,mall).style.levels,2)
    assert.deepEqual(tower.p.slice(3,10),raw.p.slice(3,10))
    assert.ok(Math.abs(area(raw.p)-area(mall.p)-area(tower.p))<.01)
    assert.ok(world.wall(3951,2366,.3))
    assert.ok(!world.wall(3902,2374,1.25))
  }
})

test('both mall entrances open onto pavement and the roof stays below flight clearance',async()=>{
  const {sample}=await importSource(`
    import {buildBuildings} from './src/buildings.ts'
    export function sample(b,height,lod){
      const group=buildBuildings([b],height,lod)
      let top=-Infinity
      group.traverse(o=>{
        if(!o.geometry)return
        o.geometry.computeBoundingBox()
        top=Math.max(top,o.geometry.boundingBox.max.y)
        o.geometry.dispose()
      })
      return {top,doors:group.userData.doors??[]}
    }`)
  const {world}=packedWorld
  const mall=world.city.buildings.find(b=>b.id===-id)!
  const apron=world.city.areas.find(a=>a.id===-id)!
  const roof=roofTop(world,mall)
  for(const lod of [0,1,2]){
    const {doors,top}=sample(mall,world.height,lod)
    assert.ok(top<=roof.top&&top>=roof.eaves-.25)
    assert.equal(doors.length,lod?0:2)
    for(const {nx,nz,x,z} of doors)for(let d=.75;d<=3;d+=.25){
      assert.ok(inArea(x+nx*d,z+nz*d,apron))
      assert.ok(!world.wall(x+nx*d,z+nz*d,.32))
    }
  }
})
