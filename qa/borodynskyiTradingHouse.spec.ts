import assert from 'node:assert/strict'
import test from 'node:test'
import {importSource} from './mount.mjs'
import {surveyWorld} from './surveyWorld.ts'
import {packedWorld} from './packedWorld.ts'
import {roofDeck,roofTop} from '../src/roofTops.ts'
import {shopDoor,visibleFronts} from '../src/storefronts.ts'
import {house,slab,withTradingHouse} from '../src/places/scenery/borodynskyiTradingHouse.ts'

test('the low Borodynskyi shop row sits on the street side of the original slab',()=>{
  for(const {world,city} of [surveyWorld,packedWorld]){
    const b=world.city.buildings.find(b=>b.id===house)!
    const host=world.city.buildings.find(b=>b.id===slab)!
    assert.equal(withTradingHouse(world.city),world.city)
    assert.deepEqual(host.p,city.buildings.find(raw=>raw.id===slab)!.p)
    const roof=roofTop(world,b)
    assert.equal(roof.style.levels,1)
    assert.equal(roof.pitched,false)
    assert.equal(roofDeck(b,roof),roof.eaves)
    const fronts=visibleFronts(b)!
    assert.equal(fronts.size,1)
    assert.deepEqual(fronts.get(b.p[3])!.map(s=>s.name),['Бородинський торговий дім'])
    assert.equal(world.city.areas.filter(a=>a.id===house&&a.use==='forecourt').length,1)
    assert.ok(visibleFronts(host)?.get(host.p[3])?.every(shop=>shop.center<54))
  }
})

test('the lettering and entrance face the bus stop, with a clear path below the canopy',async()=>{
  const {sample}=await importSource(`
    import {doorways} from './src/doorways.ts'
    import {buildingHooks} from './src/places/registry.ts'
    import {batches} from './src/masonry.ts'
    import {shopfronts,clockwise} from './src/storefronts.ts'
    export function sample(building,fronts,lod,elevation){
      const b=batches(),doors=[]
      doorways.set(b,doors)
      shopfronts.set(building,fronts)
      const y=elevation(...building.p[0])
      const ok=buildingHooks.get(building.id).facade({building,b,ring:clockwise(building.p),
        bottom:y-2,y,top:y+4.9,elevation,lod})
      return {ok,doors,g:b.glass.positions,s:b.sign.positions}
    }`)
  const {world}=packedWorld,b=world.city.buildings.find(o=>o.id===house)!
  const front=visibleFronts(b)!,shop=front.get(b.p[3])![0]
  const [x,z]=b.p[3],[a,c]=b.p[2],w=Math.hypot(a-x,c-z),u=(a-x)/w,v=(c-z)/w
  for(const lod of [0,1,2]){
    const {ok,doors,g,s}=sample(b,front,lod,world.height)
    assert.ok(ok&&g.length&&g.every(Number.isFinite)&&s.every(Number.isFinite))
    const marks=[]
    for(let i=0;i<s.length;i+=12){
      if(Math.abs(s[i+7]-s[i+1])<1.7)continue
      marks.push(((s[i]+s[i+6])/2-x)*u+((s[i+2]+s[i+8])/2-z)*v)
    }
    assert.equal(marks.length,28)
    assert.ok(Math.abs((marks[1]+marks.at(-1)!)/2-shop.center)<.01)
    assert.deepEqual(doors.map((d:{name:string})=>d.name),lod?[]:[shop.name])
    for(const d of doors){
      assert.ok(d.nz>.5&&d.nx>.8)
      assert.ok(Math.abs((d.x-x)*u+(d.z-z)*v-shopDoor(shop))<.01)
      assert.ok(world.wall(d.x-d.nx,d.z-d.nz,.31))
      for(let t=.35;t<10;t+=.2)assert.ok(!world.wall(d.x+t*d.nx,d.z+t*d.nz,.31))
    }
  }
})
