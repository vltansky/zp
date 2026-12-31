import assert from 'node:assert/strict'
import {test} from 'node:test'
import {shopfronts,pavedFronts} from '../src/storefronts.ts'
import {roofDeck,roofTop} from '../src/roofTops.ts'
import {packedWorld} from './packedWorld.ts'
import {importSource} from './mount.mjs'

const {world}=packedWorld
const b=world.city.buildings.find(b=>b.id===311086221)!
const fronts=shopfronts.get(b)!

test('the two Symchycha 57 pins each supply one named frontage, without a second unsigned pharmacy',()=>{
  assert.equal(b.roof,'hipped')
  assert.equal(roofDeck(b,roofTop(world,b)),undefined)
  const ids=[3166315683,13313040969]
  const pins=world.city.items.filter(i=>ids.includes(i.node!))
  assert.equal(pins.length,2)
  for(const [node,name] of [[3166315683,'ПриватБанк'],[13313040969,'Аптека']] as const){
    const pin=pins.find(i=>i.node===node)!
    assert.equal(pin.name,name)
    assert.equal(pin.type,'shop')
    assert.equal(fronts.get(b.p[3])!.filter(f=>'node' in f.source&&f.source.node===pin.node&&f.name===name).length,1)
  }
  assert.equal(fronts.size,1)
  assert.equal([...pavedFronts(b)!.values()].flat().length,2)
})

test('the bank and pharmacy share the arched street wall, with a separate stair behind',async()=>{
  const {sample}=await importSource(`
    import {batches} from './src/masonry.ts'
    import {doorways} from './src/doorways.ts'
    import {shopfronts,clockwise} from './src/storefronts.ts'
    import {buildingHooks} from './src/places/registry.ts'
    export function sample(building,entries,lod){
      const b=batches(),doors=[]
      doorways.set(b,doors)
      shopfronts.set(building,entries)
      const ok=buildingHooks.get(building.id).facade({b,building,ring:clockwise(building.p),lod,bottom:-1,y:0,top:7.54,elevation:()=>0})
      return {ok,doors}
    }`)
  for(const lod of [0,1,2]){
    const {ok,doors}=sample(b,fronts,lod)
    assert.ok(ok)
    if(lod)continue
    const stores=doors.filter(({kind}:{kind:string})=>kind==='shop')
    assert.deepEqual(stores.map(({name}:{name:string})=>name),['ПриватБанк','Аптека'])
    assert.ok(Math.abs(Math.hypot(stores[1].x-stores[0].x,stores[1].z-stores[0].z)-3.3)<.01)
    assert.equal(doors.length,3)
    for(const {kind,x,z,nz,nx} of doors){
      assert.ok(kind==='shop'?nz>.91:nz<-.91)
      for(let d=.32;d<5;d+=.25)assert.ok(!world.wall(x+nx*d,z+nz*d,.3))
    }
  }
})
