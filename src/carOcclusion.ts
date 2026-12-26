import * as T from 'three'
import OcclusionWorker from './carOcclusionWorker.ts?worker&inline'
import {bakeOcclusion,type BakePart} from './carBake.ts'
import {clear,shadeCar} from './carFinish.ts'

// Bake time and size, read by QA as window.carOcclusion once `done` is set.
const occlusionStats={ms:0,prepare:0,vertices:0,cars:0,done:false,worker:false,models:{} as Record<string,{occlusion:number;crease:number;roof:number}>}
Object.assign(globalThis,{carOcclusion:occlusionStats})
// Boot the worker while the models download. Started later, it waited for a
// main thread busy compiling shaders and the bake arrived seconds late.
let early:Worker|undefined
try{if(typeof Worker!=='undefined')early=new OcclusionWorker()}catch{early=undefined}

type Slot={attribute:T.BufferAttribute;sum:Float32Array;baked:number}

// Attach `carOcclusion` (x: occlusion, y: cavity; 0 is open) to every car
// mesh now, zero-filled, and bake it off the main thread. Traffic pools and
// meshopt LODs made later reuse the same attribute object, so filling it in
// place reaches every copy. Call before the traffic snapshot.
export function occludeCars(cars:T.Object3D[]){
  const start=performance.now()
  const slots=new Map<T.BufferGeometry,Slot>()
  const jobs:{name:string;parts:BakePart[];geometries:T.BufferGeometry[]}[]=[]
  for(const car of cars){
    car.updateMatrixWorld(true)
    const frame=car.matrixWorld.clone().invert()
    const parts:BakePart[]=[],geometries:T.BufferGeometry[]=[]
    car.traverse(o=>{
      if(!(o instanceof T.Mesh)||o instanceof T.InstancedMesh)return
      for(const m of ([] as T.Material[]).concat(o.material))shadeCar(m)
      const g=o.geometry as T.BufferGeometry,position=g.attributes.position
      if(!position||o.name==='Plate')return
      let slot=slots.get(g)
      if(!slot){
        const attribute=g.attributes.carOcclusion instanceof T.BufferAttribute?g.attributes.carOcclusion:
          new T.BufferAttribute(new Uint8Array(position.count*2),2,true)
        g.setAttribute('carOcclusion',attribute)
        slots.set(g,slot={attribute,sum:new Float32Array(position.count*2),baked:0})
      }
      const flat=(a:T.BufferAttribute|T.InterleavedBufferAttribute)=>a instanceof T.BufferAttribute&&a.array instanceof Float32Array&&a.itemSize===3?a.array:
        Float32Array.from({length:a.count*3},(_,i)=>a.getComponent(Math.floor(i/3),i%3))
      let wheel=false
      for(let node:T.Object3D|null=o;node&&node!==car;node=node.parent)if(node.name.startsWith('Wheel'))wheel=true
      // The worker copies the buffers and moves them into the car frame.
      parts.push({position:flat(position),normal:g.attributes.normal?flat(g.attributes.normal):null,index:g.index?g.index.array:null,
        matrix:new T.Matrix4().multiplyMatrices(frame,o.matrixWorld).toArray(),wheel,
        twoSided:([] as T.Material[]).concat(o.material).some(m=>m.side===T.DoubleSide),
        occluder:!o.userData.thin&&!([] as T.Material[]).concat(o.material).every(clear)})
      geometries.push(g)
      const count=position.count
      occlusionStats.vertices+=count
    })
    if(parts.length)jobs.push({name:car.name,parts,geometries})
  }
  occlusionStats.cars=jobs.length
  occlusionStats.prepare=performance.now()-start
  // A geometry drawn more than once in a car, such as a shared wheel,
  // averages its instances.
  function apply(job:typeof jobs[number],out:Uint8Array[],roof:number){
    // Mean per model, so QA can tell an unbaked or all-black car.
    let occlusion=0,crease=0,n=0
    for(const bytes of out)for(let i=0;i<bytes.length;i+=2){occlusion+=bytes[i];crease+=bytes[i+1];n++}
    occlusionStats.models[job.name]={occlusion:occlusion/n/255,crease:crease/n/255,roof}
    job.geometries.forEach((g,k)=>{
      const slot=slots.get(g)!,bytes=out[k],a=slot.attribute.array as Uint8Array
      slot.baked++
      for(let i=0;i<bytes.length;i++){slot.sum[i]+=bytes[i];a[i]=Math.round(slot.sum[i]/slot.baked)}
      slot.attribute.needsUpdate=true
    })
  }
  let pending=jobs.length
  const finish=()=>{if(--pending===0){occlusionStats.ms=performance.now()-start;occlusionStats.done=true}}
  if(!pending){occlusionStats.done=true;return}
  // One car per slice when no worker is available, between frames.
  const fallback=(from:number)=>{
    let k=from
    const next=()=>{
      if(k>=jobs.length)return
      const job=jobs[k++]
      const {bytes,roof}=bakeOcclusion(job.parts)
      apply(job,bytes,roof);finish()
      setTimeout(next,0)
    }
    setTimeout(next,0)
  }
  let worker=early
  early=undefined
  if(!worker&&typeof Worker!=='undefined'){
    try{worker=new OcclusionWorker()}catch{worker=undefined}
  }
  if(!worker){fallback(0);return}
  occlusionStats.worker=true
  // Queue every car at once: the worker keeps baking while the main thread
  // compiles shaders, and results apply whenever it is free.
  let received=0
  worker.onmessage=({data}:{data:{id:number;out:Uint8Array[];roof:number}})=>{
    apply(jobs[data.id],data.out,data.roof);finish()
    jobs[data.id].parts=[]
    if(++received===jobs.length)worker.terminate()
  }
  worker.onerror=e=>{e.preventDefault();console.error('Car occlusion',e.message);worker.terminate();occlusionStats.worker=false;fallback(received)}
  jobs.forEach((job,id)=>worker.postMessage({id,parts:job.parts}))
}
