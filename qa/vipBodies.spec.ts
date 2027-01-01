import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import {importSource} from './mount.mjs'
import {tracks} from '../src/vehiclePose.ts'

const {T,bmwM5,audiRS6}=await importSource(`
  export * as T from 'three'
  export {bmwM5} from './src/bmwm5.ts'
  export {audiRS6} from './src/audirs6.ts'
`)
// Three reports loading progress, which Node has no event for.
Object.assign(globalThis,{ProgressEvent:class extends Event{}})
const packed=(file:string)=>'data:model/gltf-binary;base64,'+readFileSync(file).toString('base64')
const stub={createElement:()=>({getContext:()=>({fillRect(){},fillText(){}})})}

// Sizes from the catalogues, see docs/car-bmwm5.md and docs/car-audirs6.md.
for(const [name,build,file,model,length,width,height] of [
  ['BMW M5',bmwM5,'assets/bmwm5.glb',14,4.784,1.8,1.437],
  ['Audi RS6',audiRS6,'assets/audirs6.glb',15,4.928,1.889,1.456],
] as const)test(`the ${name} keeps its catalogue size, four tyres on the road and both plates facing out`,async()=>{
  const old=Object.getOwnPropertyDescriptor(globalThis,'document')
  Object.defineProperty(globalThis,'document',{value:stub,configurable:true})
  try{
    const car=await build(packed(file))
    const [front,rear,half]=tracks[model]
    const wheels=car.children.filter((o:any)=>o.name.startsWith('Wheel'))
    assert.equal(wheels.length,4)
    for(const wheel of wheels){
      assert.equal(wheel.position.z,wheel.name.includes('Front')?-front:rear)
      assert.equal(Math.abs(wheel.position.x),half)
      assert.ok(Math.abs(new T.Box3().setFromObject(wheel,true).min.y)<.002)
    }
    const plates=car.children.filter((o:any)=>o.name==='Plate')
    assert.equal(plates.length,2)
    for(const tag of plates)assert.ok(Math.cos(tag.rotation.y)*tag.position.z>2.3)
    const shell=car.children.find((o:any)=>o.material?.name==='ZAZ enamel')
    const size=new T.Box3().setFromObject(shell,true)
    // The painted mirrors stand wider than the catalogue width.
    const at=shell.geometry.attributes.position,p=new T.Vector3()
    let side=0
    for(let i=0;i<at.count;i++){
      p.fromBufferAttribute(at,i).applyMatrix4(shell.matrixWorld)
      if(p.y<.85)side=Math.max(side,Math.abs(p.x))
    }
    const real=[size.max.z-size.min.z,side*2,size.max.y].map(v=>+v.toFixed(3))
    for(const [i,wanted] of [length,width,height].entries())
      // The flares miss the catalogue width by up to 27 mm.
      assert.ok(Math.abs(real[i]-wanted)<(i===1?.028:.008),`${real} against ${[length,width,height]}`)
  }finally{
    if(old)Object.defineProperty(globalThis,'document',old)
    else Reflect.deleteProperty(globalThis,'document')
  }
})
