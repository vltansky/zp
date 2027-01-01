import {test} from 'node:test'
import assert from 'node:assert/strict'
import {importSource} from './mount.mjs'
import {surveyWorld} from './surveyWorld.ts'
import {visibleFronts} from '../src/storefronts.ts'

const {world}=surveyWorld
const building=world.city.buildings.find(b=>b.id===112577422)!

test('166 and 168 have continuous office glazing above the existing shops',async()=>{
  const {place,batches}=await importSource(`
    export {place} from './src/places/treasury.ts'
    export {batches} from './src/masonry.ts'`)
  const [[id,{upperBay,facade}]]=place.buildings
  assert.equal(id,building.id)
  assert.equal(building.levels,7)
  assert.deepEqual(building.p.map((_,i)=>i).filter(i=>upperBay(i,0)),[10,11])
  assert.deepEqual(visibleFronts(building)?.get(building.p[11])?.map(s=>s.name),['Teplo'])
  for(const lod of [0,1,2]){
    const b=batches()
    assert.equal(facade({building,b,lod,y:0,top:22.01}),false)
    const p:number[]=lod===2?b.plain.positions:b.glass.positions
    for(const edge of [10,11]){
      const [x,z]=building.p[edge+1],[u,v]=building.p[edge]
      const w=Math.hypot(u-x,v-z),rows=new Set<number>()
      for(let j=0;j<p.length;j+=12){
        const d=((p[j+2]-z)*(u-x)-(p[j]-x)*(v-z))/w
        if(Math.abs(d-(lod===2?.19:.205))<.002)rows.add(Math.floor(p[j+1]/3.05))
      }
      assert.deepEqual([...rows],[1,2,3,4,5,6])
    }
  }
})
