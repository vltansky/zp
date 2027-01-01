import assert from 'node:assert/strict'
import test from 'node:test'
import {withSingleStoreyServices} from '../src/places/scenery/singleStoreyServices.ts'
import {clockwise,shopfronts,shopDoor} from '../src/storefronts.ts'
import {roofTop,roofDeck} from '../src/roofTops.ts'
import {Player} from '../src/motion.ts'
import {packedWorld} from './packedWorld.ts'
import {surveyWorld} from './surveyWorld.ts'
import {importSource} from './mount.mjs'

const id=293589176

test('Економ+ touches only the corner of Чарівниця and clears the rear drive',()=>{
  for(const {world} of [packedWorld,surveyWorld]){
    const {city}=world
    const b=city.buildings.find(b=>b.id===id)!
    const cafe=city.buildings.find(b=>b.id===293589053)!
    assert.deepEqual(b.p[3],cafe.p[2])
    assert.equal(cafe.levels,1)
    const again=withSingleStoreyServices(city)
    assert.equal(again.buildings.filter(b=>b.id===id).length,1)
    assert.equal(again.areas.filter(a=>a.id===-id).length,1)
    const roof=roofTop(world,b)
    assert.equal(roof.style.levels,1)
    assert.equal(roofDeck(b,roof),roof.eaves)
    assert.deepEqual([...shopfronts.get(b)!.values()].flat().map(f=>f.name),['Економ+'])
    assert.ok(world.wall(7977,1273,.28))
    const road=city.roads.find(r=>r.id===516995486)!
    for(let j=1;j<road.p.length;j++){
      const [x,z]=road.p[j-1],[u,v]=road.p[j]
      for(let i=0;i<=30;i++){
        const a=x+(u-x)*i/30,c=z+(v-z)*i/30
        if(Math.hypot(a-7977,c-1273)<22)assert.ok(!world.wall(a,c,1.05),[a,c].join(' '))
      }
    }
  }
})

test('Економ+ faces Tsytrusova across all distances and the steps lead to the glass door',async()=>{
  const {sample}=await importSource(`
    import {buildingHooks} from './src/places/registry.ts'
    import {doorways} from './src/doorways.ts'
    import {batches} from './src/masonry.ts'
    export function sample(building,ring,elevation,top,lod){
      const b=batches(),doors=[]
      doorways.set(b,doors)
      const ok=buildingHooks.get(building.id)?.facade?.({building,b,ring,bottom:top-5,top,elevation,lod})
      return {ok,doors,glass:b.glass.positions.length,sign:b.sign.positions.length}
    }`)
  for(const {world} of [packedWorld,surveyWorld]){
    const b=world.city.buildings.find(b=>b.id===id)!
    for(const lod of [0,1,2]){
      const view=sample(b,clockwise(b.p),world.height,roofTop(world,b).eaves,lod)
      assert.ok(view.ok&&view.glass>0)
      assert.equal(view.sign,7*4*3)
      assert.equal(view.doors.length,lod?0:1)
      for(const d of view.doors){
        assert.deepEqual([d.name,d.kind],['Економ+','shop'])
        assert.ok(d.nx<-.98&&d.nz>0&&d.nz<.2)
        const [[x,z],[u,v]]=[b.p[3],b.p[2]]
        const portal=shopDoor(shopfronts.get(b)!.get(b.p[3])![0])
        assert.ok(Math.abs(((d.x-x)*(u-x)+(d.z-z)*(v-z))/Math.hypot(u-x,v-z)-portal)<.02)
        assert.ok(world.wall(d.x-d.nx,d.z-d.nz,.28))
        for(let s=.4;s<5;s+=.2)assert.ok(!world.wall(d.x+s*d.nx,d.z+s*d.nz,.28))
        const player=new Player(world)
        player.place({...world.city.places[0],p:[d.x+5*d.nx,d.z+5*d.nz],target:[d.x,d.z]})
        for(let i=0;i<150;i++)player.tick(1/60,1,0,false,false,false)
        assert.ok(Math.hypot(player.x-d.x,player.z-d.z)<.5)
        assert.ok(Math.abs(player.y-d.y)<.04)
        for(let i=0;i<140;i++)player.tick(1/60,-1,0,false,false,false)
        assert.ok(Math.hypot(player.x-d.x,player.z-d.z)>4)
        assert.ok(Math.abs(player.y-world.ground(player.x,player.z))<.04)
      }
    }
  }
})
