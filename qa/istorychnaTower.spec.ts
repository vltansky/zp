import test from 'node:test'
import assert from 'node:assert/strict'
import {packedWorld} from './packedWorld.ts'
import {surveyWorld} from './surveyWorld.ts'
import {importSource} from './mount.mjs'
import {buildingStyle} from '../src/buildingStyle.ts'
import {tower43,withPavlokichkaska} from '../src/places/scenery/pavlokichkaskaPlan.ts'

test('Istorychna 43 stands beside the footways and leaves both sides of the street clear',()=>{
  for(const {world} of [packedWorld,surveyWorld]){
    const towers=world.city.buildings.filter(b=>b.id===tower43)
    assert.equal(towers.length,1)
    const b=towers[0],style=buildingStyle(b)
    assert.ok(b.abandoned&&style.brick)
    assert.equal(style.levels,16)
    assert.equal(style.rise,3)
    assert.equal(withPavlokichkaska(world.city),world.city)
    assert.ok(world.wall(3640,-4595,.4))
    assert.ok(!world.wall(3646,-4568,1.4))
    for(const id of [1180260270,1581895435,82397625,1101042062]){
      const road=world.city.roads.find(r=>r.id===id)!
      for(const [i,[x,z]] of road.p.slice(1).entries()){
        const [a,b]=road.p[i]
        for(let k=0;k<=50;k++)assert.ok(!world.wall(a+(x-a)*k/50,b+(z-b)*k/50,road.type==='footway'?.33:1.05),String(id))
      }
    }
  }
})

test('the unfinished tower keeps empty dark openings without glass or lit rooms at every distance',async()=>{
  const {render}=await importSource(`
    import {buildingHooks} from './src/places/registry.ts'
    import {batches} from './src/masonry.ts'
    export function render(building,lod){
      const b=batches(),ring=building.p
      const owns=buildingHooks.get(building.id).facade({building,ring,b,lod,bottom:-1,y:0,top:48.66})
      return {owns,glass:b.glass.positions.length,plain:b.plain.positions,brick:b.brick.positions}
    }`)
  const tower=packedWorld.world.city.buildings.find(b=>b.id===tower43)!
  for(const lod of [0,1,2]){
    const {owns,glass,plain,brick}=render(tower,lod)
    assert.ok(owns&&plain.length&&brick.length)
    assert.equal(glass,0)
    assert.ok(plain.every(Number.isFinite)&&brick.every(Number.isFinite))
    assert.equal(Math.max(...brick.filter((_:number,i:number)=>i%3===1)),48.66)
  }
})
