import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {World} from '../src/geography.ts'
import {frame} from '../src/mapDetail.ts'
import {stopFixtures} from '../src/stopFixtures.ts'
import {stopSign} from '../src/stopSign.ts'
import type {City} from '../src/types.ts'

const raw:City=JSON.parse(readFileSync('data/city.json','utf8'))
const world=new World(raw)
const nodes=raw.items.filter(i=>i.type==='bus_stop')
const rendered=new Map([...world.cells.values()].flatMap(c=>c.details).filter(d=>d.kind==='bus_stop').map(r=>[r.id,r]))
const stop=rendered.get('stop/1738581416')!

test('the photographed rounded marker belongs to the southbound platform only',async()=>{
  const spec=await import('../src/stopFixtures.ts')
  assert.ok('poliakMarker' in spec)
  const observed=nodes.flatMap(n=>{
    const r=rendered.get('stop/'+n.node)
    return r&&spec.poliakMarker(r)?[n.node]:[]
  })
  assert.equal(nodes.length,332)
  assert.equal(nodes.filter(n=>n.stop?.trolleybus).length,56)
  assert.deepEqual(observed,[1738581416])
  assert.equal(nodes.filter(n=>n.name===stop.name).length,2)
  assert.deepEqual(stopSign(stop).buses,'4 17 18 29 40 46 61 62 63 63а 68 68а 69 72 75 76 77 77а 79 80 81 83 88 89 93'.split(' '))
  assert.equal(spec.poliakMarker({...stop,kind:'shelter'}),false)
})

test('the thicker stop post stays off the boarding aisle and does not change the seat',()=>{
  const at=frame(stop),parts=stopFixtures(stop)
  const pole=parts.find(f=>f.kind==='sign')!
  const [x,z]=at(pole.u,pole.v)
  assert.ok(pole.radius>=.113)
  assert.ok(world.wall(x+.10,z,.005))
  assert.ok(!world.wall(...at(pole.u+.6,pole.v),.32))
  assert.ok(!world.wall(...at(0,1),.32))
  assert.equal(parts.filter(f=>f.kind==='post').length,2)
})
