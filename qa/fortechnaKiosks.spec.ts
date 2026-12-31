import assert from 'node:assert/strict'
import {test} from 'node:test'
import {row,withFortechnaKiosks} from '../src/places/scenery/fortechnaKiosks.ts'
import {packedWorld} from './packedWorld.ts'

test('Fortechna has one unsigned kiosk strip with an unobstructed walk facing the road',()=>{
  const {city,world}=packedWorld
  const patched=withFortechnaKiosks(city)
  assert.equal(withFortechnaKiosks(patched),patched)
  assert.equal(patched.buildings.length,city.buildings.length+1)
  assert.equal(world.city.buildings.filter(b=>b.id===row.id).length,1)
  assert.equal(world.city.areas.filter(a=>a.id===row.id).length,1)
  assert.equal(row.name,undefined)
  for(let i=1;i<48;i++){
    const x=4381.7+.766*i,z=3216.66-.643*i
    const pathX=4376+.772*i
    assert.ok(!world.wall(pathX,3170.51+(4426.81-pathX)*395.09/480.18,.91))
    assert.ok(world.wall(x-1.29,z-1.53,.32))
    assert.ok(!world.wall(x+1.29,z+1.53,.42))
  }
  assert.ok(!world.wall(4394,3216,.7))
})
