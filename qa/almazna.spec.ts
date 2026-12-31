import test from 'node:test'
import assert from 'node:assert/strict'
import {surveyWorld} from './surveyWorld.ts'
import {importSource} from './mount.mjs'
import {inArea,inside} from '../src/geography.ts'
import {boothPoint,market,shops,withAlmaznaMarket} from '../src/places/scenery/almaznaPlan.ts'

const {city,world}=surveyWorld
test('only Almazna 40 opens into separate trading rows',()=>{
  const model=withAlmaznaMarket(city)
  assert.equal(model,withAlmaznaMarket(model))
  assert.equal(model.buildings.length,city.buildings.length+6)
  const source=city.buildings.find(b=>b.id===market)!
  for(const [i,b] of city.buildings.entries())if(b!==source)assert.equal(model.buildings[i],b)
  const plaza=world.city.areas.find(a=>a.id===-market)!
  assert.ok(inArea(2836.9,-5126.9,plaza))
  for(const {id} of shops){
    const b=world.city.buildings.find(b=>b.id===id)!
    assert.equal(b.levels,1)
    for(const [x,z] of b.p)assert.ok(inside(x,z,source.p))
    assert.ok(world.wall((b.p[0][0]+b.p[2][0])/2,(b.p[0][1]+b.p[2][1])/2,.32))
  }
  for(const [x,z,a,b] of [[2,17,79,17],[40,-2,40,35],[70,-2,70,35]]){
    for(let i=0;i<=200;i++)assert.ok(!world.wall(...boothPoint(x+(a-x)*i/200,z+(b-z)*i/200),.4))
  }
})

test('eleven unsigned doors remain accessible and canopies clear the paths at all three distances',async()=>{
  const {sample}=await importSource(`
    import {doorways} from './src/doorways.ts'
    import {buildingHooks} from './src/places/registry.ts'
    import {batches,Face} from './src/masonry.ts'
    import {clockwise} from './src/storefronts.ts'
    export function sample(building,top,elevation,lod){
      const b=batches(),doors=[],canopies=[]
      doorways.set(b,doors)
      const box=Face.prototype.box
      try{
        Face.prototype.box=function(x,y,w,h,d,...args){
          if(h===.16&&d>=.65)canopies.push(y-elevation(this.x+this.u*x-this.v*d,this.z+this.v*x+this.u*d))
          return box.call(this,x,y,w,h,d,...args)
        }
        const ok=buildingHooks.get(building.id).facade({b,building,ring:clockwise(building.p),
          bottom:top-5,top,elevation,lod})
        return {ok,doors,canopies}
      }finally{Face.prototype.box=box}
    }`)
  let count=0
  for(const {id,height} of shops){
    const b=world.city.buildings.find(b=>b.id===id)!
    const top=b.p.reduce((s,p)=>s+world.height(...p)/4,0)+height+.66
    for(const lod of [0,1,2]){
      const {ok,doors,canopies}=sample(b,top,world.height,lod)
      assert.ok(ok&&canopies.length>=2)
      assert.ok(Math.min(...canopies)>2.35,String(id))
      for(const {name,x,z,nx,nz} of doors){
        assert.equal(name,undefined)
        for(let d=.32;d<=2.1;d+=.12)assert.ok(!world.wall(x+nx*d,z+nz*d,.32))
        count++
      }
    }
  }
  assert.equal(count,11)
})
