import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World,inside} from '../src/geography.ts'

const world=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()))
test('orphaned OSM parts close the cinema, court and college wing exactly once',()=>{
  for(const [id,levels,x,z] of [[9298375,9,2403,1177],[9298376,8,2386,1185],
    [9298377,6,2355.5,1258.6],[9298378,4,2380,1260],[1354163112,1,990,168]]){
    const owners=world.city.buildings.filter(b=>inside(x,z,b.p))
    assert.deepEqual(owners.map(b=>[b.id,b.levels]),[[id,levels]])
    assert.ok(world.wall(x,z,.3))
  }
  for(const [x,z] of [[2353,1273],[2326,1280],[2371,1294],[1002,146]])assert.ok(!world.wall(x,z,.3))
})

test('the cinema landing meets the stair and stops vehicles without blocking pedestrians',()=>{
  const a=world.approaches.find(a=>a.buildingId===9298377)
  assert.ok(a)
  const x=a.x-a.v,z=a.z+a.u
  assert.ok(!world.wall(x,z,.32))
  assert.ok(world.wall(x,z,1))
  assert.equal(a.ground(x,z,world.height(x,z)),a.floor)
  const u=a.x-a.v*3.1,v=a.z+a.u*3.1
  assert.ok(Math.abs(a.ground(u,v,world.height(u,v))-world.height(u,v))<.18)
})
