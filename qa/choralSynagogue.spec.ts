import test from 'node:test'
import assert from 'node:assert/strict'
import {importSource} from './mount.mjs'
import {packedWorld} from './packedWorld.ts'
import {clockwise} from '../src/storefronts.ts'

const {run}=await importSource(`
  import {place} from './src/places/choralSynagogue.ts'
  import {batches} from './src/masonry.ts'
  export function run(ring,lod){
    const hooks=place.buildings[0][1],b=batches()
    const replace=hooks.facade({ring,b,bottom:-1,y:0,top:10.98,lod,elevation:()=>0})
    return {replace,panes:b.glass.positions.length,sign:b.sign.positions.length,
      bays:[0,1,5,6,9,13].map(i=>hooks.upperBay(10,i)),other:hooks.upperBay(1,0),end:hooks.upperBay(11,0)}
  }
`)

test('Troitska 27 keeps the adjoining flats and the sidewalk at the portal',()=>{
  const {city,world}=packedWorld
  const ring=clockwise(city.buildings.find(b=>b.id===163935770)!.p)
  assert.deepEqual(ring[0],[5419.5,4130.17])
  for(const lod of [0,1,2]){
    const r=run(ring,lod)
    assert.equal(r.replace,false)
    assert.equal(r.sign,0)
    assert.deepEqual(r.bays,[true,true,true,false,false,false])
    assert.equal(r.other,false)
    assert.equal(r.end,true)
    // 23 windows, one door, all 24 with a glazed arch.
    assert.equal(r.panes,(23+24*(lod===0?10:5))*12)
  }
  const [x,z]=ring[0],[a,b]=ring[1]
  for(const d of [1,2,3])assert.ok(!world.wall(x+(a-x)*2.5/14+.645*d,z+(b-z)*2.5/14+.765*d,.32))
})
