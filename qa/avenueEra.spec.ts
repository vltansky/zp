import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import {eraItems} from '../src/eraShops.ts'
import type {City} from '../src/types.ts'

const city:City=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8'))

test('avenue tenants independently dated after 2016 leave an unsigned frontage',()=>{
  const later=[8374416629,8944300601,9079560914,11169813219,12105418264]
  const original=city.items.filter(item=>item.node!==undefined&&later.includes(item.node))
  assert.equal(original.length,later.length)
  const era=eraItems(original,city.buildings)
  for(const item of original){
    const front=era.find(candidate=>candidate.p===item.p)
    assert.equal(front?.type,'frontage',`${item.name} (${item.node})`)
    assert.equal(front?.name,undefined)
  }
})

test('2016 names take the place of confirmed successors on the same avenue frontage',()=>{
  const names=new Map([[442085026,'Сільпо'],[1211691781,'Пицца Челентано']])
  const original=city.items.filter(item=>item.node!==undefined&&names.has(item.node))
  assert.equal(original.length,names.size)
  const era=eraItems(original,city.buildings)
  for(const item of era){
    if(item.node===undefined||!names.has(item.node))continue
    assert.equal(item.name,names.get(item.node))
    if(item.node===1211691781)assert.equal(item.retail,'restaurant')
  }
})
