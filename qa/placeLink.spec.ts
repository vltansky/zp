import assert from 'node:assert/strict'
import test from 'node:test'
import {readChanges} from '../changelog.mjs'
import {inside} from '../src/geography.ts'
import {placeLink} from '../src/placeLink.ts'
import {surveyWorld} from './surveyWorld.ts'

const {world}=surveyWorld

test('every change with a map point has a link that ends outdoors, beside the place',()=>{
  const points=readChanges().flatMap(e=>e.points??[])
  assert.ok(points.length>300)
  for(const [x,z] of points){
    const place=placeLink(`at/${x}/${z}`,world)
    assert.ok(place,'no spot for '+[x,z])
    assert.deepEqual(place.target,[x,z])
    assert.ok(Math.hypot(place.p[0]-x,place.p[1]-z)<250,'too far from '+[x,z])
    assert.ok(!world.city.buildings.some(b=>inside(place.p[0],place.p[1],b.p)),'indoors at '+place.p)
  }
})

test('other fragments and points outside the city are left alone',()=>{
  for(const key of ['','festival','at','at/1','at/1/2/3','at/NaN/2','at/1e3/2','at/99999/0','at/0/-99999','photo/Clear/1/2'])
    assert.equal(placeLink(key,world),undefined,key)
})
