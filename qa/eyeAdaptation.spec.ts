import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Texture} from 'three'
import {local} from '../src/localExposure.ts'
import {eye,eyeAdaptation,eyeOpen,eyeRange} from '../src/eyeAdaptation.ts'

test('only desktop play meters the frame, never a phone or a ?qa page',()=>{
  assert.ok(eyeOpen(false,false))
  for(const mobile of [false,true])assert.ok(!eyeOpen(mobile,true))
  assert.ok(!eyeOpen(true,false))
})

test('exposure stays within -0.5 and +0.7 stops and is fixed at night and over the map',()=>{
  assert.deepEqual(eyeRange(0),[-.5,.7])
  for(const darkness of [-1,0,.3,.8,1,2]){
    const [low,high]=eyeRange(darkness)
    assert.ok(low>=-.5&&low<=0&&high>=0&&high<=.7)
  }
  for(const [low,high] of [eyeRange(1),eyeRange(0,true)])assert.ok(low===0&&high===0)
})

test('hour and weather move the expected light, not the exposure',()=>{
  const {begin,state}=eyeAdaptation(new Texture())
  begin(0,.016,0)
  assert.equal(state.key.value,eye.key)
  begin(0,.016,0,-.83)
  assert.equal(state.key.value,eye.key-.83)
})

test('the eye snaps after a camera cut and eases between ordinary frames',()=>{
  const {begin,reset,state}=eyeAdaptation(new Texture())
  const snapped=(cut:number)=>{begin(cut,1/60,0);return state.snap.value}
  assert.ok(snapped(3))
  assert.ok(!snapped(3))
  assert.ok(snapped(4))
  assert.ok(!snapped(4))
  // Leaving the low preset must not ease from a stale exposure.
  reset()
  assert.ok(snapped(4))
})

test('the eye closes faster than it opens, at the same speed for any frame rate',()=>{
  const {begin,state}=eyeAdaptation(new Texture())
  assert.ok(eye.closing>eye.opening)
  const left=(fps:number)=>{
    begin(0,1/fps,0)
    return state.rates.value.toArray().map(rate=>(1-rate)**fps)
  }
  const [slow,fast]=[left(30),left(240)]
  assert.ok(slow[0]<slow[1])
  for(const i of [0,1])assert.ok(Math.abs(slow[i]-fast[i])<1e-9)
  // A long stall cannot jump past the goal.
  begin(0,30,0)
  assert.ok(state.rates.value.x<1)
})

test('the meter never reads the pixel it writes, and the display reads the fresh one',()=>{
  const {begin,uniforms}=eyeAdaptation(new Texture())
  const a=begin(0,.016,0)
  assert.equal(uniforms.eyeExposure.value,a.texture)
  const b=begin(0,.016,0)
  assert.notEqual(a,b)
  assert.equal(uniforms.eyeExposure.value,b.texture)
  assert.equal(begin(0,.016,0),a)
  assert.deepEqual([a.width,a.height],[1,1])
})

test('areas of the frame move by day only, never over the map, and start at once after a cut',()=>{
  const {begin,areas}=eyeAdaptation(new Texture())
  const stops=()=>areas.state.share.value.toArray()
  begin(1,1/60,0)
  assert.deepEqual(stops(),[local.sun,local.shade])
  assert.equal(areas.state.rate.value,1)
  begin(1,1/60,0)
  assert.ok(areas.state.rate.value<.3)
  begin(1,1/60,1)
  assert.deepEqual(stops(),[0,0])
  begin(1,1/60,0,0,true)
  assert.deepEqual(stops(),[0,0])
  // Midday must stay sunny and warm: a third of a stop at the very most.
  assert.ok(local.sun*local.ends<=.34&&local.shade*local.ends<=.7)
})

test('the pass never reads the image it writes, and the display reads the fresh one',()=>{
  const {begin,uniforms,areas}=eyeAdaptation(new Texture())
  begin(0,.016,0)
  const a=areas.target.texture
  assert.equal(uniforms.localLight.value,a)
  begin(0,.016,0)
  assert.notEqual(areas.target.texture,a)
  assert.equal(uniforms.localLight.value,areas.target.texture)
})
