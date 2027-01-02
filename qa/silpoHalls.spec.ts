import assert from 'node:assert/strict'
import test from 'node:test'
import {inside} from '../src/planar.ts'
import {withSilpoHalls} from '../src/places/scenery/silpoHalls.ts'
import {visibleFronts} from '../src/storefronts.ts'
import {importSource} from './mount.mjs'
import {packedWorld} from './packedWorld.ts'
import {surveyWorld} from './surveyWorld.ts'

const halls=[
  [164033390,1,33.26,32.95,[.55]],
  [231018582,2,37.17,92.21,[.19,.81]]
] as const

test('one supermarket shell and one signed frontage survive in both city payloads',()=>{
  for(const {world:{city}} of [surveyWorld,packedWorld]){
    assert.equal(withSilpoHalls(city),city)
    assert.ok(!city.buildings.some(b=>b.id===93000051236))
    for(const [id,edge,width,depth] of halls){
      const [b,...duplicates]=city.buildings.filter(b=>b.id===id)
      assert.ok(b&&!duplicates.length)
      const [x,z]=b.p[edge],[a,c]=b.p[edge-1],[r,s]=b.p[edge+1]
      assert.ok(Math.abs(Math.hypot(a-x,c-z)-width)<.01)
      assert.ok(Math.abs(Math.hypot(r-x,s-z)-depth)<.01)
      assert.equal(visibleFronts(b)?.size,1)
      assert.deepEqual(visibleFronts(b)?.get(b.p[edge])?.map(shop=>shop.name),['Сільпо'])
      assert.equal(city.areas.filter(o=>o.id===-id&&o.use==='forecourt').length,1)
      assert.ok(!city.buildings.some(t=>t!==b&&t.p.some(p=>inside(...p,b.p))))
    }
  }
})

test('the signed street wall keeps its doors clear of both parked cars and service traffic',async()=>{
  const {sample}=await importSource(`
    import {doorways} from './src/doorways.ts'
    import {batches} from './src/masonry.ts'
    import {shopfronts,clockwise} from './src/storefronts.ts'
    import {buildingHooks} from './src/places/registry.ts'
    export function sample(building,entries,lod,elevation){
      const b=batches(),doors=[]
      doorways.set(b,doors)
      shopfronts.set(building,entries)
      const y=elevation(...building.p[0])
      const ok=buildingHooks.get(building.id).facade({b,building,ring:clockwise(building.p),lod,bottom:y-2,y,top:y+12,elevation})
      return {ok,doors,glass:b.glass.positions,sign:b.sign.positions}
    }`)
  const {world}=packedWorld
  for(const [id,edge,w,,offsets] of halls){
    const b=world.city.buildings.find(o=>o.id===id)!
    const [x,z]=b.p[edge],[a,c]=b.p[edge-1],u=(a-x)/w,v=(c-z)/w
    for(const lod of [0,1,2]){
      const {ok,doors,glass,sign}=sample(b,visibleFronts(b),lod,world.height)
      assert.ok(ok&&sign.length&&glass.length&&sign.every(Number.isFinite)&&glass.every(Number.isFinite))
      assert.equal(doors.length,lod?0:offsets.length)
      for(const [i,d] of doors.entries()){
        assert.equal(d.name,'Сільпо')
        assert.ok(Math.hypot(d.x-x-u*w*offsets[i]+.2*v,d.z-z-v*w*offsets[i]-.2*u)<.01)
        assert.ok(Math.abs(d.nx+v)<.001&&Math.abs(d.nz-u)<.001)
        assert.ok(world.wall(d.x-d.nx,d.z-d.nz,.32))
        for(let t=.35;t<(id===164033390?17:6);t+=.2)assert.ok(!world.wall(d.x+t*d.nx,d.z+t*d.nz,.32))
      }
    }
  }
})
