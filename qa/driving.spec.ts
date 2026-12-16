import test from 'node:test'
import assert from 'node:assert/strict'
import {Player} from '../src/motion.ts'
import type {World} from '../src/geography.ts'

function track(){
  const p=new Player({street:()=>({edge:{r:{w:10}},d:0}),ground:()=>0,wall:()=>false,wet:()=>false} as unknown as World)
  p.drive=true
  p.speed=16
  return p
}
test('handbrake breaks rear grip and releasing it restores traction',()=>{
  const p=track()
  for(let i=0;i<40;i++)p.tick(.01,1,1,false,true,false)
  assert.ok(p.side< -2&&p.yaw>.35&&p.speed<16)
  for(let i=0;i<100;i++)p.tick(.01,0,0,false,false,false)
  assert.ok(Math.abs(p.side)<.1)
})
test('braking through zero delays reverse and a collision cancels lateral motion',()=>{
  const p=track()
  p.speed=.05
  for(let i=0;i<10;i++)p.tick(.01,-1,0,false,false,false)
  assert.equal(p.speed,0)
  for(let i=0;i<50;i++)p.tick(.01,-1,0,false,false,false)
  assert.ok(p.speed<0)
  p.side=2;p.obstacle=()=>true
  p.tick(.01,0,0,false,false,false)
  assert.equal(p.side,0)
  assert.equal(p.speed,0)
})
