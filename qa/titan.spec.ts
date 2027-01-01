import {test} from 'node:test'
import assert from 'node:assert/strict'
import {packedWorld} from './packedWorld.ts'
import {inside} from '../src/geography.ts'
import {buildLandmarkObstacles} from '../src/landmark-collision.ts'
import {courtsNear} from '../src/pastimes/courts.ts'
import {atTitan,titan,titanGate,withTitan} from '../src/places/scenery/titan.ts'

const {world}=packedWorld,city=world.city
const fence=city.campuses!.find(c=>c.id==='w82513557')!.p
const blocked=buildLandmarkObstacles(city)

test('Titan has one grass football pitch entirely within the existing oval',()=>{
  assert.equal(withTitan(city),city)
  const pitches=city.details!.filter(d=>d.id==='titan/football')
  assert.equal(pitches.length,1)
  for(const [x,z] of pitches[0].p)assert.ok(inside(x,z,fence))
  assert.equal(city.areas.filter(a=>a.type==='pitch'&&inside(...titan,a.p)).length,1)
  const field=courtsNear(world,...titan).find(c=>c.id==='titan/football')!
  assert.equal(field.goals.length,2)
  for(let d=-50;d<=50;d+=5)for(const u of [-31,0,31]){
    const p=atTitan(u,d)
    assert.ok(!blocked(...p,.35)&&!world.wall(...p,.35)&&!world.wet(...p))
  }
})

test('both seating banks stay on the ground, with open aisles and room behind',()=>{
  for(const side of [-1,1]){
    for(const d of [-40,-20,0,20,40]){
      const y=world.height(...atTitan(side*35.25,d))
      for(const x of [33,35,37.5])for(const v of [-9,0,9]){
        const p=atTitan(side*x,d+v)
        assert.ok(inside(...p,fence)&&blocked(...p,.35),String(p))
        assert.ok(Math.abs(world.height(...p)-y)<.24)
      }
    }
    for(const d of [-50,-30,-10,10,30,50])for(const u of [32,34,36,38]){
      const p=atTitan(side*u,d)
      assert.ok(!blocked(...p,.35)&&!world.wall(...p,.35),String(p))
    }
  }
  assert.ok(!blocked(4440,-4472,.95))
})

test('the north opening leads from outside to the touchline, with fence either side',()=>{
  const [x,z]=titanGate
  for(let d=-8;d<=44;d+=.5){
    assert.ok(!world.wall(x,z+d,.35)&&!blocked(x,z+d,.35),String(d))
  }
  for(const side of [-1,1])assert.ok(world.wall(x+side*5,z-side*.42,.35))
})
