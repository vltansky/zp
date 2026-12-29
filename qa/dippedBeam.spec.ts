import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {beamPitch,dipped,dippedBeam} from '../src/dippedBeam.ts'

test('the spotlight chunk carries one dipped cutoff',()=>{
  dippedBeam();dippedBeam()
  const chunk=T.ShaderChunk.lights_pars_begin
  assert.equal(chunk.split('float beamRise').length,2,'patched once')
  // Only the spotlight function changes; lamps and the sun keep their light.
  const at=chunk.indexOf('float beamRise')
  assert.ok(at>chunk.indexOf('void getSpotLightInfo')&&at<chunk.indexOf('#if NUM_RECT_AREA_LIGHTS'))
})

test('the beam is full on the road and cut near the horizon',()=>{
  const height=.71,share=(rise:number)=>1-(1-dipped.spill)*T.MathUtils.smoothstep(rise,dipped.full,dipped.cut)
  // Rise over the axis of a point `up` metres above the road, `ahead` metres on.
  const at=(ahead:number,up:number)=>share((up-height)/ahead+dipped.drop)
  for(const ahead of [5,10,20])assert.ok(at(ahead,0)>.99,'road at '+ahead+' m')
  assert.ok(at(10,.4)>.9,'bumper of the car ahead')
  assert.ok(at(10,1.3)<.06,'its rear window')
  assert.ok(at(25,4)<.06,'crowns')
  assert.ok(dipped.spill>0,'signs and faces above the cutoff keep some light')
})

test('braking lowers the beam relative to the hill, with impact pitch limited',()=>{
  for(const grade of [-.09,0,.08]){
    assert.equal(beamPitch(grade,0),grade)
    assert.ok(beamPitch(grade,-.03)<grade)
    assert.ok(beamPitch(grade,.02)>grade)
    assert.ok(beamPitch(grade,-.5)>=grade-.025)
    assert.ok(beamPitch(grade,.5)-dipped.drop<grade)
  }
})
