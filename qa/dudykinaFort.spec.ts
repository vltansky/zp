import assert from 'node:assert/strict'
import test from 'node:test'
import {importSource} from './mount.mjs'
import {surveyWorld} from './surveyWorld.ts'
import {packedWorld} from './packedWorld.ts'
import {roofDeck,roofTop} from '../src/roofTops.ts'
import {shopDoor,visibleFronts} from '../src/storefronts.ts'
import {fort,withDudykinaFort} from '../src/places/scenery/dudykinaFort.ts'

test('Dudykina 28 retains its corner outline, low roof and single August supermarket pin',()=>{
  for(const {world,city} of [surveyWorld,packedWorld]){
    const b=world.city.buildings.find(b=>b.id===fort)!
    assert.equal(withDudykinaFort(world.city),world.city)
    assert.deepEqual(b.p,city.buildings.find(raw=>raw.id===fort)!.p)
    const roof=roofTop(world,b)
    assert.equal(roof.style.levels,3)
    assert.equal(roofDeck(b,roof),roof.eaves)
    assert.ok(roof.eaves-roof.base<13.5)
    const fronts=visibleFronts(b)!
    assert.equal(fronts.size,1)
    assert.deepEqual(fronts.get(b.p[0])!.map(s=>s.name),['Сільпо'])
    assert.equal(world.city.areas.filter(a=>a.id===-fort&&a.use==='forecourt').length,1)
    const lots=world.city.areas.filter(a=>a.parking&&[-fort,-fort-1].includes(a.parking.id))
    assert.equal(lots.length,2)
    for(const lot of lots)for(const [x,z] of lot.parking!.cars){
      assert.ok(world.near(x,z).parked.some(c=>c.x===x&&c.z===z))
    }
  }
})

test('the Silpo fascia is left of its door and Fort opens on the other wing',async()=>{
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
        bottom:y-2,y,top:y+12.66,elevation,lod})
      return {ok,doors,g:b.glass.positions,s:b.sign.positions}
    }`)
  const {world}=packedWorld,b=world.city.buildings.find(o=>o.id===fort)!
  const front=visibleFronts(b)!,shop=front.get(b.p[0])![0]
  const [x,z]=b.p[0],[a,c]=b.p[10],w=Math.hypot(a-x,c-z),u=(a-x)/w,v=(c-z)/w
  for(const lod of [0,1,2]){
    const {ok,doors,g,s}=sample(b,front,lod,world.height)
    assert.ok(ok&&g.length&&g.every(Number.isFinite)&&s.every(Number.isFinite))
    const marks=[]
    for(let i=0;i<s.length;i+=12){
      if(Math.hypot(s[i]-s[i+3],s[i+2]-s[i+5])<4)continue
      marks.push(((s[i]+s[i+6])/2-x)*u+((s[i+2]+s[i+8])/2-z)*v)
    }
    assert.equal(marks.length,1)
    assert.ok(Math.abs(marks[0]-w*.55)<.01&&shopDoor(shop)>marks[0]+7)
    assert.deepEqual(doors.map((d:{name:string})=>d.name),lod?[]:['ФОРТ','Сільпо'])
    for(const d of doors){
      assert.ok(d.nz>.5&&(d.name==='Сільпо'?d.nx<-.7:d.nx>.5))
      assert.ok(world.wall(d.x-d.nx,d.z-d.nz,.31))
      for(let t=.35;t<12;t+=.2)assert.ok(!world.wall(d.x+t*d.nx,d.z+t*d.nz,.31))
    }
  }
})
