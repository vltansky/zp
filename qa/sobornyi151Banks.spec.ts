import assert from 'node:assert/strict'
import {test} from 'node:test'
import {chainFor} from '../src/chains.ts'
import {shopDoor,shopfronts,walls} from '../src/storefronts.ts'
import {importSource} from './mount.mjs'
import {packedWorld} from './packedWorld.ts'
import {surveyWorld} from './surveyWorld.ts'

const building=60908481
for(const [label,{world}] of [['packed',packedWorld],['survey',surveyWorld]] as const){
  test(label+' Sobornyi 151 has two bank entrances and the blue lottery between them',()=>{
    const b=world.city.buildings.find(b=>b.id===building)!
    const {a,end,length}=walls(b).find(w=>w.a===b.p[2]&&w.end===b.p[1])!
    const row=shopfronts.get(b)!.get(a)!
    const u=(end[0]-a[0])/length,v=(end[1]-a[1])/length
    assert.ok(-v>.6&&u<-.77)
    const selected=row.filter(s=>length-s.center<54).sort((s,t)=>t.center-s.center)
    assert.deepEqual(selected.map(s=>s.name),['ПриватБанк','Лотерея Золотий кубок','УкрСиббанк'])
    assert.deepEqual(selected.map(s=>chainFor(s.source)?.id),['privat',undefined,'ukrsib'])
    for(const [i,s] of selected.entries()){
      const t=shopDoor(s)
      assert.ok(Math.abs(length-t-[8.4,14.7,50][i])<.6,s.name)
      for(let d=.6;d<5;d+=.25){
        const x=a[0]+t*u-d*v,z=a[1]+t*v+d*u
        assert.ok(!world.wall(x,z,.3)&&!world.wet(x,z),s.name+' '+d)
      }
    }
  })
}

test('the two arches preserve glass at every distance and register each stepped door once',async()=>{
  const {sample}=await importSource(`
    import {buildingHooks} from './src/places/registry.ts'
    import {batches,Face} from './src/masonry.ts'
    import {doorways} from './src/doorways.ts'
    import {collectSlabs,settleSlabs} from './src/doorsteps.ts'
    export function sample(b,shop,lod,height){
      const m=batches(),doors=[],f=new Face(b.p[2],b.p[1],m)
      collectSlabs(m)
      doorways.set(m,doors)
      const grade=height(f.x+f.u*shop.center,f.z+f.v*shop.center)
      const ok=buildingHooks.get(b.id).storefront(f,shop,grade,b.id,lod,lod===0)
      settleSlabs(m,doors)
      return {ok,doors,glass:m.glass.positions.length,sign:m.sign.positions.length}
    }`)
  const {world}=packedWorld,b=world.city.buildings.find(b=>b.id===building)!
  for(const shop of shopfronts.get(b)!.get(b.p[2])!)for(const lod of [0,1,2]){
    const {ok,doors,glass,sign}=sample(b,shop,lod,world.height)
    assert.equal(ok,['УкрСиббанк','Лотерея Золотий кубок'].includes(shop.name))
    assert.equal(doors.length,ok&&lod===0?1:0)
    if(!ok)continue
    assert.ok(glass&&sign)
    for(const d of doors){
      assert.equal(d.name,shop.name)
      assert.equal(d.steps.length,2)
      for(const [x,z,,reach,top] of d.steps){
        const h=top-world.ground(x+reach*d.nx,z+reach*d.nz)
        assert.ok(h>0&&h<.45,d.name+' step '+h)
      }
    }
  }
})
