import test from 'node:test'
import assert from 'node:assert/strict'
import {carNames,selectCar} from '../src/carChoice.ts'
import {activeTransport,shortcut,carLabel,chooserKey,dialTop,speedReadout,transports} from '../src/transport.ts'

const garage=['VAZ-2107','ВАЗ-2109','ЗАЗ-1102 Таврія','Daewoo Nexia','ЗАЗ-968М Запорожець','ЗАЗ-965 Запорожець','Daewoo Lanos']
const list=transports(garage)
const all=list.map(()=>true)
test('the chooser lists walking, every garage model in order, the bus, a boat, a helicopter and the stork',()=>{
  assert.deepEqual(list.map(t=>t.kind),['foot','car','car','car','car','car','car','car','bus','boat','heli','stork'])
  assert.deepEqual(list.filter(t=>t.kind==='car').map(t=>t.model),[0,1,2,3,4,5,6],'card n + 2 drives model n')
  assert.deepEqual(list.slice(1,8).map(t=>t.name),['ВАЗ-2107','ВАЗ-2109','ЗАЗ-1102 Таврія','Daewoo Nexia','ЗАЗ-968М Запорожець','ЗАЗ-965 Запорожець','Daewoo Lanos'])
  assert.equal(carLabel('VAZ-2104'),'ВАЗ-2104')
  assert.deepEqual(list.slice(1,8).map(t=>t.note.startsWith('Задній')),[true,false,false,false,true,true,false],'2107 and both Zaporozhets are rear driven')
})
test('the active card follows the current mode',()=>{
  assert.equal(activeTransport(list,{drive:false,model:3}),0)
  assert.equal(activeTransport(list,{drive:true,model:3}),4)
  assert.equal(activeTransport(list,{drive:false,model:1,trip:{}}),8)
})
test('digits and Enter pick, arrows wrap and skip unavailable cards',()=>{
  assert.deepEqual(chooserKey('Digit4',0,all),{pick:3})
  assert.deepEqual(chooserKey('Numpad1',5,all),{pick:0})
  assert.deepEqual(chooserKey('Digit0',0,all),{pick:9},'0 follows 9')
  assert.equal(chooserKey('Digit0',0,all.slice(0,9)),undefined,'no tenth card')
  assert.deepEqual(chooserKey('Enter',2,all),{pick:2})
  assert.deepEqual(chooserKey('ArrowRight',11,all),{focus:0})
  assert.deepEqual(chooserKey('ArrowLeft',0,all),{focus:11})
  const noBus=[...all.slice(0,6),false]
  assert.deepEqual(chooserKey('ArrowRight',5,[...noBus,true,true]),{focus:7},'boats stay in reach without a bus')
  assert.deepEqual(chooserKey('ArrowRight',5,noBus),{focus:0},'the closed bus card is skipped')
  assert.deepEqual(chooserKey('ArrowLeft',0,noBus),{focus:5})
  assert.equal(chooserKey('Digit7',0,noBus),undefined)
  assert.equal(chooserKey('Enter',6,noBus),undefined)
})
test('Escape and V close, other game keys are ignored',()=>{
  assert.deepEqual(chooserKey('Escape',1,all),{close:true})
  assert.deepEqual(chooserKey('KeyV',1,all),{close:true})
  assert.equal(chooserKey('KeyW',1,all),undefined)
  assert.equal(chooserKey('KeyE',1,all),undefined)
})
test('the speedometer reads km/h, gear, neutral at rest and reverse',()=>{
  assert.deepEqual(speedReadout(0,1),{kmh:0,gear:'N',dial:0})
  assert.deepEqual(speedReadout(10,2),{kmh:36,gear:'2',dial:36/dialTop})
  assert.equal(speedReadout(-3,1).gear,'R')
  assert.equal(speedReadout(-3,1).kmh,11)
  assert.equal(speedReadout(36,4).kmh,130)
  assert.ok(speedReadout(36,4).dial<1,'top speed stays on the dial')
  assert.equal(speedReadout(80,4).dial,1)
})

test('street cars keep distinct cards and the existing transport shortcuts',()=>{
  const choices=transports(carNames(garage)),keys=choices.map(shortcut)
  assert.equal(new Set(keys).size,choices.length)
  assert.deepEqual(keys.slice(-4),['8','9','0','L'])
  const p={model:2,drive:true}
  for(const [i,profile] of [0,0,3,3].entries()){
    selectCar(p,7+i)
    assert.equal(p.model,profile)
    assert.equal(activeTransport(choices,p),8+i)
    assert.equal(choices[8+i].note,choices[profile+1].note)
    assert.deepEqual(chooserKey('Key'+keys[8+i],0,choices.map(()=>true),keys),{pick:8+i})
    selectCar(p,profile)
    assert.equal(activeTransport(choices,p),profile+1)
  }
})
