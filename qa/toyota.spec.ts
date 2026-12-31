import assert from 'node:assert/strict'
import test from 'node:test'
import {inside} from '../src/geography.ts'
import {packedWorld} from './packedWorld.ts'
import {importSource} from './mount.mjs'

test('the Toyota dealer occupies the documented footprint with one riverside door, separate from Mitsubishi',async()=>{
  const w=packedWorld.world
  const [x,z]=[(35.137687-35.11)*74800,(47.85-47.827289)*111180]
  const sites=w.city.buildings.filter(b=>inside(x,z,b.p))
  assert.deepEqual(sites.map(b=>b.id),[354851910])
  const mitsubishi=w.city.buildings.find(b=>b.id===235326616)!
  assert.equal(mitsubishi.name,'Mitsubishi Motors')
  assert.equal(mitsubishi.shop,'car')
  const {sample}=await importSource(`
    import {batches} from './src/masonry.ts'
    import {doorways} from './src/doorways.ts'
    import {clockwise} from './src/storefronts.ts'
    import {buildingHooks} from './src/places/registry.ts'
    export function sample(building,lod){
      const b=batches(),doors=[]
      doorways.set(b,doors)
      const ok=buildingHooks.get(building.id).facade({b,building,ring:clockwise(building.p),
        bottom:-2,y:0,top:10.26,elevation:()=>0,lod})
      return {ok,doors,sign:b.sign.positions.length,glass:b.glass.positions.length}
    }`)
  for(const lod of [0,1,2]){
    const {ok,doors,sign,glass}=sample(sites[0],lod)
    assert.ok(ok&&sign&&glass)
    assert.equal(doors.length,lod?0:1)
    if(lod)continue
    const d=doors[0]
    assert.equal(d.name,'Toyota')
    assert.equal(d.kind,'shop')
    assert.ok(d.nx<-.35&&d.nz>.91)
    for(let s=.3;s<6;s+=.3)assert.ok(!w.wall(d.x+d.nx*s,d.z+d.nz*s,.32))
    assert.ok(w.wall(d.x-d.nx,d.z-d.nz,.32))
  }
})
