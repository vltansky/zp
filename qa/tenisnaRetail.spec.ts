import {test} from 'node:test'
import assert from 'node:assert/strict'
import {surveyWorld} from './surveyWorld.ts'
import {importSource} from './mount.mjs'
import {shopfronts} from '../src/storefronts.ts'
import {roofDeck,roofTop} from '../src/roofTops.ts'
import {buildingStyle} from '../src/buildingStyle.ts'
import {arcade,supermarket} from '../src/places/scenery/tenisnaPlan.ts'
import {inArea} from '../src/geography.ts'

const {world,city}=surveyWorld
test('two-floor single-tenant supermarkets include the ATB facing the Tenisna trading row',()=>{
  const single=world.city.buildings.filter(b=>b.shop==='supermarket'&&b.levels===2
    &&[...shopfronts.get(b)?.values()??[]].flat().length===1)
  assert.deepEqual(single.map(b=>b.id).sort(),[164033390,supermarket])
  const atb=single.find(b=>b.id===supermarket)!
  const silpo=single.find(b=>b.id===164033390)!
  assert.equal([...shopfronts.get(silpo)!.values()].flat()[0].name,'Сільпо')
  assert.equal(shopfronts.get(atb)!.get(atb.p[0])![0].name,'АТБ-Маркет')
  const row=world.city.buildings.find(b=>b.id===arcade)!
  assert.ok(!shopfronts.has(row))
  const later=city.items.find(i=>i.node===14379699306)!
  assert.equal(world.city.items.find(i=>i.p===later.p)?.type,'frontage')
  for(const b of [row,atb]){
    const style=buildingStyle(b)
    assert.equal(style.levels,2)
    assert.ok(!style.domesticBalconies)
    assert.deepEqual(b.p,city.buildings.find(raw=>raw.id===b.id)!.p)
  }
})

test('one ATB entrance and five period arcade doors face Tenisna, only ATB has roof aerials',async()=>{
  const {sample}=await loadFacade()
  for(const id of [supermarket,arcade]){
    const b=world.city.buildings.find(b=>b.id===id)!
    const apron=world.city.areas.find(a=>a.id===-id)!
    if(id===arcade)assert.equal(b.material,'brick')
    for(const lod of [0,1,2]){
      const {ok,doors,peak}=sample(b,shopfronts.get(b),lod)
      assert.ok(ok)
      assert.equal(peak>10,id===supermarket)
      if(lod)continue
      assert.equal(doors.length,id===supermarket?1:5)
      assert.deepEqual(doors.map((d:{name?:string})=>d.name),id===supermarket?['АТБ-Маркет']:
        ['М’ясний',undefined,undefined,'Pit Stop','Меблі'])
      for(const {x,z,nx,nz} of doors){
        assert.ok(id===supermarket?nx<-.9:nx>.9)
        for(let d=.35;d<=4.9;d+=.25){
          assert.ok(inArea(x+nx*d,z+nz*d,apron))
          assert.ok(!world.wall(x+nx*d,z+nz*d,.32))
        }
      }
    }
  }
})

test('all three photographed houses across from the palace have three brick storeys under a pitched roof',()=>{
  for(const id of [311086320,311086418,311086585]){
    const b=world.city.buildings.find(b=>b.id===id)!
    const roof=roofTop(world,b)
    assert.equal(roof.style.levels,3,String(id))
    assert.ok(roof.style.brick&&roof.pitched,String(id))
    assert.equal(roofDeck(b,roof),undefined,String(id))
    assert.deepEqual(b.p,city.buildings.find(raw=>raw.id===id)!.p)
  }
})

test('the two mixed houses have separate shop doors facing Tenisna and one stair in each yard',async()=>{
  const {packedWorld:{world}}=await import('./packedWorld.ts')
  const {sample}=await loadFacade()
  for(const id of [311086585,311086418]){
    const b=world.city.buildings.find(b=>b.id===id)!
    const apron=world.city.areas.find(a=>a.id===-id)!
    assert.equal(buildingStyle(b).levels,3)
    assert.equal(shopfronts.get(b)?.size??0,0)
    for(const lod of [0,1,2]){
      const {ok,doors,rows}=sample(b,undefined,lod)
      assert.ok(ok)
      // Nine bays along each long wall, three on each end. Shops replace
      // the front row and the stair takes one window on the yard side.
      assert.deepEqual(rows,[14,24,24],id+' lod '+lod)
      assert.equal(doors.length,lod?1:6)
      let stairs=0
      for(const {kind,name,x,z,nx,nz} of doors){
        if(kind==='stair')stairs++
        else assert.equal(kind,'shop')
        assert.equal(name,undefined)
        assert.ok(kind==='shop'?nx<-.9:nx>.9)
        for(let d=.35;d<=4.9;d+=.25){
          if(kind==='shop')assert.ok(inArea(x+nx*d,z+nz*d,apron))
          assert.ok(!world.wall(x+nx*d,z+nz*d,.32))
        }
      }
      assert.equal(stairs,1)
    }
  }
})

function loadFacade(){
  return importSource(`
    import {buildingStyle} from './src/buildingStyle.ts'
    import {doorways} from './src/doorways.ts'
    import {buildingHooks} from './src/places/registry.ts'
    import {batches} from './src/masonry.ts'
    import {shopfronts,clockwise} from './src/storefronts.ts'
    export function sample(building,fronts,lod){
      const b=batches(),doors=[]
      doorways.set(b,doors)
      if(fronts)shopfronts.set(building,fronts)
      const {levels,rise}=buildingStyle(building)
      const ok=buildingHooks.get(building.id).facade({b,building,ring:clockwise(building.p),
        bottom:-1,y:0,top:levels*rise+.66,elevation:()=>0,lod})
      const peak=Math.max(...b.plain.positions.filter((_,i)=>i%3===1))
      // Count the four-vertex residential panes, excluding glazed shop doors.
      const rows=Array(levels).fill(0),glass=b.glass.positions
      for(let i=1;i<glass.length;i+=12)if(Math.abs(glass[i+6]-glass[i]-1.68)<.01)rows[Math.floor(glass[i]/rise)]++
      return {ok,doors,peak,rows}
    }`)
}
