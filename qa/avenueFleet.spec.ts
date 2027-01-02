import assert from 'node:assert/strict'
import {test} from 'node:test'
import {routes} from '../src/busRoutes.ts'

test('every photographed city route has its own stop list and stable ID',()=>{
  const refs='1 3 4 9 14 34 37 38 40 45 46 61 62 63 63а 65 67 68 68а 69 72 74 75 76 77 77а 79 80 81 83 85 87 88 89 93 99'.split(' ')
  const local=routes.filter(r=>r.id<0)
  assert.deepEqual(new Set(local.map(r=>r.ref)),new Set(refs))
  assert.equal(new Set(routes.map(r=>r.id)).size,routes.length)
  for(const line of local){
    assert.ok(line.stops.length)
    assert.equal(new Set(line.stops).size,line.stops.length)
  }
})
