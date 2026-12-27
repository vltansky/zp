import assert from 'node:assert/strict'
import {test} from 'node:test'
import {packedCity} from './packedCity.ts'

test('packed city readers own their nested records even within one process',()=>{
  const first=packedCity()
  const [road]=first.roads
  const points=road.p.slice()
  assert.ok(points.length)
  road.p.length=0
  const second=packedCity()
  assert.deepEqual(second.roads[0].p,points)
  assert.equal(road.p.length,0)
})
