import assert from 'node:assert/strict'
import test from 'node:test'
import {gunzipSync} from 'node:zlib'
import {World} from '../src/geography.ts'
import {partyWall,pavedFronts,walls} from '../src/storefronts.ts'
import {cityPayload} from '../cityPayload.mjs'
import type {Building} from '../src/types.ts'

// The browser payload, not city.json: edge scenery only exists there.
const world=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()))
const signs=(b:Building)=>[...pavedFronts(b)??[]].flatMap(([a,list])=>{
  const wall=walls(b).find(w=>w.a===a)!
  return list.map(f=>{
    const k=f.center/wall.length
    return `${f.name||'vacant'} ${(a[0]+(wall.end[0]-a[0])*k).toFixed(1)} ${(a[1]+(wall.end[1]-a[1])*k).toFixed(1)}`
  })
})

test('render pages keep every front on full edge-scenery outlines',()=>{
  const originals=new Map(world.city.buildings.map(b=>[b.id,b]))
  let copies=0
  for(const cell of world.cells.values())for(const b of cell.buildings){
    const original=originals.get(b.id)
    if(!original||original===b||!pavedFronts(original))continue
    copies++
    assert.deepEqual(signs(b),signs(original),String(b.id))
  }
  // Бридж, Нова Пошта №3, Мадлен and the vacant АТБ front, as of the 2016 survey.
  assert.ok(copies>=4,String(copies))
})

test('no front sits on a party wall',()=>{
  const nearby=(p:readonly [number,number])=>world.near(...p).walls
  for(const b of world.city.buildings)for(const [a,list] of pavedFronts(b)??[]){
    const {end}=walls(b).find(w=>w.a===a)!
    for(const f of list)assert.ok(!partyWall(b,a,end,f.center,nearby),`${b.id} ${f.name}`)
  }
})
