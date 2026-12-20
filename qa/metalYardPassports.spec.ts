import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {World} from '../src/geography.ts'
import {tread} from '../src/entrances.ts'
import {passportEntries} from '../src/metalYardPassportPlan.ts'
import type {City} from '../src/types.ts'

const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
const world=new World(city)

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
