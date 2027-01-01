import {test} from 'node:test'
import assert from 'node:assert/strict'
import {packedWorld} from './packedWorld.ts'
import {buildingStyle} from '../src/buildingStyle.ts'

test('Duplet replaces the guessed residential tower across from Preobrazhenskoho 31',()=>{
  const {world}=packedWorld
  const hall=world.city.buildings.find(b=>b.id===419708522)!
  const style=buildingStyle(hall)
  assert.equal(style.type,'commercial')
  assert.equal(style.levels,2)
  assert.equal(style.domesticBalconies,false)
  assert.equal(style.flat,false)
  assert.equal(world.city.buildings.find(b=>b.id===419708523)?.amenity,'car_wash')
  assert.ok(world.wall(-4651,2747,.4))
  for(const [x,z] of [[-4570,2812],[-4612,2785],[-4677,2762],[-4620,2755]]){
    assert.ok(!world.wall(x,z,1.5))
  }
})
