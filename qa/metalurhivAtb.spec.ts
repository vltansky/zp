import {test} from 'node:test'
import assert from 'node:assert/strict'
import {surveyWorld} from './surveyWorld.ts'
import {importSource} from './mount.mjs'
import {shopfronts} from '../src/storefronts.ts'
const {world}=surveyWorld

test('Metalurhiv 2-H has one ATB door facing Portova and glazing along the avenue',async()=>{
  const building=world.city.buildings.find(b=>b.id===381310947)!
  const fronts=shopfronts.get(building)!
  assert.deepEqual([...fronts.values()].flat().map(s=>s.name),['АТБ-Маркет'])
  const {sample}=await importSource(`
    import {doorways} from './src/doorways.ts'
    import {buildingHooks} from './src/places/registry.ts'
    import {batches} from './src/masonry.ts'
    import {shopfronts,clockwise} from './src/storefronts.ts'
    export function sample(building,fronts,lod){
      const b=batches(),doors=[]
      doorways.set(b,doors)
      if(fronts)shopfronts.set(building,fronts)
      const ok=buildingHooks.get(building.id).facade({b,building,ring:clockwise(building.p),
        bottom:-1,y:0,top:4.5,elevation:()=>0,lod})
      const glass=b.glass.positions
      return {ok,doors,glass}
    }`)
  for(const lod of [0,1,2]){
    const {ok,doors,glass}=sample(building,fronts,lod)
    assert.ok(ok)
    assert.ok(glass.length>0&&glass.every(Number.isFinite))
    if(lod)continue
    assert.equal(doors.length,1)
    const [{name,x,z,nx,nz}]=doors
    assert.equal(name,'АТБ-Маркет')
    assert.ok(nz<-.98)
    for(let d=.5;d<5;d+=.25)assert.ok(!world.wall(x+nx*d,z+nz*d,.32))
  }
})
