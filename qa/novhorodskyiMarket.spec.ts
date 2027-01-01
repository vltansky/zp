import assert from 'node:assert/strict'
import test from 'node:test'
import {packedWorld} from './packedWorld.ts'
import {surveyWorld} from './surveyWorld.ts'
import {importSource} from './mount.mjs'
import {roofTop,roofDeck} from '../src/roofTops.ts'
import {at,rows,withNovhorodskyiMarket} from '../src/places/scenery/novhorodskyiMarket.ts'
import {within} from '../src/bazaarGrounds.ts'

test('Novhorodskyi market keeps six single-storey outlines and clear approaches',()=>{
  for(const {world} of [packedWorld,surveyWorld]){
    const {city}=world
    assert.equal(withNovhorodskyiMarket(city),city)
    const site=city.campuses!.find(c=>c.id==='w409852145')!
    assert.equal(city.areas.filter(a=>a.parking?.id===-409852145).length,1)
    const stalls=city.buildings.filter(b=>rows.some(r=>r.id===b.id))
    assert.equal(stalls.length,6)
    for(const b of stalls){
      assert.ok(b.p.every(p=>within(...p,site.p)))
      const roof=roofTop(world,b)
      assert.equal(roofDeck(b,roof),roof.eaves)
      assert.equal(roof.style.levels,1)
      const x=b.p.reduce((s,p)=>s+p[0]/4,0),z=b.p.reduce((s,p)=>s+p[1]/4,0)
      assert.ok(world.wall(x,z,.3))
    }
    for(let a=0;a<55;a+=.5){
      assert.ok(!world.wall(...at(a,-3.6),.35))
      if(a>6)assert.ok(!world.wall(...at(a,14),.35))
    }
    for(let d=-8;d<46;d+=.5){
      for(const a of [d<9?10.3:7.6,45.4,58])assert.ok(!world.wall(...at(a,d),.35))
      if(d>=15&&d<=37)for(let a=17;a<=41;a+=2)assert.ok(!world.wall(...at(a,d),.35))
    }
  }
})

test('the blue fascia and street glazing face the parking apron at every LOD',async()=>{
  const {sample}=await importSource(`
    import {buildingHooks} from './src/places/registry.ts'
    import {batches} from './src/masonry.ts'
    import {clockwise} from './src/storefronts.ts'
    export function sample(building,lod){
      const b=batches()
      let roof
      const ok=buildingHooks.get(building.id).shell({building,b,lod,y:0,bottom:-1,ring:clockwise(building.p),cap:(_,__,h)=>roof=h})
      const depths=[]
      for(let i=0;i<b.glass.positions.length;i+=3){
        const [x,y,z]=b.glass.positions.slice(i,i+3)
        depths.push((x+5698.33-2*(z-3342.3))/Math.sqrt(5))
      }
      return {ok,roof,depths}
    }`)
  for(const lod of [0,1,2])for(const [i,row] of rows.entries()){
    const {ok,roof,depths}=sample(row,lod)
    assert.ok(ok)
    assert.equal(roof,row.height!+.2)
    assert.equal(depths.length>0,i<3)
    assert.ok(depths.every((d:number)=>Math.abs(d-1.939)<.005))
  }
})
