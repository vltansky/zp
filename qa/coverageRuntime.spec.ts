import test from 'node:test'
import assert from 'node:assert/strict'

// The offline build is a correctness check. Only gapAudit needs the timing lock.
test('the city coverage runtime still builds and reads the game', async () => {
  const {runtime}=await import('./coverageOsm.mjs')
  const game=await runtime()
  assert.ok(game.buildings.length>20000)
  assert.ok(game.atlas.buildings.length>20000,'the atlas draws the buildings')
  assert.ok(game.details.some(d=>d.lod.length),'street details emit geometry')
})
