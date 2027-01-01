import assert from 'node:assert/strict'
import test from 'node:test'
import {importSource} from './mount.mjs'
import {surveyWorld} from './surveyWorld.ts'
import {packedWorld} from './packedWorld.ts'
import {roofDeck,roofTop} from '../src/roofTops.ts'
import {annex,depth,hall,piers} from '../src/places/scenery/pravoberezhnyiMarket.ts'

test('Pravoberezhnyi market has two low roofs and a passable arcade facing the stop',()=>{
  for(const {city,world} of [surveyWorld,packedWorld]){
    for(const [id,levels] of [[hall,2],[annex,1]]){
      const b=world.city.buildings.find(b=>b.id===id)!
      assert.equal(b.levels,levels)
      assert.deepEqual(b.p,city.buildings.find(raw=>raw.id===id)!.p)
      const roof=roofTop(world,b)
      assert.equal(roofDeck(b,roof),roof.eaves)
      assert.ok(roof.eaves-roof.base<(levels===1?7:10))
    }
    assert.equal(world.city.areas.filter(a=>a.id===-hall&&a.use==='forecourt').length,1)
    const p=world.city.buildings.find(b=>b.id===hall)!.p
    const [x,z]=p[3],angle=Math.atan2(p[2][1]-z,p[2][0]-x)
    const c=Math.cos(angle),s=Math.sin(angle)
    const hit=(a:number,d:number)=>world.wall(x+c*a-s*d,z+s*a+c*d,.32)
    assert.ok(c>.7&&s<-.5)
    for(const a of piers){
      assert.ok(hit(a,depth))
      for(let d=.5;d<5;d+=.25)assert.ok(!hit(a+3,d))
    }
    for(let a=.3;a<40;a+=.2)assert.ok(!hit(a,.7))
  }
})

test('continuous upper glazing turns onto the east wall at all detail levels',async()=>{
  const {sample}=await importSource(`
    import {buildingHooks} from './src/places/registry.ts'
    import {batches} from './src/masonry.ts'
    import {clockwise} from './src/storefronts.ts'
    export function sample(building,lod){
      const b=batches()
      const ok=buildingHooks.get(building.id).facade({b,building,ring:clockwise(building.p),
        bottom:-1,y:0,top:building.height+.66,elevation:()=>0,lod})
      const g=b.glass.positions
      let panes=0
      for(let i=1;i<g.length;i+=12)if(Math.abs(g[i+6]-g[i]-2.77)<.01)panes++
      return {ok,panes}
    }`)
  for(const lod of [0,1,2])for(const id of [hall,annex]){
    const b=packedWorld.world.city.buildings.find(b=>b.id===id)!
    assert.deepEqual(sample(b,lod),{ok:true,panes:id===hall?39:0})
  }
})
