import assert from 'node:assert/strict'
import test from 'node:test'
import {packedWorld} from './packedWorld.ts'
import {surveyWorld} from './surveyWorld.ts'
import {sportsHall,withBaburkaSports} from '../src/places/scenery/baburkaSports.ts'

test('the sports hall beside Nova Liniia leaves the open football grounds clear',()=>{
  for(const {world:w} of [packedWorld,surveyWorld]){
    const b=w.city.buildings.find(b=>b.id===sportsHall)!
    assert.equal(b.type,'sports_centre')
    assert.ok(w.city.areas.some(a=>a.id===-sportsHall&&a.type==='pitch'))
    assert.equal(withBaburkaSports(w.city),w.city)
    assert.ok(w.wall(-7721,1657,.32))
    for(let i=0;i<=50;i++){
      const x=-7720+i,z=1730-i*.5
      assert.ok(!w.wall(x,z,.32,w.height(x,z)+1.7,true),[x,z].join())
    }
  }
})
