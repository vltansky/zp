import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World,inArea} from '../src/geography.ts'
import {Player} from '../src/motion.ts'
import {phoneShopId,portalId,shedId,shopPoint,yardPoint} from '../src/places/scenery/marketYard.ts'
import type {City} from '../src/types.ts'

const world=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()) as City)
const free=(p:readonly [number,number])=>!world.wall(p[0],p[1],.32)
const area=(p:[number,number][])=>p.reduce((s,[x,z],i)=>{const [u,v]=p[(i+1)%p.length];return s+x*v-z*u},0)

test('the market frontage stands behind its car park and leaves the gates open',()=>{
  for(const id of [shedId,portalId])assert.ok(world.city.buildings.some(b=>b.id===id))
  const lot=world.city.areas.find(a=>a.parking?.id===shedId)!
  const cars=[...world.cells.values()].flatMap(c=>c.parked).filter(c=>inArea(c.x,c.z,lot))
  assert.ok(new Set(cars).size>=3)
  // Through the gap in the inner rail, then between the shed and the open bars.
  for(let n=6;n<14.6;n+=.4)assert.ok(free(yardPoint(19,n)),'rail '+n)
  for(let a=19;a<25.6;a+=.4)assert.ok(free(yardPoint(a,14.8)),'strip '+a)
  for(let n=14.8;n<17.6;n+=.2)assert.ok(free(yardPoint(25.5,n)),'gate '+n)
  assert.ok(!free(yardPoint(0,12.9)))
})

test('the phone shop keeps the underpass stairs open',()=>{
  const shop=world.city.buildings.find(b=>b.id===phoneShopId)!
  assert.ok(area(shop.p)<0)
  assert.ok(!world.city.details!.some(d=>d.id.startsWith('osm/w163288138')))
  assert.ok(!free(shopPoint(-6,-2))&&!free(shopPoint(4,-2))&&!free(shopPoint(0,2)))
  const [x,z]=shopPoint(0,-15),walker=new Player(world)
  Object.assign(walker,{x,z,y:world.ground(x,z),drive:false,yaw:0})
  assert.ok(free([x,z])&&walker.free(x,z))
})
