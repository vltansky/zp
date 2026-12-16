import assert from 'node:assert/strict'
import test from 'node:test'
import {tyreTracks} from '../src/tyreTracks.ts'
import type {Player} from '../src/motion.ts'

test('skid strips stop at gaps, expire and never allocate more track geometry',()=>{
  const tracks=tyreTracks()
  const p={x:0,y:1,z:0,yaw:0,model:1,drive:true,skid:1,world:{ground:()=>1}} as Player
  const g=tracks.mesh.geometry
  const buffer=g.getAttribute('position')
  tracks.update(p,.01)
  p.z-=.5;tracks.update(p,.01)
  assert.equal(g.drawRange.count,12)
  p.z-=100;tracks.update(p,.01)
  assert.equal(g.drawRange.count,12)
  p.skid=0;tracks.update(p,.01)
  p.skid=1;p.z-=1;tracks.update(p,.01)
  assert.equal(g.drawRange.count,12)
  for(let i=0;i<320;i++){p.z-=.5;tracks.update(p,.01)}
  assert.equal(g.drawRange.count,g.index!.count)
  assert.equal(buffer,g.getAttribute('position'))
  p.skid=0;tracks.update(p,18)
  assert.equal(tracks.mesh.visible,false)
  assert.equal(g.drawRange.count,0)
})
