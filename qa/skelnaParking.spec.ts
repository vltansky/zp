import {test} from 'node:test'
import assert from 'node:assert/strict'
import {packedWorld} from './packedWorld.ts'
import {inArea} from '../src/geography.ts'
import {skelnaPoint as at,withSkelnaParking} from '../src/places/scenery/skelnaParking.ts'

test('Skelna parking covers the surveyed point, keeping the gate and aisle clear',()=>{
  const {world:w}=packedWorld
  const lots=w.city.areas.filter(a=>a.parking?.id===702722007)
  assert.equal(lots.length,1)
  assert.equal(withSkelnaParking(w.city),w.city)
  const [lot]=lots
  assert.ok(inArea(-1368.88,-925.18,lot))
  for(const [x,z] of lot.parking!.cars){
    assert.ok(inArea(x,z,lot))
    assert.ok(w.near(x,z).parked.some(c=>c.x===x&&c.z===z),[x,z].join(','))
  }
  for(let s=2;s<57;s++)assert.ok(!w.wall(...at(s,0),1.5),'aisle '+s)
  for(let d=0;d<=15;d++)assert.ok(!w.wall(...at(9,d),1.5),'gate '+d)
  for(let s=1;s<58;s++)assert.ok(!w.wall(...at(s,10),.4),'footway '+s)
  for(const s of [2,17,53])assert.ok(w.wall(...at(s,8.6),.3),'fence '+s)
  const drive=w.city.roads.find(r=>r.id===56233718)!
  for(let i=1;i<drive.p.length;i++){
    const [x,z]=drive.p[i-1],[u,v]=drive.p[i]
    for(let j=0;j<30;j++)assert.ok(!w.wall(x+(u-x)*j/30,z+(v-z)*j/30,1.2),'drive '+i)
  }
})
