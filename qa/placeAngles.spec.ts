import assert from 'node:assert/strict'
import test from 'node:test'
import {planAngles,wallCandidates} from './placeAngles.mjs'
import {streetViews} from './placeStreet.mjs'

test('missing street views get a pair of distinct wall angles and four-metre walks',async()=>{
  const ways=[200241898]
  const views=await planAngles(ways,[],'wall')
  assert.deepEqual(streetViews(ways,views,true),views)
  assert.deepEqual(views.map(v=>v.id),['h200241898-1','h200241898-2'])
  for(const {viewportWidth,viewportHeight,eyeM,pitch,clearance} of views){
    assert.deepEqual([viewportWidth,viewportHeight],[1211,636])
    assert.equal(eyeM,undefined)
    assert(pitch>0)
    const {from,to,mode}=clearance
    assert.equal(mode,'walk')
    assert(Math.abs(Math.hypot(from[0]-to[0],from[1]-to[1])-4)<1e-6)
  }
})

test('roof inspection keeps a clear survey point, skips blocked and duplicate points and re-aims',async()=>{
  const free={id:'h118441767-2',x:7387,z:8140.7,yaw:0,pitch:0}
  const views=await planAngles([118441767],[{id:'h118441767-1',x:7399,z:8096},free,free],'roof')
  assert.deepEqual([views[0].x,views[0].z],[free.x,free.z])
  assert(Math.hypot(views[1].x-free.x,views[1].z-free.z)>=6)
  assert(views.every(v=>v.eyeM===56&&v.pitch<0))
  assert(Math.abs(views[0].yaw-.23)<.02)
})

test('wall camera starts outside the original edge for both footprint windings',()=>{
  const p=[[0,0],[10,0],[10,20],[0,20]]
  for(const [ring,edge] of [[p,0],[p.slice().reverse(),2]] as const){
    const [a,b]=wallCandidates(ring,edge,30)
    assert.deepEqual(a.focus,[5,0])
    assert.equal(a.x,5)
    assert.ok(a.z<0&&b.z<0&&b.x!==a.x)
  }
  assert.deepEqual(wallCandidates(p,4,30),[])
})

test('upper end walls remain visible above low annexes from two free positions',async()=>{
  const views=await planAngles([51014136],[],'wall',{51014136:0})
  for(const v of views){
    assert.ok(v.x<-7182&&v.z<1810)
    assert.ok(v.pitch>0)
    assert.equal(v.clearance.mode,'walk')
  }
})
