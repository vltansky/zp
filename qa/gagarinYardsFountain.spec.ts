import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {Matrix4} from 'three'
import type {Batch} from '../src/street.ts'

test('the former Dovzhenko fountain is a dry courtyard fixture', async () => {
  const {dovzhenkoBasin, addDovzhenkoBasin} = await import('../src/gagarinYardsFountain.ts')
  const city = JSON.parse(readFileSync(new URL('../data/city.json', import.meta.url), 'utf8'))
  const {x, z, radius} = dovzhenkoBasin
  const clearance = Math.min(...city.roads
    .filter((road: {id: number}) => [170512862, 515668636].includes(road.id))
    .flatMap((road: {p: [number, number][], w: number}) =>
      road.p.slice(1).map(([b, d], i) => {
        const [a, c] = road.p[i], u = b-a, v = d-c
        const f = Math.max(0, Math.min(1, ((x-a)*u+(z-c)*v)/(u*u+v*v)))
        return Math.hypot(x-a-f*u,z-c-f*v)-road.w/2
      })))
  assert.ok(clearance > radius + 1)
  for (const lod of [0, 1, 2]) {
    let stamps = 0
    const block: Batch['block'] = () => {
      stamps++
      return new Matrix4()
    }
    const batch = {block, stamp: block}
    const blocks: [number, number, number][] = []
    addDovzhenkoBasin({height: () => 40}, {i: 12, j: 7}, batch, blocks, lod)
    assert.deepEqual(blocks, [[x, z, radius]])
    assert.ok(stamps > 0)
    addDovzhenkoBasin({height: () => 40}, {i: 13, j: 7}, batch, blocks, lod)
    assert.equal(blocks.length, 1)
  }
})
