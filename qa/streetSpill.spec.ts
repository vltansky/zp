import test from 'node:test'
import assert from 'node:assert/strict'
import {nightPower} from '../src/lampGlow.ts'
import {streetSpill,roomSeconds,spillUniforms} from '../src/streetSpill.ts'
import type {Motorist} from '../src/traffic.ts'
import type {Player} from '../src/motion.ts'

test('nearby headlights face forward and brakes spill onto the follower, with no stale emitters',()=>{
  const p={x:0,z:0,y:6,yaw:0,braking:true,drive:true,world:{height:()=>6}} as unknown as Player
  const car={x:4,z:2,u:1,v:0,braking:true} as Motorist
  const {beamSources:{value:beams},brakeSources:{value:brakes},spillAxes:{value:axes}}=spillUniforms
  nightPower.value=1
  streetSpill(p,[car,{...car,x:65}],p,.1,true)
  assert.equal(beams[0].x,6)
  assert.equal(beams[0].w,1)
  assert.equal(beams[1].w,0)
  assert.equal(brakes[0].x,2)
  assert.equal(axes[0].x,1)
  assert.equal(axes[0].z,-1)
  assert.equal(brakes[1].z,2)
  assert.equal(axes[1].w,1)
  streetSpill(p,[car],p,.1,false)
  assert.equal(roomSeconds.value,.1)
  for(const v of [...beams,...brakes])assert.equal(v.w,0)
  nightPower.value=0
})
