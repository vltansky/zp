import assert from 'node:assert/strict'
import test from 'node:test'
import {inside} from '../src/geography.ts'
import {hall,stop,withBudivelnykivHall} from '../src/places/scenery/budivelnykivHall.ts'
import {importSource} from './mount.mjs'
import {packedWorld} from './packedWorld.ts'
import {surveyWorld} from './surveyWorld.ts'

test('the covered stop connects to the hall without cutting off service traffic',()=>{
  for(const {world} of [surveyWorld,packedWorld]){
    const {city}=world
    assert.equal(withBudivelnykivHall(city),city)
    const [apron,...more]=city.areas.filter(a=>a.id===-hall)
    assert.ok(apron&&!more.length)
    assert.ok(inside(-6298,2950,apron.p)&&inside(-6310,2965,apron.p))
    const pin=city.items.find(i=>i.node===stop)!
    const cover=world.near(...pin.p).covers.find(d=>d.id==='stop/'+stop)
    assert.ok(cover?.stop?.shelter)
    for(const [x,z,u,v,r] of [[-6321,2978,-6302,2956,.37],[-6302,2956,-6280,2952,.37],
      [-6313,2952,-6274,2984,1.1]]){
      for(let i=0;i<=100;i++)assert.ok(!world.wall(x+(u-x)*i/100,z+(v-z)*i/100,r))
    }
    assert.ok(world.wall(-6306,2933,.37))
  }
})

test('only the street side is glazed and the door faces the stop',async()=>{
  const {sample}=await importSource(`
    import {batches} from './src/masonry.ts'
    import {doorways} from './src/doorways.ts'
    import {clockwise} from './src/storefronts.ts'
    import {buildingHooks} from './src/places/registry.ts'
    export function sample(building,elevation,lod){
      const b=batches(),doors=[]
      doorways.set(b,doors)
      const ok=buildingHooks.get(building.id).facade({b,building,ring:clockwise(building.p),lod,bottom:91,top:98.4,elevation})
      return {ok,doors,glass:b.glass.positions}
    }`)
  const {world}=packedWorld
  const building=world.city.buildings.find(t=>t.id===hall)!
  for(const lod of [0,1,2]){
    const {ok,doors,glass}=sample(building,world.height,lod)
    assert.ok(ok&&glass.length&&glass.every(Number.isFinite))
    for(let i=2;i<glass.length;i+=3)assert.ok(glass[i]>2945)
    assert.equal(doors.length,lod?0:1)
    for(const {x,z,nx,nz} of doors){
      assert.ok(nx<-.7&&nz>.6)
      assert.ok(!world.wall(x+nx,z+nz,.37))
      assert.ok(world.wall(x-nx,z-nz,.37))
    }
  }
})
