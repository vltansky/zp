import assert from 'node:assert/strict'
import test from 'node:test'
import {inside} from '../src/geography.ts'
import {pavedFronts,shopDoor,visibleFronts} from '../src/storefronts.ts'
import {packedWorld} from './packedWorld.ts'
import {importSource} from './mount.mjs'

const {world,city}=packedWorld
const b=world.city.buildings.find(q=>q.id===353906841)!
const fronts=visibleFronts(b)!

test('the 2015 grocery outline at Ivanova 1A regains its indoor Silpo pin on the south wall only',()=>{
  const names=city.items.filter(i=>i.name==='Сільпо'&&i.retail==='supermarket')
  const standalone=names.filter(i=>city.buildings.some(q=>!q.name&&q.type==='retail'&&inside(...i.p,q.p)))
  assert.deepEqual(standalone.map(i=>i.node),[10108749104])
  const pins=world.city.items.filter(i=>i.node===10108749104)
  assert.equal(pins.length,1)
  const shop=fronts.get(b.p[6])![0]
  // Setting up a second World can remount a copy of this same surveyed pin.
  assert.deepEqual(shop.source,pins[0])
  assert.equal(shop.name,'Сільпо')
  assert.equal(fronts.size,1)
  assert.equal([...pavedFronts(b)!.values()].flat().length,1)
  assert.ok(Math.abs(shopDoor(shop)-27.666)<.01)
})

test('the signed glass entrance faces the service lane, with one working door on the street mesh',async()=>{
  const {sample}=await importSource(`
    import {doorways} from './src/doorways.ts'
    import {batches} from './src/masonry.ts'
    import {shopfronts,clockwise} from './src/storefronts.ts'
    import {buildingHooks} from './src/places/registry.ts'
    export function sample(building,entries,lod){
      const b=batches(),doors=[]
      doorways.set(b,doors)
      shopfronts.set(building,entries)
      const ok=buildingHooks.get(building.id).facade({b,building,ring:clockwise(building.p),lod,bottom:-2,y:0,top:10.66,elevation:()=>0})
      return {ok,doors,sign:b.sign.positions.length}
    }`)
  for(const lod of [0,1,2]){
    const {ok,doors,sign}=sample(b,fronts,lod)
    assert.ok(ok&&sign>0)
    assert.equal(doors.length,lod?0:1)
    for(const d of doors){
      assert.equal(d.kind,'shop')
      assert.equal(d.name,'Сільпо')
      assert.ok(Math.hypot(d.x-5674.16,d.z-2108.07)<.1&&d.nz>.99)
      for(let s=.3;s<6;s+=.25)assert.ok(!world.wall(d.x+d.nx*s,d.z+d.nz*s,.32))
      assert.ok(world.wall(d.x-d.nx,d.z-d.nz,.32))
    }
  }
})
