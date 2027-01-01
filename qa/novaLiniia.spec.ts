import test from 'node:test'
import assert from 'node:assert/strict'
import {packedWorld} from './packedWorld.ts'
import {surveyWorld} from './surveyWorld.ts'
import {walls} from '../src/storefronts.ts'
import {withSingleStoreyServices} from '../src/places/scenery/singleStoreyServices.ts'
import {importSource} from './mount.mjs'

test('the hypermarket keeps its service roads open and both entrances face the eastern car park',async()=>{
  const {render}=await importSource(`
    import {buildingHooks} from './src/places/registry.ts'
    import {batches} from './src/masonry.ts'
    import {doorways} from './src/doorways.ts'
    export function render(building,top,elevation,lod){
      const b=batches(),entries=[]
      doorways.set(b,entries)
      const owns=buildingHooks.get(building.id).facade({b,building,ring:building.p,top,bottom:85,elevation,lod})
      return {owns,entries,finite:[b.plain,b.glass,b.sign].every(buf=>buf.positions.every(Number.isFinite)),letters:b.sign.positions.length}
    }`)
  for(const {world} of [packedWorld,surveyWorld]){
    const b=world.city.buildings.find(b=>b.id===380134493)!
    assert.equal(withSingleStoreyServices(world.city).buildings.filter(c=>c.id===b.id).length,1)
    assert.ok(world.wall(-7802,1773,.5))
    assert.equal(walls(b)[5].a,b.p[5])
    for(const lod of [0,1,2]){
      const {owns,entries,finite,letters}=render(b,105,(x:number,z:number)=>world.height(x,z),lod)
      assert.ok(owns&&finite&&letters>0)
      assert.equal(entries.length,lod?0:2)
      for(const {x,z,nx,nz} of entries){
        assert.ok(nx>.9&&nz<0)
        for(let d=.5;d<12;d+=.25)assert.ok(!world.wall(x+nx*d,z+nz*d,.35))
      }
    }
    for(const id of [384278919,478856060,478856065]){
      const road=world.city.roads.find(r=>r.id===id)!
      for(const [i,[x,z]] of road.p.slice(1).entries()){
        const [a,b]=road.p[i]
        for(let k=0;k<=100;k++)assert.ok(!world.wall(a+(x-a)*k/100,b+(z-b)*k/100,1.2),String(id))
      }
    }
  }
})
