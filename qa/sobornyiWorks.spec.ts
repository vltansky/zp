import assert from 'node:assert/strict'
import test from 'node:test'
import {importSource} from './mount.mjs'
import {packedWorld} from './packedWorld.ts'
import {roofDeck,roofTop} from '../src/roofTops.ts'
import {works} from '../src/places/scenery/sobornyiWorksPlan.ts'

test('the tram sees four window strips above the west kerb and a lower workshop to the south',async()=>{
  const {world:w}=packedWorld,building=w.city.buildings.find(b=>b.id===works)!
  const clearance=roofTop(w,building)
  assert.equal(roofDeck(building,clearance),undefined)
  assert.equal(w.city.buildings.find(b=>b.id===379448272)?.number,'8')
  const {buildingHooks,batches}=await importSource(`
    export {buildingHooks} from './src/places/registry.ts'
    export {batches} from './src/masonry.ts'`,{name:'qa-sobornyi-works'})
  const y=building.p.reduce((sum,p)=>sum+w.height(...p),0)/building.p.length
  for(const lod of [0,1,2]){
    const b=batches(),caps:number[]=[]
    const cap=(_:unknown,ring:unknown[],h:number)=>{assert.equal(ring.length,10);caps.push(h)}
    assert.ok(buildingHooks.get(works).shell({building,b,ring:building.p.slice().reverse(),bottom:y-4,y,elevation:w.height,lod,cap}))
    const heights=(z:number)=>{
      const p=b.glass.positions,out=new Set<number>()
      for(let i=0;i<p.length;i+=12)if(Math.abs(p[i+2]-z)<4)out.add(Math.round(p[i+7]*10))
      return out.size
    }
    assert.equal(heights(5465),4)
    assert.equal(heights(5540),2)
    let highest=0
    for(let i=1;i<b.plain.positions.length;i+=3)highest=Math.max(highest,b.plain.positions[i])
    assert.ok(highest<=clearance.top&&highest>caps[0]+5)
  }
})
