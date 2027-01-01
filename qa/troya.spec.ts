import assert from 'node:assert/strict'
import test from 'node:test'
import {withSingleStoreyServices} from '../src/places/scenery/singleStoreyServices.ts'
import {clockwise} from '../src/storefronts.ts'
import {roofTop,roofDeck} from '../src/roofTops.ts'
import {Player} from '../src/motion.ts'
import {packedWorld} from './packedWorld.ts'
import {surveyWorld} from './surveyWorld.ts'
import {importSource} from './mount.mjs'

const id=124790382

test('Троя shares the end wall at Kalnyshevskoho 6 and clears both drives',()=>{
  for(const {world} of [packedWorld,surveyWorld]){
    const {city}=world
    const b=city.buildings.find(b=>b.id===id)!
    const adjacent=city.buildings.find(b=>b.id===124790380)!
    assert.deepEqual(b.p.slice(2,4),[adjacent.p[0],adjacent.p[7]])
    const again=withSingleStoreyServices(city)
    assert.equal(again.buildings.filter(b=>b.id===id).length,1)
    assert.equal(again.areas.filter(a=>a.id===-id).length,1)
    const roof=roofTop(world,b)
    assert.equal(roof.style.levels,1)
    assert.equal(roofDeck(b,roof),roof.eaves)
    assert.ok(world.wall(-7516,1436,.28))
    for(const way of [124790375,124790372]){
      const road=city.roads.find(r=>r.id===way)!
      for(let j=1;j<road.p.length;j++){
        const [x,z]=road.p[j-1],[u,v]=road.p[j]
        for(let i=0;i<=30;i++){
          const a=x+(u-x)*i/30,c=z+(v-z)*i/30
          if(Math.hypot(a+7516,c-1436)<22)assert.ok(!world.wall(a,c,1.05),[way,a,c].join(' '))
        }
      }
    }
  }
})

test('Троя lettering and door face the southwest drive across all distances',async()=>{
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
      assert.equal(view.sign,4*4*3)
      assert.equal(view.doors.length,lod?0:1)
      for(const d of view.doors){
        assert.deepEqual([d.name,d.kind],['Троя','shop'])
        assert.ok(d.nx<-.8&&d.nz>.55&&Math.hypot(d.x-b.p[5][0],d.z-b.p[5][1])<2)
        assert.ok(world.wall(d.x-d.nx,d.z-d.nz,.28))
        for(let s=.4;s<5;s+=.2)assert.ok(!world.wall(d.x+s*d.nx,d.z+s*d.nz,.28))
        const player=new Player(world)
        player.place({...world.city.places[0],p:[d.x+5*d.nx,d.z+5*d.nz],target:[d.x,d.z]})
        for(let i=0;i<150;i++)player.tick(1/60,1,0,false,false,false)
        assert.ok(Math.hypot(player.x-d.x,player.z-d.z)<.5)
      }
    }
  }
})
