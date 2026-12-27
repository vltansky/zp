import {surveyWorld} from './surveyWorld.ts'
import assert from 'node:assert/strict'
import {test} from 'node:test'
import {tread} from '../src/entrances.ts'
import {passportEntries} from '../src/metalYardPassportPlan.ts'

const {world}=surveyWorld

test('the surveyed openings use their own walking levels and reject vehicle hulls',()=>{
  for(const [id,doors] of passportEntries){
    const approaches=world.approaches.filter(a=>a.buildingId===id&&doors.some(d=>d===a.steps))
    assert.equal(approaches.length,doors.length)
    for(const a of approaches){
      const s=doors.find(d=>d===a.steps)!
      const along=s.side?s.side*(s.landing+tread*(s.count-.5)):0
      const outward=s.side?s.width/2:s.landing+tread*(s.count-.5)
      const x=a.x+a.u*along-a.v*outward,z=a.z+a.v*along+a.u*outward
      assert.ok(!a.blocked(x,z,.32),String(id))
      assert.ok(a.blocked(x,z,.93),String(id))
      assert.ok(a.ground(x,z,world.height(x,z))<=a.floor+.001,String(id))
      assert.ok(a.paved(x,z),String(id))
    }
  }
})
