import assert from 'node:assert/strict'
import {test} from 'node:test'
import {packedWorld} from './packedWorld.ts'
import {inArea,inside} from '../src/geography.ts'
import {practiceCourse} from '../src/places/scenery/practiceCourse.ts'

test('Lassalia practice lanes connect around the grass islands without adding traffic routes',()=>{
  const {world:w,city}=packedWorld
  const patched=practiceCourse(city)
  assert.equal(patched.roads,city.roads)
  assert.equal(practiceCourse(patched),patched)
  const sites=w.city.areas.filter(a=>a.id===-1095855760)
  assert.equal(sites.length,1)
  const [site]=sites
  assert.equal(site.holes?.length,5)
  for(const hole of site.holes!)for(const [x,z] of hole)assert.ok(inside(x,z,site.p))
  assert.ok(!inArea(2781.8,-4123.3,site))
  for(let i=0;i<32;i++){
    const angle=i*Math.PI/16
    const x=2781.8+7.7*Math.cos(angle),z=-4123.3+8.6*Math.sin(angle)
    assert.ok(inArea(x,z,site),String(i))
    assert.ok(!w.wall(x,z,1.3))
  }
  let count=0
  for(let x=2755;x<2872;x++)for(let z=-4155;z< -3985;z++)if(inArea(x,z,site)){
    count++
    assert.ok(!w.wall(x,z,.5),[x,z].join(','))
  }
  assert.ok(count>4800&&count<5600)
})
