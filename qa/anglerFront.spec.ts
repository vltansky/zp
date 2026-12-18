import assert from 'node:assert/strict'
import test from 'node:test'
import * as storefronts from '../src/storefronts.ts'
import type {Frontage} from '../src/storefronts.ts'
import type {Building,City,Item} from '../src/types.ts'

const flagman:Frontage={
  center:12,width:7.9,name:'Flagman',
  source:{type:'shop',p:[0,0],name:'Flagman',node:8374415744},
}

test('only the mapped Flagman branch puts the door right of center',()=>{
  assert.equal(storefronts.shopDoor(flagman),13.42)
  const other={...flagman,source:{...flagman.source,node:123}}
  assert.equal(storefronts.shopDoor(other),other.center-other.width/2+.816)
})

test('the wider Flagman frontage retains its mapped center',()=>{
  const wall:Building={id:1,type:'apartments',p:[[0,0],[0,10],[30,10],[30,0]]}
  const item:Item={type:'shop',p:[12,0],name:'Flagman',node:8374415744}
  const city={places:[],buildings:[wall],items:[item]} as unknown as City
  storefronts.indexShops(city,()=>[wall],()=>0)
  const shop=[...storefronts.shopfronts.get(wall)!.values()].flat()[0]
  assert.equal(shop.width,7.9)
  assert.equal(shop.center,18)
})

test('raised fascia reserves space above the whole printed frontage',async()=>{
  const {frontageTop}=await import('../src/retail.ts')
  assert.ok(frontageTop([{...flagman,grade:40}],flagman.center-4.7,3.04,43)>44.49)
  assert.equal(frontageTop([{...flagman,grade:40}],flagman.center+6,3.04,43),-Infinity)
})
