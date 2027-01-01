import {test} from 'node:test'
import assert from 'node:assert/strict'
import {packedWorld} from './packedWorld.ts'
import {inArea} from '../src/geography.ts'
import {Player} from '../src/motion.ts'
import {intradePoint as at,withIntradeParking} from '../src/places/scenery/intradeParking.ts'

test('Intrade parking covers the player pin and keeps both aisles and shopfront clear',()=>{
  const {world:w}=packedWorld
  const lots=w.city.areas.filter(a=>a.parking?.id===-1350643077)
  assert.equal(lots.length,1)
  assert.equal(withIntradeParking(w.city),w.city)
  const [lot]=lots
  assert.ok(inArea(4798,3503,lot))
  for(const [x,z] of lot.parking!.cars){
    assert.ok(inArea(x,z,lot))
    assert.ok(w.near(x,z).parked.some(c=>c.x===x&&c.z===z),[x,z].join(','))
  }
  const car=new Player(w)
  function drive(s:number,d:number,heading:number){
    const p=at(s,d)
    assert.ok(inArea(...p,lot))
    for(const angle of [heading,heading+180])assert.ok(car.free(...p,true,angle*Math.PI/180),[s,d,angle].join(','))
  }
  for(let d=1;d<35;d+=.5)drive(21,d,141)
  for(let s=21;s<52;s+=.5){
    for(const d of [15,34])drive(s,d,231)
    assert.ok(!w.wall(...at(s,42),.4))
    assert.ok(!w.wall(...at(s,0),1.5))
  }
})
