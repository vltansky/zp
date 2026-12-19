import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World} from '../src/geography.ts'
import {typed} from '../src/doorPlan.ts'
import type {City} from '../src/types.ts'
import type {MapDetail} from '../src/mapDetail.ts'

const world=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()) as City)
const homes=new Map(world.city.buildings.map(b=>[String(b.id),b]))
const returns=new Map<string,MapDetail>()
for(const c of world.cells.values())for(const d of c.solids)if(d.id.startsWith('return/'))returns.set(d.id,d)

// Class: front-garden returns (docs/places/yard-sticks.md). About one in four
// beside typed avenue homes becomes a pole border; the rest keep painted rails.
test('stick borders replace about a quarter of avenue-home returns and nothing else',()=>{
  let avenue=0,sticks=0
  for(const d of returns.values()){
    const b=homes.get(d.id.split('/')[1])
    assert.ok(b,`${d.id} has no building`)
    const home=typed(world,b)
    if(home)avenue++
    if(d.material!=='stick')continue
    sticks++
    assert.ok(home,`${d.id} is a stick border away from the avenue`)
  }
  assert.ok(returns.size>700,`${returns.size} returns`)
  assert.ok(avenue>200,`${avenue} avenue-home returns`)
  assert.ok(sticks/avenue>.2&&sticks/avenue<.35,`${sticks} of ${avenue} are stick borders`)
})

test('stick borders keep the garden rail line and height for collisions',()=>{
  for(const d of returns.values()){
    assert.equal(d.kind,'fence')
    assert.equal(d.fenceType,'garden')
    assert.equal(d.height,.54)
    assert.equal(d.p.length,2)
    const span=Math.hypot(d.p[1][0]-d.p[0][0],d.p[1][1]-d.p[0][1])
    assert.ok(span>2.69&&span<4.36,`${d.id} spans ${span} m`)
  }
})
