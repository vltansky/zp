import {surveyWorld} from './surveyWorld.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {decode,type Pose} from '../src/cityWire.ts'
import {carNames,selectCar} from '../src/carChoice.ts'
import {colours} from '../src/carCoat.ts'
import {busLine,throughCoach,throughVan,type Service} from '../src/busNetwork.ts'
import {bulkOf} from '../src/bulk.ts'
import {metalurhivBus} from '../src/places/traffic/bus38.ts'
import {Player} from '../src/motion.ts'
import {carFields,readRide} from '../src/sharedRide.ts'
import {boardAs,isBus,peerBus,wireModel} from '../src/streetRide.ts'
import {takeBus} from '../src/takenBus.ts'
import {enamels} from '../src/trafficGlass.ts'
import {playerFleet,tracks} from '../src/vehiclePose.ts'
import type {StreetCar} from '../src/takeCar.ts'

const foot:Pose={type:'pose',seq:1,x:0,y:80,z:0,yaw:0,model:-1,jump:false}
const arrives=(model:number,y:number,coat=0)=>{
  const sent=carFields(model,y,coat)
  assert.ok(sent.model<=4,'the running relay lets it through')
  return readRide(decode(JSON.stringify({...foot,...sent})) as Pose)
}
const heights=[80,79.99959,12.3456789,-3.0001,151.7,0]
const body=(model:number,selected?:boolean):StreetCar=>({model,paint:.3,seed:.5,metres:0,parked:false,selected})

test('friends see the car a player picked from the menu, in its colour',()=>{
  const names=carNames(['0','1','2','3','4','5','6'])
  names.forEach((name,i)=>{
    const p:{model:number;borrowed?:StreetCar}={model:0}
    selectCar(p,i)
    for(const y of heights)for(let coat=0;coat<=colours.length;coat++){
      const back=arrives(wireModel(p.model,p.borrowed),y,coat)
      assert.equal(playerFleet[back.model],p.borrowed?.model??playerFleet[i],name)
      assert.equal(back.coat??0,coat,name);assert.ok(Math.abs(back.y-y)<.001)
    }
  })
})
test('a body taken in the street stays itself for the others',()=>{
  for(const model of [0,1,2,3,4,5,6,7,10,11,12]){
    const handling=[0,1,2,3,0,0,3,4,5,6,3,3,3][model],back=arrives(wireModel(handling,body(model)),80)
    assert.equal(playerFleet[back.model],model)
  }
  for(const [i,id] of playerFleet.entries())assert.ok(tracks[id]&&enamels[i],'axles and paint for '+id)
})
test('a bus arrives as a bus of the same size',()=>{
  const kinds:Service[]=[throughVan(),{...throughVan(),shuttle:'Ruta'},throughCoach(),{...throughCoach(),coach:false,trolleybus:true},
    {...throughCoach(),trolley:true},{...throughCoach(),line:busLine(metalurhivBus.id)}]
  const seen=new Set<number>()
  for(const service of kinds){
    const bus=takeBus({...peerBus(15,1),service}),model=wireModel(3,{...body(0),bus})
    for(const y of heights)assert.equal(arrives(model,y).model,model)
    const shown=peerBus(model,1).service!
    assert.ok(isBus(model));assert.equal(bulkOf(shown),bulkOf(service));assert.equal(!!shown.trolley,!!service.trolley);assert.equal(shown.shuttle,service.shuttle)
    seen.add(model)
  }
  assert.equal(seen.size,kinds.length)
})
test('a passenger sits in the same body and always has a car to sit in',()=>{
  const p=new Player(surveyWorld.world)
  for(let model=0;model<21;model++){
    boardAs(p,model)
    assert.ok(p.model>=0&&p.model<7&&p.tune.wheelbase>1,'handling for '+model)
    if(!isBus(model))assert.equal(p.borrowed?.model??playerFleet[p.model],playerFleet[model])
  }
})
