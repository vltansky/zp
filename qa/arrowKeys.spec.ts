import test from 'node:test'
import assert from 'node:assert/strict'
import {keyDrive} from '../src/joystick.ts'
import {Player} from '../src/motion.ts'
import type {World} from '../src/geography.ts'

const flat={crossingAt:()=>undefined,street:()=>({edge:{r:{w:10}},d:0}),ground:()=>0,wall:()=>false,wet:()=>false,height:()=>0} as unknown as World
const drive=(...codes:string[])=>keyDrive(new Set(codes))
const pairs=[['KeyW','ArrowUp'],['KeyS','ArrowDown'],['KeyA','ArrowLeft'],['KeyD','ArrowRight']]
test('each arrow gives the same axes as its WASD key',()=>{
  for(const [letter,arrow] of pairs)assert.deepEqual(drive(arrow),drive(letter),arrow)
  assert.deepEqual(drive('ArrowUp','ArrowRight','ShiftLeft'),{f:1,s:1,fast:true})
  assert.deepEqual(drive('ArrowDown','KeyA'),{f:-1,s:-1,fast:false})
  assert.deepEqual(drive('ArrowUp','KeyS'),{f:0,s:0,fast:false},'opposite keys cancel')
})
test('a direction held by both keys stays held until both lift',()=>{
  for(const [letter,arrow] of pairs){
    const keys=new Set([letter,arrow])
    const both=keyDrive(keys)
    assert.ok(Math.abs(both.f)+Math.abs(both.s)===1,'two keys do not double the axis')
    keys.delete(letter)
    assert.deepEqual(keyDrive(keys),both,letter+' lift keeps '+arrow)
    keys.add(letter);keys.delete(arrow)
    assert.deepEqual(keyDrive(keys),both,arrow+' lift keeps '+letter)
    keys.delete(letter)
    assert.deepEqual(keyDrive(keys),{f:0,s:0,fast:false})
  }
})
test('photo mode keeps the arrows for the lens',()=>{
  assert.deepEqual(keyDrive(new Set(['ArrowUp','ArrowLeft']),false),{f:0,s:0,fast:false})
  assert.deepEqual(keyDrive(new Set(['KeyW','ArrowLeft']),false),{f:1,s:0,fast:false})
})
const run=(car:boolean,...codes:string[])=>{
  const p=new Player(flat),{f,s,fast}=drive(...codes)
  p.drive=car
  for(let i=0;i<200;i++)p.tick(.01,f,s,fast,false,false)
  return [p.x,p.z,p.yaw,p.speed]
}
test('arrows walk and drive exactly like WASD',()=>{
  for(const car of [false,true])for(const [letter,arrow] of [['KeyW','ArrowUp'],['KeyS','ArrowDown']]){
    assert.deepEqual(run(car,arrow),run(car,letter))
    assert.deepEqual(run(car,arrow,'ArrowRight'),run(car,letter,'KeyD'))
    assert.deepEqual(run(car,arrow,'ArrowLeft'),run(car,letter,'KeyA'))
  }
})
