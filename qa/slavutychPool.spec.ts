import assert from 'node:assert/strict'
import test from 'node:test'
import {packedWorld} from './packedWorld.ts'
import {importSource} from './mount.mjs'

test('Slavutych keeps the pool hall glazing on Krakivska at every distance',async()=>{
  const w=packedWorld.world
  const pool=w.city.buildings.find(b=>b.id===109101370)!
  assert.equal(pool.name,'Славутич')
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
      const p=b.glass.positions
      let width=0
      for(let i=0;i<p.length;i+=12){
        const ys=[p[i+1],p[i+4],p[i+7],p[i+10]]
        const xs=[p[i],p[i+3],p[i+6],p[i+9]]
        if(p[i+2]>2151&&Math.max(...ys)-Math.min(...ys)>4)width+=Math.max(...xs)-Math.min(...xs)
      }
      return {ok,doors,width,residential:b.glass.residential}
    }`)
  for(const lod of [0,1,2]){
    const {ok,doors,width,residential}=sample(pool,lod)
    assert.ok(ok&&!residential&&width>34&&width<39)
    assert.equal(doors.length,lod?0:7)
    for(const d of doors){
      assert.equal(d.kind,'door')
      assert.ok(!w.wall(d.x+d.nx,d.z+d.nz,.32))
      assert.ok(w.wall(d.x-d.nx,d.z-d.nz,.32))
    }
  }
})
