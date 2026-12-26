import {importSource} from './mount.mjs'
import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {World} from '../src/geography.ts'
import {shopDoor,shopfronts,walls} from '../src/storefronts.ts'
import type {City} from '../src/types.ts'

test('the two documented shops at 220 face their own streets with clear approaches',async()=>{
  const world=new World(JSON.parse(readFileSync('data/city.json','utf8')) as City)
  const building=world.city.buildings.find(b=>b.id===163553722)!
  const {Face,batches,towerShopFront,shopMark,poster}=await importSource(`
    export {batches,Face} from './src/masonry.ts'
    export {towerShopFront} from './src/avenueEvenTowerFront.ts'
    export {shopMark} from './src/chains.ts'
    export {poster} from './src/chainFront.ts'`)
  const fronts=shopfronts.get(building)
  for(const [vertex,name,minimumWidth] of [[0,'Алло',11],[3,'Золотий Вік',9.5]] as const){
    const wall=walls(building).find(w=>w.a===building.p[vertex])!
    const shops=fronts?.get(wall.a)??[]
    assert.equal(shops.length,1,name)
    const [shop]=shops
    assert.equal(shop.name,name)
    assert.ok(shop.width>=minimumWidth)
    // The old signs used partial cells. Today's sheet has one whole logo per cell.
    for(const near of [false,true]){
      const b=batches(),expected=batches(),f=new Face(wall.a,wall.end,expected)
      assert.ok(towerShopFront(new Face(wall.a,wall.end,b),shop,0,near))
      shopMark(f,vertex===0?'allo':'gold',0,0,4,1,0)
      assert.deepEqual(b.sign.uvs.slice(0,8),expected.sign.uvs)
      if(vertex===0&&near){
        poster(f,'allo',0,0,1,1)
        poster(f,'allo',0,0,1,1)
        assert.deepEqual(b.sign.uvs,expected.sign.uvs)
      }
      if(vertex===3){
        shopMark(f,'allo',0,0,4,1,0)
        assert.deepEqual(b.sign.uvs.slice(-8),expected.sign.uvs.slice(-8))
      }
    }
    const door=shopDoor(shop)
    const u=(wall.end[0]-wall.a[0])/wall.length,v=(wall.end[1]-wall.a[1])/wall.length
    for(const d of [.75,1.3,1.85]){
      const x=wall.a[0]+u*door-v*d,z=wall.a[1]+v*door+u*d
      assert.ok(!world.wall(x,z,.32),name)
      assert.ok(!world.wet(x,z),name)
    }
  }
})
