// Own process: the paint cache and the active player save bind to browser storage at first use.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {coatOf,colours,enamelNames,factory,factoryPaint,hexOf,paintCar,readColours,setCoat} from '../src/carPaint.ts'
import {carNames,selectCar} from '../src/carChoice.ts'
import {writeSave} from '../src/playerSave.ts'
import {coat} from '../src/carFinish.ts'
import {garageFleet} from '../src/vehiclePose.ts'
import type {StreetCar} from '../src/takeCar.ts'

const store=new Map<string,string>()
Object.assign(globalThis,{localStorage:{getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>void store.set(k,v)}})
type Driver={model:number;borrowed?:StreetCar;coat?:number}
// The VIP bodies, 14 and 15, are added to the menu after the garage.
const count=carNames(garageFleet.filter(model=>model<14).map(String)).length

test('every car of the menu has its own colour, which stays after the page closes',()=>{
  assert.equal(factory.length,count)
  const p:Driver={model:0}
  for(let i=0;i<count;i++){selectCar(p,i);assert.equal(coatOf(p),0);setCoat(p,i+1)}
  const kept=readColours(store.get('zp-car-colours'))
  for(let i=0;i<count;i++){
    selectCar(p,i);assert.equal(coatOf(p),i+1)
    assert.equal(kept[factory[i][0]],colours[i].id)
  }
  setCoat(p,0);assert.equal(coatOf(p),0);assert.ok(!(factory[count-1][0] in readColours(store.get('zp-car-colours'))))
})
test('a car taken in the street or shared with its driver leaves the saved colours alone',()=>{
  const p:Driver={model:2},saved=store.get('zp-car-colours'),own=coatOf(p)
  p.coat=0;assert.equal(coatOf(p),0,'the driver keeps the factory colour');p.coat=undefined
  p.borrowed={model:7,paint:.3,seed:.2,parked:false,metres:0}
  assert.equal(coatOf(p),0);setCoat(p,5);assert.equal(coatOf(p),5)
  p.borrowed=undefined
  assert.equal(coatOf(p),own);assert.equal(store.get('zp-car-colours'),saved)
})
test('paint bought in the shop stays on its three cars, and broken storage is harmless',()=>{
  assert.deepEqual(readColours(null,'{"spent":220,"things":["paint-red"],"paint":"paint-red"}'),{tavria:'red',zaz965:'red',lanos:'red'})
  assert.deepEqual(readColours('{}','{"paint":"paint-red"}'),{},'the factory colour was chosen since')
  for(const text of ['nonsense','null','[1]','{"tavria":"plaid","tank":"red"}'])assert.deepEqual(readColours(text),{})
  assert.deepEqual(readColours(null,'nonsense'),{})
})
test('a colour goes on a copy of the paint, so the street and other players keep theirs',()=>{
  const body=new T.MeshStandardMaterial({color:0x7c9790}),atlas=new T.MeshStandardMaterial({color:0xddccbb}),tyre=new T.MeshStandardMaterial()
  body.name='ZAZ enamel';atlas.name='CarBody';tyre.name='Tyre'
  assert.ok(enamelNames.has(body.name))
  coat(body,'paint');coat(atlas,'paint',[.5,.4,.2])
  const car=new T.Group()
  car.add(...[body,atlas,tyre].map(m=>new T.Mesh(new T.BoxGeometry(),m)))
  const on=(root:T.Object3D,i:number)=>(root.children[i] as T.Mesh).material as T.MeshStandardMaterial
  paintCar(car,hexOf(8))
  assert.equal(on(car,0).color.getHex(),hexOf(8));assert.equal(on(car,1).userData.repaint,hexOf(8))
  assert.equal(on(car,2),tyre);assert.equal(body.color.getHex(),0x7c9790);assert.equal(atlas.userData.repaint,undefined)
  assert.equal(factoryPaint(on(car,0)),body)
  const other=car.clone()
  paintCar(other);assert.equal(on(other,0),body);assert.equal(on(other,1),atlas)
  paintCar(other,hexOf(8));assert.equal(on(other,0),on(car,0),'one material for one colour')
  paintCar(car,hexOf(2));paintCar(car);assert.equal(on(car,0),body)
})

test('reward paints respect saved time without changing existing colour indices',()=>{
  const p:Driver={model:2}
  for(const [index,seconds] of [900,1800,7200,36000].entries()){
    const n=15+index
    assert.equal(colours[n-1].seconds,seconds)
    writeSave('zp-stats',JSON.stringify([['phone',seconds-1,0,[],1]]))
    setCoat(p,n)
    assert.notEqual(coatOf(p),n)
    writeSave('zp-stats',JSON.stringify([['phone',seconds,0,[],1]]))
    setCoat(p,n)
    assert.equal(coatOf(p),n)
  }
  writeSave('zp-stats','[]')
  setCoat(p,0)
})
