import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import {eraItems} from '../src/eraShops.ts'
import type {City} from '../src/types.ts'
import tenants from '../data/sobornyiEraTenants.json' with {type:'json'}

const city:City=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8'))

test('avenue tenants independently dated after 2016 leave an unsigned frontage',()=>{
  // Every dated or panorama-checked successor in the list, not a sample.
  const later=tenants.later.map(t=>t.node)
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
  const names=new Map(tenants.renamed.map(t=>[t.node,t.name]))
  const retail=new Map(tenants.renamed.map(t=>[t.node,t.retail]))
  const original=city.items.filter(item=>item.node!==undefined&&names.has(item.node))
  assert.equal(original.length,names.size)
  const era=eraItems(original,city.buildings)
  for(const item of era){
    if(item.node===undefined||!names.has(item.node))continue
    assert.equal(item.name,names.get(item.node))
    assert.equal(item.retail,retail.get(item.node))
  }
})
