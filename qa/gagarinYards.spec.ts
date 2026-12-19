import assert from 'node:assert/strict'
import {test} from 'node:test'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World, inArea, nearest} from '../src/geography.ts'

const world = new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(), 'base64')).toString()))

test('the 2016 report at Sobornyi 170 corresponds to separate play and exercise areas', () => {
  const details = world.city.details!
  const sites = details.filter(({id}) => id === 'mtm/170' || id === 'mtm/170-sport')
  assert.equal(sites.length, 2)
  const sport = sites.find(({id}) => id === 'mtm/170-sport')!
  assert.ok(sport.estimated)
  assert.equal(sport.surface, 'sand')
  assert.deepEqual(sport.play?.map(({kind}) => kind), ['ladder', 'monkey', 'horizontal'])

  // Verify the full equipment footprint against the service lane and the
  // separate children's plot, so the report's two areas stay playable.
  const children = sites.find(({id}) => id === 'mtm/170')!
  assert.equal(children.surface, 'sand')
  assert.deepEqual(children.play?.map(({kind}) => kind), ['roundabout', 'swing', 'slide'])
  const lanes = world.city.roads.filter(({id}) => [516064586, 516064589, 516064590].includes(id))
  assert.equal(lanes.length, 3)
  for (const unit of sport.play!) {
    const {x, z, width, length, angle} = unit
    const cos = Math.cos(angle), sin = Math.sin(angle)
    assert.ok(world.wall(x, z, .32), unit.kind)
    for (const u of [-length / 2, length / 2]) {
      for (const v of [-width / 2, width / 2]) {
        const point: [number, number] = [x + cos * u - sin * v, z + sin * u + cos * v]
        assert.ok(inArea(...point, {type: sport.kind, p: sport.p}), unit.kind)
        assert.ok(!inArea(...point, {type: children.kind, p: children.p}), unit.kind)
        for (const road of lanes) {
          for (let i = 1; i < road.p.length; i++) {
            const [a, b] = nearest(...point, road.p[i - 1], road.p[i])
            assert.ok(Math.hypot(a - point[0], b - point[1]) > road.w / 2 + 1, unit.kind)
          }
        }
      }
    }
  }
})
