import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {jumpTarget} from './harness.mjs'

test('a place id keeps its own spot and a second pose only turns the camera',()=>{
  assert.deepEqual(jumpTarget('home',{yaw:1,pitch:0,fov:62}),{place:'home',pose:{yaw:1,pitch:0,fov:62}})
})

test('coordinates in the second pose throw instead of framing the place itself',()=>{
  assert.throws(()=>jumpTarget('home',{x:965,z:1031,yaw:-.9}),/first argument/)
})

test('every reference camera is a usable jump that looks along its yaw',()=>{
  for(const camera of JSON.parse(readFileSync(new URL('cameras.json',import.meta.url),'utf8'))){
    const {place,pose}=jumpTarget(camera)
    assert.deepEqual(place.p,[camera.x,camera.z],camera.id)
    assert.deepEqual(pose,{yaw:camera.yaw,pitch:camera.pitch,fov:camera.fov},camera.id)
    const [tx,tz]=place.target
    assert.ok(Math.abs(Math.atan2(tx-camera.x,camera.z-tz)-Math.atan2(Math.sin(camera.yaw),Math.cos(camera.yaw)))<1e-9,camera.id)
  }
})

test('a pose without coordinates is an error',()=>{
  assert.throws(()=>jumpTarget({yaw:1}),/numeric x and z/)
})

test('a player request heading in degrees looks the same way as its yaw',()=>{
  const {place,pose}=jumpTarget({x:385,z:-220,heading:90})
  assert.equal(pose.yaw,Math.PI/2)
  assert.ok(place.target[0]>385&&Math.abs(place.target[1]+220)<1e-9)
})
