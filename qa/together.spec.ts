import test from 'node:test'
import assert from 'node:assert/strict'
import {pinMessage,readPin,convoy,toastPair} from '../src/together.ts'
import type {Point} from '../src/types.ts'

test('room pins are metres inside the current map',()=>{
  const bounds=[-100,-200,300,400]
  assert.deepEqual(readPin(pinMessage([-23.4,399.9]),bounds),[-23,400])
  for(const bad of ['📍 Маршрут 1 401','📍 Маршрут -101 0','📍 Маршрут 1 2 now','hello','📍 Маршрут NaN 2'])
    assert.equal(readPin(bad,bounds),undefined)
})

test('a convoy waits through a stop, tracks altitude and yields to manual routes',()=>{
  const track=convoy(),first:Point=[0,0]
  const map:{goal:Point|undefined}={goal:first}
  track.start('pilot',first)
  const leader={x:2,y:35,z:1}
  const find=(id:string)=>id==='pilot'?leader:undefined
  assert.equal(track.update(map,0,find),true)
  assert.equal(map.goal,first)
  assert.equal(track.altitude(15),' · ↑20 м')
  leader.x=70
  assert.equal(track.update(map,500,find),true)
  assert.equal(map.goal,first)
  assert.equal(track.update(map,1000,find),true)
  assert.deepEqual(map.goal,[70,1])
  map.goal=[70,1]
  assert.equal(track.update(map,1100,find),false)
  assert.deepEqual(map.goal,[70,1])
  track.start('gone',first)
  map.goal=first
  assert.equal(track.update(map,1200,find),false)
  assert.equal(map.goal,undefined)
})

test('a reply works in either order, once, only at the same seat',()=>{
  const pair=toastPair(),chair={},other={}
  assert.equal(pair(chair,'',100),undefined)
  assert.equal(pair(chair,'Sam',3100),'Sam')
  assert.equal(pair(chair,'Lee',3300),undefined)
  assert.equal(pair(chair,'',3500),'Lee')
  assert.equal(pair(chair,'Lee',4100),undefined)
  assert.equal(pair(chair,'',7101),undefined)
  assert.equal(pair(other,'Sam',7200),undefined)
})
