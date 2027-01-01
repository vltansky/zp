import assert from 'node:assert/strict'
import test from 'node:test'
import {roofTop} from '../src/roofTops.ts'
import {importSource} from './mount.mjs'
import {packedWorld} from './packedWorld.ts'
import {surveyWorld} from './surveyWorld.ts'

test('the two Khortytsia stable ranges retain their walls and open riding yard',()=>{
  for(const {world} of [surveyWorld,packedWorld]){
    const find=(id:number)=>world.city.buildings.find(b=>b.id===id)
    for(const id of [553319173,553319177]){
      const stable=find(id)!
      assert.equal(stable.type,'stable')
      const {style,pitched}=roofTop(world,stable)
      assert.equal(style.levels,1)
      assert.ok(pitched)
      for(const [x,z] of stable.p)assert.ok(world.wall(x,z,.3))
    }
    assert.equal(find(553319175),undefined)
    assert.equal(find(553319170)?.type,'yes')
    for(let z=4626;z<4652;z++)assert.ok(!world.wall(2210,z,1))
  }
})

test('stable ridges stay below flight clearance at all three distances',async()=>{
  const {ridge}=await importSource(`
    import {buildBuildings} from './src/buildings.ts'
    export function ridge(b,height,lod){
      const group=buildBuildings([b],height,lod)
      let top=-Infinity
      group.traverse(o=>{
        if(!o.geometry)return
        o.geometry.computeBoundingBox()
        top=Math.max(top,o.geometry.boundingBox.max.y)
        o.geometry.dispose()
      })
      return top
    }`)
  const {world}=packedWorld
  for(const id of [553319173,553319177]){
    const b=world.city.buildings.find(b=>b.id===id)!
    const {eaves,top}=roofTop(world,b)
    for(const lod of [0,1,2]){
      const height=ridge(b,world.height,lod)
      assert.ok(height>eaves+1.4&&height<top)
    }
  }
})
