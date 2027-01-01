import {test} from 'node:test'
import assert from 'node:assert/strict'
import {playerFleet} from '../src/vehiclePose.ts'
import {mass} from '../src/impact.ts'
import {enamels} from '../src/trafficGlass.ts'
import {tailpipes} from '../src/nitroFlame.ts'
import {cockpits} from '../src/cabinDash.ts'

// A car added to the garage without a row here stops the frame loop or turns
// a crash into NaN, and only in the real game.
test('every garage car has its own row in each per-model list',()=>{
  for(const [name,list] of Object.entries({mass,enamels,tailpipes}))
    assert.equal(list.length,playerFleet.length,name)
  // The VIP cars load their cabins on demand, see vipCabins.spec.ts.
  assert.equal(cockpits.length,playerFleet.filter(model=>model<14).length,'cockpits')
  assert.ok(mass.every(m=>m>.5&&m<1.6))
})
