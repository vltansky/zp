import {packedWorld} from './packedWorld.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import {partyWall,pavedFronts,transferFronts,walls} from '../src/storefronts.ts'
import type {Building} from '../src/types.ts'

// The browser payload, not city.json: edge scenery only exists there.
const {world}=packedWorld
const signs=(b:Building)=>[...pavedFronts(b)??[]].flatMap(([a,list])=>{
  const wall=walls(b).find(w=>w.a===a)!
  return list.map(f=>{
    const k=f.center/wall.length
    return `${f.name||'vacant'} ${(a[0]+(wall.end[0]-a[0])*k).toFixed(1)} ${(a[1]+(wall.end[1]-a[1])*k).toFixed(1)}`
  })
})

test('render pages keep every front on full edge-scenery outlines',()=>{
  const outlines=new Map(world.city.scenery!.outlines)
  const originals=new Map(world.city.buildings.filter(b=>outlines.has(b.id)).map(b=>[b.id,b]))
  const copies=new Set<number>()
  for(const cell of world.cells.values())for(const b of cell.buildings){
    const original=originals.get(b.id)
    if(!original||b.p!==outlines.get(b.id))continue
    copies.add(b.id)
    assert.deepEqual(signs(b),signs(original),String(b.id))
  }
  assert.ok(copies.size>0)
  assert.deepEqual(copies,new Set(originals.keys()))
})

test('storefronts survive a copied ring with new wall keys even when the map edge has no shops',()=>{
  // The former western seam is now inside the map. Exercise real shop
  // fronts independently of which footprints straddle the new boundary.
  const shops=world.city.buildings.filter(b=>pavedFronts(b)?.size).slice(0,4)
  assert.equal(shops.length,4)
  for(const b of shops){
    const copy:Building={...b,p:b.p.map(([x,z])=>[x,z])}
    transferFronts(b,copy)
    assert.ok(signs(b).length)
    assert.deepEqual(signs(copy),signs(b))
  }
})

test('no front sits on a party wall',()=>{
  const nearby=(p:readonly [number,number])=>world.near(...p).walls
  for(const b of world.city.buildings)for(const [a,list] of pavedFronts(b)??[]){
    const {end}=walls(b).find(w=>w.a===a)!
    for(const f of list)assert.ok(!partyWall(b,a,end,f.center,nearby),`${b.id} ${f.name}`)
  }
})
