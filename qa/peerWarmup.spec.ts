import assert from 'node:assert/strict'
import {test} from 'node:test'
import * as T from 'three'
import {cityActors} from '../src/cityActors.ts'
import {peerWarmup} from '../src/peerWarmup.ts'
import {standIns} from '../src/peerCrowd.ts'

const tick=()=>new Promise<void>(done=>setImmediate(done))
const material=(name:string)=>Object.assign(new T.MeshBasicMaterial(),{name})
const box=(...m:T.Material[])=>new T.Mesh(new T.BoxGeometry(),m.length>1?m:m[0])

test('the shaders of a new body are compiled one at a time, each once',async()=>{
  const body=new T.Group(),paint=material('paint'),glass=material('glass'),tyre=material('tyre')
  const rider=box(material('rider')),spare=box(material('spare'))
  rider.name='Seated passenger';spare.visible=false
  body.add(box(paint),box(paint),box(glass,tyre),rider,spare)
  const asked:string[]=[],finish:(()=>void)[]=[]
  const warm=peerWarmup(o=>new Promise<void>(done=>{
    assert.equal(o.children.length,0)
    asked.push(((o as T.Mesh).material as T.Material).name);finish.push(done)
  }),undefined,ms=>ms>1000?new Promise(()=>{}):Promise.resolve())
  assert.equal(warm.ready(body),false)
  for(const names of [['paint'],['paint','glass'],['paint','glass','tyre']]){
    warm.ready(body)
    await tick()
    assert.deepEqual(asked,names)
    assert.equal(warm.ready(body),false)
    finish.at(-1)!()
  }
  await tick()
  assert.equal(warm.ready(body),true)
  assert.equal(asked.length,3)
})

test('two bodies never compile together, and a failed or silent driver holds nobody back',async()=>{
  const first=box(material('first')),second=box(material('second')),asked:string[]=[]
  const warm=peerWarmup(o=>{
    const {name}=(o as T.Mesh).material as T.Material
    asked.push(name)
    return name==='first'?new Promise(()=>{}):Promise.reject(new Error('lost'))
  },undefined,()=>tick())
  warm.ready(first);warm.ready(second)
  await Promise.resolve();await Promise.resolve()
  assert.deepEqual(asked,['first'])
  for(let i=0;i<12;i++)await tick()
  assert.deepEqual(asked,['first','second'])
  assert.ok(warm.ready(first)&&warm.ready(second))
})

test('a driver that held the picture gets a rest before the next shader',async()=>{
  const rests:number[]=[]
  const warm=peerWarmup(async o=>((o as T.Mesh).material as T.Material).name==='cold'?200:3,undefined,ms=>{
    if(ms===4000)return new Promise(()=>{})
    rests.push(ms)
    return Promise.resolve()
  })
  const body=new T.Group()
  body.add(box(material('cold')),box(material('known')))
  warm.ready(body)
  for(let i=0;i<4;i++)await tick()
  assert.deepEqual(rests,[600,80])
  assert.ok(warm.ready(body))
})

test('after a slow shader the next one waits until the player stands',async()=>{
  const asked:string[]=[]
  let standing=false
  const warm=peerWarmup(async o=>{asked.push((o.material as T.Material).name);return 200},()=>standing,ms=>ms===4000?new Promise(()=>{}):tick())
  const body=new T.Group()
  body.add(box(material('first')),box(material('second')))
  warm.ready(body)
  for(let i=0;i<12;i++)await tick()
  assert.deepEqual(asked,['first'])
  standing=true
  for(let i=0;i<12;i++)await tick()
  assert.deepEqual(asked,['first','second'])
})

test('bodies are prepared ahead only while the player is choosing',async()=>{
  const bodies=['one','two','three'].map(name=>box(material(name))),asked:string[]=[]
  const warm=peerWarmup(async o=>{asked.push((o.material as T.Material).name)},undefined,ms=>ms===4000?new Promise(()=>{}):Promise.resolve())
  await warm.ahead(bodies,()=>asked.length<2)
  assert.deepEqual(asked,['one','two'])
  assert.ok(warm.ready(bodies[1]))
  assert.equal(warm.ready(bodies[2]),false)
})

test('a stand-in shows until the new body is compiled, and without a compiler the body is drawn at once',async()=>{
  const before=globalThis.document
  const element=()=>({append(){},remove(){},style:{},lastChild:{textContent:''},firstElementChild:{textContent:''},classList:{toggle(){}},toggleAttribute(){},setAttribute(){},removeAttribute(){},dataset:{}})
  Object.assign(globalThis,{document:{createElement:element,createTextNode:()=>({}),getElementById:element}})
  try{
    const clips=['Idle','Walk','Run'].map(name=>new T.AnimationClip(name,1,[]))
    const car=box(material('car')),cam=new T.PerspectiveCamera()
    let finish=()=>{}
    const city=(compile?:(o:T.Object3D)=>Promise<unknown>)=>{
      const actors=cityActors(new T.Scene(),cam,Array(12).fill(car),new T.Group(),clips,()=>false,undefined,undefined,compile&&peerWarmup(compile),4)
      actors.receive('peer',{x:0,y:0,z:-100,yaw:0,model:3,seq:1} as Parameters<typeof actors.receive>[1])
      return actors
    }
    const draw=(actors:ReturnType<typeof city>)=>{
      actors.frame(.016,performance.now(),0,new Map(),'',new Map(),new T.Vector3(),2,true)
      return [actors.drawn(),standIns.cars.length]
    }
    assert.deepEqual(draw(city()),[1,0])
    const phone=city(()=>new Promise<void>(done=>{finish=done}))
    assert.deepEqual(draw(phone),[0,1])
    await tick()
    assert.deepEqual(draw(phone),[0,1])
    finish()
    await new Promise(done=>setTimeout(done,150))
    assert.deepEqual(draw(phone),[1,0])
    assert.equal(phone.arrived(),1)
  }finally{Object.assign(globalThis,{document:before})}
})
