import assert from 'node:assert/strict'
import test from 'node:test'
import {importSource} from './mount.mjs'
import {surveyWorld} from './surveyWorld.ts'
import {packedWorld} from './packedWorld.ts'
import {roofDeck,roofTop} from '../src/roofTops.ts'
import {shopfronts} from '../src/storefronts.ts'
import {chainFor} from '../src/chains.ts'
import {zaitseva24} from '../src/places/scenery/zaitsevaAtb.ts'

test('Zaitseva 24 keeps the two street shops and one flat roof in both worlds',()=>{
  for(const {city,world} of [surveyWorld,packedWorld]){
    const b=world.city.buildings.find(b=>b.id===zaitseva24)!
    assert.deepEqual(b.p,city.buildings.find(raw=>raw.id===b.id)!.p)
    const roof=roofTop(world,b),grade=b.p.reduce((sum,q)=>sum+world.height(...q)/4,0)
    assert.ok(roof.style.brick&&!roof.pitched)
    assert.ok(Math.abs(roof.eaves-grade-24.06)<.01)
    assert.equal(roofDeck(b,roof),roof.eaves)
    const row=shopfronts.get(b)!.get(b.p[3])!
    assert.deepEqual(row.map(s=>s.name).sort(),['АТБ','Буклет'])
    assert.equal(chainFor(row.find(s=>s.name==='АТБ')!.source)?.id,'atb')
  }
})

test('three courses of openings stay above both entrances through all detail tiers',async()=>{
  const {sample}=await importSource(`
    import {doorways} from './src/doorways.ts'
    import {buildingHooks} from './src/places/registry.ts'
    import {batches} from './src/masonry.ts'
    import {shopfronts,clockwise} from './src/storefronts.ts'
    export function sample(building,fronts,lod){
      const b=batches(),doors=[]
      doorways.set(b,doors)
      shopfronts.set(building,fronts)
      const ok=buildingHooks.get(building.id).facade({b,building,ring:clockwise(building.p),
        bottom:-1,y:0,top:24.06,elevation:()=>0,lod})
      const g=b.glass.positions,rows=new Map()
      for(let i=1;i<g.length;i+=12){
        if(Math.abs(g[i+6]-g[i]-.91)>.01)continue
        const h=Math.round(g[i]*100)
        rows.set(h,(rows.get(h)??0)+1)
      }
      return {ok,doors,rows:[...rows]}
    }`)
  const {world}=packedWorld,b=world.city.buildings.find(b=>b.id===zaitseva24)!
  for(const lod of [0,1,2]){
    const {ok,doors,rows}=sample(b,shopfronts.get(b),lod)
    assert.ok(ok)
    assert.deepEqual(rows,[[1090,17],[1655,17],[2220,17]])
    assert.deepEqual(doors.map((d:{name:string})=>d.name).sort(),lod?[]:['АТБ','Буклет'])
    for(const {x,z,nx,nz} of doors){
      assert.ok(nx>.7&&nz>.5)
      for(let d=.5;d<=4;d+=.25)assert.ok(!world.wall(x+nx*d,z+nz*d,.32))
    }
  }
})
