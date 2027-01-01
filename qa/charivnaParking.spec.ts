import {test} from 'node:test'
import assert from 'node:assert/strict'
import {packedWorld} from './packedWorld.ts'
import {inArea} from '../src/geography.ts'
import {withCharivnaParking} from '../src/places/scenery/charivnaParking.ts'

test('Charivna keeps the parking aisles and the drive to the east open',()=>{
  const {world:w}=packedWorld
  assert.equal(withCharivnaParking(w.city),w.city)
  for(const [id,x,z,count] of [[-84551106,8455,1106,19],[-92370563,9237,563,6]]){
    const lots=w.city.areas.filter(a=>a.parking?.id===id)
    assert.equal(lots.length,1)
    const [lot]=lots
    assert.ok(inArea(x,z,lot))
    assert.ok(!w.wall(x,z,.45),String(id))
    assert.equal(lot.parking!.cars.length,count)
    for(const [a,b,yaw] of lot.parking!.cars){
      for(const d of [-2.3,2.3])assert.ok(inArea(a+d*Math.cos(yaw),b-d*Math.sin(yaw),lot),[id,a,b].join(','))
      assert.ok(w.near(a,b).parked.some(p=>p.x===a&&p.z===b),[id,a,b].join(','))
    }
  }
  for(const [x,z,dx,dz] of [[8360.47,1157.01,65,174],[9246.12,547.86,-32,0]]){
    const offset=dx<0?15.5:11
    for(let u=dx;u<=dz;u++)assert.ok(!w.wall(x+.83*u+.558*offset,z-.558*u+.83*offset,1.4),[x,u].join(','))
  }
})
