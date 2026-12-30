import assert from 'node:assert/strict'
import {test} from 'node:test'
import * as T from 'three'
import {cityPass,markCullBox,withFrustumCull} from '../src/sceneCull.ts'
import {LandmarkStream,landmarkBounds,type LandmarkWork} from '../src/landmarkStream.ts'

test('the opening loads the nearby landmark footprint before farther districts',()=>{
  const drawn:string[]=[]
  const jobs:LandmarkWork[]=[
    {bounds:landmarkBounds([[5300,3420]],12),build:()=>{drawn.push('station')}},
    {bounds:landmarkBounds([[360,30],[475,-110]],6),build:()=>{drawn.push('boulevard')}},
    {bounds:landmarkBounds([[-108,-389],[-197,-342]],75),build:()=>{drawn.push('stadium')}}
  ]
  const stream=new LandmarkStream(jobs)
  for(const _ of stream.prepare(80,-472,800)){}
  assert.deepEqual(drawn,['stadium','boulevard'])
  assert.equal(stream.revision,2)
  for(const _ of stream.prepare(5290,3400,120)){}
  assert.deepEqual(drawn,['stadium','boulevard','station'])
})

test('a map waits for complete landmarks with more distant prefetch left in progress',()=>{
  const drawn:string[]=[]
  const stream=new LandmarkStream([
    {bounds:landmarkBounds([[10,0]],2),*build(){yield;drawn.push('map')}},
    {bounds:landmarkBounds([[150,0]],2),*build(){yield;drawn.push('prefetch')}}
  ])
  assert.equal(stream.load(0,0,40,0,200),false)
  assert.equal(stream.revision,0)
  assert.deepEqual(drawn,[])
  assert.equal(stream.load(0,0,40,0,200),true)
  assert.deepEqual(drawn,['map'])
  assert.equal(stream.load(150,0,40,0,200),false)
  assert.equal(stream.load(150,0,40,0,200),true)
  assert.deepEqual(drawn,['map','prefetch'])
  assert.equal(stream.revision,2)
})

test('jumping elsewhere can pause an unfinished site and resume it without rebuilding',()=>{
  const events:string[]=[]
  const stream=new LandmarkStream([
    {bounds:landmarkBounds([[0,0]],2),*build(){events.push('start');yield;events.push('finish')}},
    {bounds:landmarkBounds([[2400,0]],2),build(){events.push('jump')}}
  ])
  assert.equal(stream.load(0,0,100,0),false)
  assert.equal(stream.load(2400,0,100,0),true)
  assert.equal(stream.load(0,0,100,0),true)
  assert.equal(stream.load(0,0,100,0),true)
  assert.deepEqual(events,['start','jump','finish'])
})

test('a landmark too far away to cast a shadow here does not redraw the shadows',()=>{
  const stream=new LandmarkStream([
    {bounds:landmarkBounds([[300,0]],2),build(){}},
    {bounds:landmarkBounds([[2600,0]],2),build(){}}
  ])
  assert.equal(stream.load(0,0,3000,Infinity),true)
  assert.equal(stream.revision,2)
  assert.equal(stream.casters,1)
})

test('a landmark is skipped whole only past the range of its farthest part',()=>{
  const scene=new T.Scene(),site=new T.Group(),camera=new T.PerspectiveCamera(60,1,.1,5000)
  for(const [x,reach] of [[-20,150],[20,400]]){
    const part=new T.LOD()
    part.position.set(x,0,0)
    part.addLevel(new T.Mesh(new T.BoxGeometry(4,4,4)),0)
    part.addLevel(new T.Object3D(),reach)
    site.add(part)
  }
  scene.add(site)
  site.updateMatrixWorld(true)
  markCullBox(site)
  const drawn=(z:number,view:T.Camera=camera)=>{
    view.position.z=z;view.updateMatrixWorld(true)
    return withFrustumCull(view,scene,()=>site.visible)
  }
  assert.equal(drawn(300),true)
  assert.equal(drawn(400),true)
  assert.equal(drawn(420),false)
  assert.equal(site.visible,true)
  assert.equal(drawn(420,new T.OrthographicCamera(-50,50,50,-50,1,1000)),true)
})

test('proximity-gated async landmark loaders stay idle out of reach and expand cleanly on approach',async()=>{
  let loads=0
  let release!:(works:LandmarkWork[])=>void
  const drawn:string[]=[]
  const stream=new LandmarkStream([
    {bounds:landmarkBounds([[2600,0]],20),load:()=>{
      loads++
      return new Promise<LandmarkWork[]>(resolve=>{release=resolve})
    }},
    {bounds:landmarkBounds([[2600,30]],20),build:()=>{drawn.push('nearby-sync')}}
  ])
  // Out of reach at the starter courtyard: async loader must never start.
  for(const _ of stream.prepare(0,0,1500)){}
  assert.equal(loads,0)
  assert.equal(stream.load(0,0,1500,Infinity),true)
  assert.equal(loads,0)

  // Prefetch ring starts loading without blocking the current view.
  assert.equal(stream.load(1900,0,500,Infinity,300),true)
  assert.equal(loads,1)
  assert.deepEqual(drawn,['nearby-sync'])

  // Approaching within reach waits until the chunk resolves without hanging budget=Infinity.
  for(const _ of stream.prepare(2600,0,100)){}
  assert.equal(stream.load(2600,0,100,Infinity),false)
  assert.equal(loads,1)
  assert.equal(stream.revision,1)

  // Resolving replaces the placeholder with concrete sites and updates revision + casters.
  release([
    {bounds:landmarkBounds([[2600,0]],10),build:()=>{drawn.push('khortytsia-site')}}
  ])
  await Promise.resolve()
  assert.equal(stream.load(2600,0,100,Infinity),true)
  assert.deepEqual(drawn,['nearby-sync','khortytsia-site'])
  assert.equal(stream.revision,2)
  assert.equal(stream.casters,2)
})

test('a rejected async landmark loader fails open instead of stalling readiness forever',async()=>{
  const origError=console.error
  console.error=()=>{}
  try{
    const stream=new LandmarkStream([
      {bounds:landmarkBounds([[0,0]],10),load:()=>Promise.reject(new Error('offline'))}
    ])
    assert.equal(stream.load(0,0,100,Infinity),false)
    await new Promise(resolve=>setTimeout(resolve,0))
    assert.equal(stream.load(0,0,100,Infinity),true)
    assert.equal(stream.revision,0)
  }finally{console.error=origError}
})

test('the city skips off-camera groups only until shadow collection starts',()=>{
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(60,1,.1,100)
  const site=new T.Group()
  site.add(new T.Mesh(new T.BoxGeometry()))
  site.position.z=20
  scene.add(site)
  site.updateMatrixWorld(true)
  markCullBox(site)
  const renderer={shadowMap:{render(){assert.equal(site.visible,true)}}} as unknown as T.WebGLRenderer
  const draw=cityPass(renderer,scene,camera)
  draw(()=>{
    assert.equal(site.visible,false)
    renderer.shadowMap.render([],scene,camera)
  })
  assert.throws(()=>draw(()=>{throw Error('interrupted')}),/interrupted/)
  assert.equal(site.visible,true)
  camera.rotation.y=Math.PI
  draw(()=>assert.equal(site.visible,true))
})
