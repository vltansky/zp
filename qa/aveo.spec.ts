import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import {importSource} from './mount.mjs'
import {carIndex,carNames,selectCar,streetHandling} from '../src/carChoice.ts'
import {carFields} from '../src/sharedRide.ts'
import {movingModel,playerFleet,tracks} from '../src/vehiclePose.ts'

const {T,aveoCar}=await importSource(`
  export * as T from 'three'
  export {aveoCar} from './src/aveo.ts'
`)
// Three reports loading progress, which Node has no event for.
Object.assign(globalThis,{ProgressEvent:class extends Event{}})
const model='data:model/gltf-binary;base64,'+readFileSync('assets/aveo.glb').toString('base64')

test('traffic retains its existing slots and skips the player-only 965 and Lanos',()=>{
  assert.deepEqual(playerFleet,[0,1,2,3,7,8,9,14,15])
  assert.deepEqual([.1,.3,.5,.7,.8,.9,.96,.99].map(movingModel),[0,1,2,3,4,5,6,7])
  for(let i=0;i<10000;i++){
    const model=movingModel(i/10000)
    assert.notEqual(model,8)
    assert.notEqual(model,9)
    assert.equal(model,movingModel(Math.min(.999,Math.round(i/10)/1000)))
    assert.ok(tracks[model]&&Number.isInteger(streetHandling[model]))
  }
})

test('selecting and restoring the Aveo uses the same front-drive profile as street pickup and the Octavia relay',()=>{
  const choices=carNames(['0','1','2','3','4','5','6']),p={model:0}
  const slot=choices.indexOf('Chevrolet Aveo')
  assert.equal(slot,10)
  selectCar(p,slot)
  assert.equal(carIndex(p),10)
  assert.equal(movingModel(.77),10)
  assert.equal(p.model,streetHandling[movingModel(.77)])
  assert.equal(p.model,3)
  const packet=carFields(p.model,12.34567)
  selectCar(p,9)
  assert.deepEqual(carFields(p.model,12.34567),packet)
})

test('the Aveo keeps four tyre pivots on the road and both plates face out',async()=>{
  const stub={createElement:()=>({getContext:()=>({fillRect(){},fillText(){}})})}
  const old=Object.getOwnPropertyDescriptor(globalThis,'document')
  Object.defineProperty(globalThis,'document',{value:stub,configurable:true})
  try{
    const car=await aveoCar(model)
    const [front,rear,half]=tracks[10]
    const wheels=car.children.filter(o=>o.name.startsWith('Wheel'))
    assert.equal(wheels.length,4)
    for(const wheel of wheels){
      assert.equal(wheel.position.z,wheel.name.includes('Front')?-front:rear)
      assert.equal(Math.abs(wheel.position.x),half)
      const box=new T.Box3().setFromObject(wheel,true)
      assert.ok(Math.abs(box.min.y)<.002)
    }
    const plates=car.children.filter(o=>o.name==='Plate')
    assert.equal(plates.length,2)
    // The front one hangs on the bumper, the rear one in the boot lid.
    for(const tag of plates)assert.ok(Math.cos(tag.rotation.y)*tag.position.z>2.02)
    const shell=car.children.find(o=>o.material?.name==='ZAZ enamel')
    const box=new T.Box3().setFromObject(shell,true)
    assert.ok(Math.abs(box.max.y-1.505)<.002)
    // The catalogue leaves out the flares by a few millimetres a side.
    assert.ok(Math.abs(box.max.z-box.min.z-4.31)<.01)
    assert.ok(Math.abs(box.max.x-box.min.x-1.71)<.01)
  }finally{
    if(old)Object.defineProperty(globalThis,'document',old)
    else Reflect.deleteProperty(globalThis,'document')
  }
})
