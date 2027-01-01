import {test} from 'node:test'
import assert from 'node:assert/strict'
import {decode,type Pose} from '../src/cityWire.ts'
import {carFields,honoured,readRide,sentModel,type Rider} from '../src/sharedRide.ts'
import {carIndex,carNames,drivenBy,selectCar,vipCar} from '../src/carChoice.ts'
import {colours} from '../src/carPaint.ts'
import {tuneOf} from '../src/carTune.ts'
import {own} from '../src/roleBadge.ts'
import {transports} from '../src/transport.ts'
import {movingModel,playerFleet,tracks} from '../src/vehiclePose.ts'
import {driveNote,locked,vipOpen,watchVip,vipNote} from '../src/vipCars.ts'

const garage=['0','1','2','3','4','5','6'],names=carNames(garage)
const bmw=names.indexOf('BMW M5'),audi=names.indexOf('Audi RS6')
const pass='vip.'+'1'.repeat(13)+'.'+'a'.repeat(86)
const foot:Pose={type:'pose',seq:1,x:0,y:80,z:0,yaw:0,model:-1,jump:false}
const relayed=(p:Pose)=>readRide(decode(JSON.stringify(p)) as Pose)

test('only the two VIP cars are locked, and a signed pass opens them',()=>{
  const shut=()=>names.map((_,i)=>i).filter(locked)
  try{
    own.badge='';assert.equal(vipOpen(),false);assert.deepEqual(shut(),[bmw,audi])
    own.badge='vip';assert.deepEqual(shut(),[bmw,audi],'a role without a signature opens nothing')
    own.badge=pass;assert.deepEqual(shut(),[])
    own.badge=pass.replace('vip','admin');assert.deepEqual(shut(),[])
  }finally{own.badge=''}
  assert.deepEqual(names.map((_,i)=>i).filter(vipCar),[bmw,audi])
})
test('the lock is drawn again when the account answers, until the screen closes',()=>{
  const old=Object.getOwnPropertyDescriptor(globalThis,'window'),target=new EventTarget(),end=new AbortController()
  Object.defineProperty(globalThis,'window',{value:target,configurable:true})
  try{
    let drawn=0
    watchVip(()=>drawn++,end.signal)
    target.dispatchEvent(new Event('zp-badge'));assert.equal(drawn,1)
    end.abort();target.dispatchEvent(new Event('zp-badge'));assert.equal(drawn,1)
  }finally{if(old)Object.defineProperty(globalThis,'window',old);else Reflect.deleteProperty(globalThis,'window')}
})
test('the cards name the driven axle and mark both VIP cars',()=>{
  const cards=transports(names).filter(t=>t.kind==='car')
  assert.deepEqual(cards.filter(t=>t.vip).map(t=>t.model),[bmw,audi])
  assert.equal(driveNote(bmw),'Задній привід');assert.equal(driveNote(audi),'Повний привід')
  assert.equal(vipNote(),'Лише для VIP');assert.equal(drivenBy(0),'rear');assert.equal(drivenBy(1),'front')
})
test('a pass never makes a car stronger than the garage',()=>{
  const best=Math.max(...garage.map((_,i)=>tuneOf(i).power))
  for(const model of [14,15])assert.ok(tuneOf(0,model).power<=best)
})
test('a chosen VIP car stands on its own axles and never turns up in traffic',()=>{
  for(const [slot,model] of [[bmw,14],[audi,15]]){
    const p={model:0};selectCar(p,slot)
    assert.equal(carIndex(p),slot);assert.ok(playerFleet.includes(model)&&tracks[model])
  }
  for(let i=0;i<10000;i++)assert.ok(movingModel(i/10000)<14)
})
test('both cars pass the running relay in every colour, an older game draws the 968',()=>{
  for(const street of [14,15])for(const y of [80,79.99959,12.3456789,-3.0001,151.7,0])for(let coat=0;coat<=colours.length;coat++){
    const sent=carFields(sentModel(0,street),y,coat),back=relayed({...foot,...sent})
    assert.equal(sent.model,4);assert.equal(back.model,street-7);assert.equal(back.coat??0,coat)
    assert.ok(Math.abs(back.y-y)<.001)
  }
  assert.equal(sentModel(3,10),3)
})
test('without a checked role others see the 968 instead',()=>{
  const ride=(model:number):Rider=>({...foot,model})
  for(const model of [7,8]){
    assert.equal(honoured(ride(model)).model,4)
    for(const role of ['vip','admin'])assert.equal(honoured(ride(model),role).model,model)
  }
  for(let model=-1;model<7;model++)assert.equal(honoured(ride(model)).model,model)
})
