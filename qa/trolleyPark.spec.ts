import assert from 'node:assert/strict'
import test from 'node:test'
import {inArea} from '../src/geography.ts'
import {buildingStyle} from '../src/buildingStyle.ts'
import {buildLandmarkObstacles} from '../src/landmark-collision.ts'
import {axles,parkBuilding,parked,vehiclePoint} from '../src/places/scenery/trolleyParkPlan.ts'
import {packedWorld} from './packedWorld.ts'

test('the first trolleybus park keeps the existing lot, office mass and clear service lane',()=>{
  const {world:w}=packedWorld,b=w.city.buildings.find(b=>b.id===parkBuilding)!
  const lot=w.city.areas.find(a=>a.parking?.id===469058664)!
  assert.equal(b.name,'Запоріжелектротранс')
  assert.equal(buildingStyle(b).domesticBalconies,false)
  assert.equal(buildingStyle(b).levels,2)
  assert.equal(lot.parking!.surface,'asphalt')
  assert.ok(inArea(777,-1185,lot))
  const hit=buildLandmarkObstacles(w.city)
  assert.ok(!hit(777,-1185,1))
  for(const bus of parked){
    assert.ok(hit(bus.x,bus.z,.32))
    for(const x of [-5.65,0,5.65]){
      const [a,d]=vehiclePoint(bus,x)
      assert.ok(hit(a,d,.32))
      assert.ok(!w.wall(a,d,1.25))
      const e=w.street(a,d,false,true)
      assert.ok(e.d>e.edge.r.w/2+1.45)
      for(const t of [-1.25,1.25])assert.ok(inArea(a+t*Math.sin(bus.yaw),d+t*Math.cos(bus.yaw),lot))
    }
    for(const s of axles){
      const [a,d]=vehiclePoint(bus,s)
      const y=w.ground(a,d)
      for(const t of [-1,1]){
        assert.ok(Math.abs(w.ground(a+t*Math.sin(bus.yaw),d+t*Math.cos(bus.yaw))-y)<.08)
        assert.ok(!hit(a+1.8*t*Math.sin(bus.yaw),d+1.8*t*Math.cos(bus.yaw),.32))
      }
    }
  }
})
