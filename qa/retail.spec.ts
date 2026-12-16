import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {World} from '../src/geography.ts'
import {shopfronts} from '../src/storefronts.ts'
import {displayKind,fascia,retailStyle} from '../src/retail.ts'
import type {City} from '../src/types.ts'

const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
const world=new World(city)
const shops=world.city.buildings.flatMap(b=>[...shopfronts.get(b)?.values()??[]].flat())

test('retail keeps mapped names and categories at existing addresses',()=>{
  assert.equal(shops.length,619)
  for(const [name,kind] of [['Lviv Croissants','bake'],['Щасливі ніжки','studio'],['Coffee Life','cafe'],['Шара','pharmacy'],['ZEPHYR STORE - Інтернет-магазин','clothes'],['Thrash! Траш!','market']]){
    const r=shops.find(s=>s.name===name)!
    assert.equal(displayKind(r.source),kind,name)
  }
  assert.equal(displayKind({type:'shop',p:[1,1],name:'Аптека'}),'general')
  assert.equal(displayKind({type:'retail',id:1,p:[],shop:'bakery'}),'bake')
  for(const shop of shops){
    const style=retailStyle(shop.source,207)
    assert.ok(style.index>=0&&style.index<8)
    assert.equal(style.index,retailStyle(shop.source,302).index)
  }
})

test('a rising sidewalk cannot hide the fascia behind the next balcony',()=>{
  const b=world.city.buildings.find(b=>b.id===118587482)!
  const y=b.p.reduce((sum,p)=>sum+world.height(...p),0)/b.p.length
  const ground=world.height(149,-178)
  const available=y+3.05+.1-ground
  const low=fascia(available)
  assert.ok(low.projection>1.12)
  assert.ok(low.base>=2.2)
  assert.ok(fascia(4.25).projection<.7)
})

test('the two documented Sobornyi 196 displays share one uninterrupted footway',async()=>{
  const {pavedRuns}=await import('../src/retail.ts')
  const b=world.city.buildings.find(b=>b.id===47497952)!
  const front=shopfronts.get(b)!.get(b.p[0])!
  const snapshot=front.map(r=>r.center)
  const runs=pavedRuns(front)
  assert.equal(runs.length,1)
  assert.ok(runs[0][0]<61&&runs[0][1]>72)
  assert.deepEqual(front.map(r=>r.center),snapshot)
  assert.deepEqual(pavedRuns(front.slice(0,1)),[])
  assert.deepEqual(pavedRuns([front[0],front[2]]),[])
})
