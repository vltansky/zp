import test from 'node:test'
import assert from 'node:assert/strict'
import {ambientMix} from '../src/citySound.ts'

const listener={x:0,z:0,yaw:0}
const city=[{type:'fountain',p:[-7,4]},{type:'tree',p:[2,-6]},{type:'bus_stop',p:[3,4]}] as const
const bus={x:5,z:0,speed:11}
test('turning the listener reverses water and tyre direction without changing their gain',()=>{
  const scene=ambientMix(listener,city,[bus],14,false)
  const turned=ambientMix({...listener,yaw:Math.PI},city,[bus],14,false)
  assert.ok(scene.water.pan<0&&scene.road.pan>0&&scene.road.gain>0)
  assert.ok(turned.water.pan>0&&turned.road.pan<0)
  assert.equal(scene.water.gain,turned.water.gain)
  assert.equal(scene.road.gain,turned.road.gain)
  assert.equal(ambientMix(listener,city,[],14,false).road.gain,0)
  assert.equal(ambientMix(listener,city,[{...bus,speed:0}],14,false).road.gain,0)
})

test('daylight bird calls follow trees, quiet in rain, at night and after leaving the source',()=>{
  assert.ok(ambientMix(listener,city,[],14,false).birds.gain>0)
  assert.equal(ambientMix(listener,city,[],1,false).birds.gain,0)
  assert.equal(ambientMix(listener,city,[],14,true).birds.gain,0)
  const far=ambientMix({...listener,z:140},city,[bus],14,false)
  assert.ok(Object.values(far).every(s=>s.gain===0))
})

test('all roads and destinations resolve to a footfall, benches and stops carry voices, and water crosses a tile seam',async()=>{
  const {soundSources}=await import('../src/citySound.ts')
  const {World}=await import('../src/geography.ts')
  const {cityPayload}=await import('../cityPayload.mjs')
  const {gunzipSync}=await import('node:zlib')
  const w=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()))
  const sources=soundSources(w,[])
  const {roadStep,scuff,stepSurface}=await import('../src/stepSound.ts')
  const {finishFor}=await import('../src/roadFinish.ts')
  for(const road of w.city.roads){
    const material=roadStep(road)
    assert.ok(scuff[material],String(road.id))
    if(road.type==='steps')assert.equal(material,'stair')
    else if(road.surface==='metal')assert.equal(material,'metal')
    else if(finishFor(road)==='gravel')assert.equal(material,'gravel')
    else if(finishFor(road)==='asphalt')assert.equal(material,'asphalt')
  }
  for(const place of w.city.places)assert.ok(scuff[stepSurface(w,...place.p)],place.id)
  for(const item of w.city.items){
    if(item.type!=='bus_stop'&&item.type!=='bench')continue
    const ear={x:item.p[0],z:item.p[1],yaw:0}
    assert.equal(ambientMix(ear,sources(ear),[],15,false).voices.gain,1)
  }
  for(const x of [383,385,390,403,426]){
    const ear={x,z:5-(x-383)*1.2,yaw:0}
    const mix=ambientMix(ear,sources(ear),[],14,false)
    assert.ok(mix.water.gain>.48&&mix.water.gain<=1,x.toString())
  }
})

test('stops, courtyard benches, private yards and buses have bounded local sound',()=>{
  const items=[...city,{type:'yard',p:[-3,4]},{type:'bench',p:[1,-1]}] as const
  const coach={...bus,speed:0,service:{coach:true}}
  const mix=ambientMix(listener,items,[coach,coach],14,false)
  assert.ok(mix.voices.gain>0&&mix.voices.pan>0&&mix.dog.pan<0)
  assert.ok(mix.transit.gain>0&&mix.transit.gain<=1)
  assert.equal(mix.transit.gain,ambientMix(listener,items,[coach],14,false).transit.gain)
  assert.equal(ambientMix(listener,items,[bus],14,false).transit.gain,0)
  for(const quiet of [ambientMix(listener,items,[],2,false),ambientMix(listener,items,[],14,true)]){
    assert.equal(quiet.voices.gain,0)
    assert.equal(quiet.dog.gain,0)
  }
})

test('cadence follows real distance, including stair treads, and resets on interruption',async()=>{
  const {cadence}=await import('../src/stepSound.ts')
  for(const fps of [20,60,120]){
    const step=cadence()
    let hits=0
    for(let i=0;i<fps*10;i++)if(step(1.53/fps,1/fps))hits++
    assert.equal(hits,20)
    step(.4,.2)
    step(0,.1)
    assert.equal(step(.1,.1),false)
    assert.ok(step(.3,.1,.3))
  }
})
