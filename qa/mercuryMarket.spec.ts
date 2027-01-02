import assert from 'node:assert/strict'
import test from 'node:test'
import {Player} from '../src/motion.ts'
import {alongMarket,pads} from '../src/places/scenery/mercuryMarket.ts'
import {withSingleStoreyServices} from '../src/places/scenery/singleStoreyServices.ts'
import {clockwise} from '../src/storefronts.ts'
import {roofTop} from '../src/roofTops.ts'
import {packedWorld} from './packedWorld.ts'
import {surveyWorld} from './surveyWorld.ts'
import {importSource} from './mount.mjs'

test('the three raised sections of the Mercury row leave the lane and market entrance open',()=>{
  for(const {world} of [packedWorld,surveyWorld]){
    const again=withSingleStoreyServices(world.city)
    for(const {id,start,end} of pads){
      assert.equal(again.buildings.filter(b=>b.id===id).length,1)
      const middle=(start+end)/2
      assert.ok(world.wall(...alongMarket(middle,15),.25))
      const player=new Player(world)
      player.place({...world.city.places[0],p:alongMarket(middle,8.5),target:alongMarket(middle,15)})
      const entry=world.approaches.find(a=>a.buildingId===id)!
      for(let i=0;i<150;i++)player.tick(1/60,1,0,false,false,false)
      assert.ok(Math.hypot(player.x-entry.x,player.z-entry.z)<.5)
      assert.ok(Math.abs(player.y-entry.floor)<.04)
      for(let i=0;i<150;i++)player.tick(1/60,-1,0,false,false,false)
      assert.ok(Math.hypot(player.x-entry.x,player.z-entry.z)>4)
    }
    assert.ok(world.wall(...alongMarket(-3,15),.25))
    for(const d of [39,49,59]){
      for(let a=1;a<44;a+=.5)assert.ok(!world.wall(...alongMarket(a,d-2),.45))
      assert.ok(world.wall(...alongMarket(16,d+2),.25))
    }
    for(let a=-3;a<45;a+=.25)assert.ok(!world.wall(...alongMarket(a,9),.38))
    for(let d=8;d<65;d+=.25){
      assert.ok(!world.wall(...alongMarket(-.1,d),.5))
      assert.ok(!world.wall(...alongMarket(45,d),1))
    }
  }
})

test('the light shutter sign faces Charivna at all three distances',async()=>{
  const {sample}=await importSource(`
    import {buildingHooks} from './src/places/registry.ts'
    import {batches} from './src/masonry.ts'
    export function sample(building,ring,elevation,top,lod){
      const b=batches()
      const ok=buildingHooks.get(building.id)?.facade?.({building,b,ring,bottom:top-6,top,elevation,lod})
      return {ok,sign:b.sign.positions}
    }`)
  const {world}=packedWorld
  for(const {id} of pads){
    const building=world.city.buildings.find(b=>b.id===id)!
    const roof=roofTop(world,building)
    assert.equal(roof.style.levels,1)
    for(const lod of [0,1,2]){
      const {ok,sign}=sample(building,clockwise(building.p),world.height.bind(world),roof.eaves,lod)
      assert.ok(ok)
      assert.equal(sign.length,id===-430635632?7*12:0)
      for(let i=0;i<sign.length;i+=3){
        const [x,z]=alongMarket(5.56,13.31)
        assert.ok(Math.hypot(sign[i]-x,sign[i+2]-z)<.74)
      }
    }
  }
})
