import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World,size} from '../src/geography.ts'
import {besideAvenue} from '../src/avenueTrees.ts'
import {yardTree} from '../src/doorPlan.ts'
import {groveWear} from '../src/groveWear.ts'
import {decodeCrowns} from '../src/treeSurvey.ts'
import type {City} from '../src/types.ts'

const world=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()) as City)

// Class: surveyed yard crowns by typed avenue homes (docs/places/grove-wear.md).
// Closed-canopy trees wear the grass to earth; open ones get a lighter scuff.
function census(world:World){
  let yard=0,worn=0,closed=0
  for(const [i,j,code] of world.city.trees?.pages??[]){
    const cell=world.at(i,j),wear=groveWear(world,cell)
    for(const [x,z,h] of decodeCrowns(i,j,code))if(h>=7&&yardTree(world,x,z)&&!besideAvenue(cell.edges,x,z))yard++
    for(const t of wear){
      worn++
      if(t.closed)closed++
      assert.ok(yardTree(world,t.x,t.z),`wear at ${t.x},${t.z} outside the yard class`)
      // paintGroveWear reads only the 3x3 neighbour pages: a stamp wider than
      // a page would be cut at the gutter of the page two steps away.
      assert.ok(t.r*1.25<size,`stamp ${t.r} m outgrows a page`)
    }
  }
  assert.equal(worn,yard)
  assert.ok(yard>1500,`${yard} yard trees`)
  return {yard,closed}
}

test('grove wear follows the change from isolated peaks to connected courtyard canopy',()=>{
  const baseline=census(new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(true,false),'base64')).toString()) as City))
  const current=census(world)
  // The pre-fill survey had about one in five crowns under closed canopy.
  assert.ok(baseline.closed/baseline.yard>.12&&baseline.closed/baseline.yard<.25)
  assert.ok(current.yard>baseline.yard)
  assert.ok(current.closed/current.yard>.55&&current.closed/current.yard<.8,JSON.stringify(current))
})

test('open yard trees have no yard crown inside the closure distance',()=>{
  for(const [i,j] of world.city.trees?.pages??[])for(const t of groveWear(world,world.at(i,j))){
    if(t.closed)continue
    for(const u of groveWear(world,world.at(i,j)))if(u!==t)assert.ok(Math.hypot(u.x-t.x,u.z-t.z)>=(u.r+t.r)/.45*.6-1e-9)
  }
})
