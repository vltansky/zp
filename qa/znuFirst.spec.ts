import assert from 'node:assert/strict'
import test from 'node:test'
import {packedWorld} from './packedWorld.ts'
import {surveyWorld} from './surveyWorld.ts'
import {buildingStyle} from '../src/buildingStyle.ts'
import {clockwise} from '../src/storefronts.ts'
import {importSource} from './mount.mjs'

test('ZNU block one has three floors, a central door, brick wings and a clear approach',async()=>{
  const {render}=await importSource(`
    import {buildingHooks} from './src/places/registry.ts'
    import {batches} from './src/masonry.ts'
    import {doorways} from './src/doorways.ts'
    export function render(building,ring,elevation,lod){
      const b=batches(),doors=[]
      doorways.set(b,doors)
      const owns=buildingHooks.get(building.id).facade({b,building,ring,elevation,lod,tint:0xc9ae89,bottom:54,top:72})
      return {owns,doors,brick:b.brick.positions.length,ys:b.plain.positions.filter((_,i)=>i%3===1),
        finite:[b.brick,b.glass,b.plain,b.stucco].every(buf=>buf.positions.every(Number.isFinite))}
    }`)
  for(const {world} of [packedWorld,surveyWorld]){
    const building=world.city.buildings.find(b=>b.id===60905881)!
    assert.equal(buildingStyle(building).levels,3)
    const ring=clockwise(building.p)
    for(const lod of [0,1,2]){
      const {owns,doors,brick,ys,finite}=render(building,ring,(x:number,z:number)=>world.height(x,z),lod)
      assert.deepEqual([owns,finite,brick],[true,true,240])
      assert.ok(Math.max(...ys)>76)
      assert.equal(doors.length,lod?0:1)
      for(const {x,z,nx,nz} of doors){
        assert.ok(nx>.6&&nz>.7)
        for(const lateral of [-1,0,1])for(let d=.5;d<11;d+=.25)
          assert.ok(!world.wall(x+nx*d+nz*lateral,z+nz*d-nx*lateral,.36))
      }
    }
    for(const s of [-6,6])assert.ok(world.wall(5492.105+s*.76+4.8*.65,3440.33-s*.65+4.8*.76,.55))
  }
})
