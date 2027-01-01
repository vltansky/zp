import assert from 'node:assert/strict'
import test from 'node:test'
import {annex,entrance,slab,start,tenant,withCentralVarus} from '../src/places/scenery/varusCentral.ts'
import {visibleFronts} from '../src/storefronts.ts'
import {importSource} from './mount.mjs'
import {packedWorld} from './packedWorld.ts'
import {surveyWorld} from './surveyWorld.ts'

test('the supermarket on Central Boulevard occupies the projecting tram-side wing of number 7',()=>{
  for(const {world} of [packedWorld,surveyWorld]){
    const {city}=world,b=city.buildings.find(o=>o.id===annex)!
    assert.equal(withCentralVarus(city),city)
    const block=city.buildings.find(o=>o.id===slab)!
    assert.equal(block.number,'7')
    assert.equal(b.levels,1)
    const fronts=visibleFronts(b)!
    assert.equal(fronts.size,1)
    const [shop]=fronts.get(b.p[3])!
    assert.equal('node' in shop.source&&shop.source.node,tenant)
    assert.ok(Math.abs(shop.center+start-entrance)<.01)
    assert.ok(![...visibleFronts(block)?.values()??[]].flat().some(s=>s.name==='Varus'))
    assert.equal(city.areas.filter(a=>a.id===annex).length,1)
  }
})

test('VARUS letters and opening hours remain above the sliders at all three distances',async()=>{
  const {sample}=await importSource(`
    import {buildingHooks} from './src/places/registry.ts'
    import {doorways} from './src/doorways.ts'
    import {batches} from './src/masonry.ts'
    import {clockwise} from './src/storefronts.ts'
    export function sample(building,elevation,lod){
      const b=batches(),doors=[],y=elevation(...building.p[0])
      doorways.set(b,doors)
      const ok=buildingHooks.get(building.id)?.facade({building,b,ring:clockwise(building.p),
        bottom:y-2,y,top:y+3.43,elevation,lod})
      return {ok,doors,glass:b.glass.positions.length,sign:b.sign.positions}
    }`)
  const {world}=packedWorld,b=world.city.buildings.find(o=>o.id===annex)!
  for(const lod of [0,1,2]){
    const {ok,doors,glass,sign}=sample(b,world.height,lod)
    assert.ok(ok&&glass>0&&sign.every(Number.isFinite))
    assert.equal(sign.length,15*12)
    assert.deepEqual(doors.map((d:{name:string})=>d.name),lod?[]:['Varus'])
    for(const d of doors){
      assert.ok(d.nx>.6&&d.nz<-.7)
      assert.ok(world.wall(d.x-d.nx,d.z-d.nz,.31))
      for(let t=.35;t<8;t+=.2)assert.ok(!world.wall(d.x+t*d.nx,d.z+t*d.nz,.31))
    }
  }
})
