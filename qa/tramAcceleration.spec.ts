import {test} from 'node:test'
import assert from 'node:assert/strict'
import {keyDrive,steer,stick} from '../src/joystick.ts'
import {Player} from '../src/motion.ts'
import {Trams} from '../src/trams.ts'
import {takeTram} from '../src/tramDrive.ts'
import {surveyWorld} from './surveyWorld.ts'

function start(){
  const {world}=surveyWorld,p=new Player(world),trams=new Trams(world)
  const track=trams.tracks.filter(t=>!t.exit).sort((a,b)=>b.len-a.len)[0]
  const t=trams['spawn'](track,20,1)!
  trams.trams=[t]
  t.speed=0
  takeTram(p,t)
  function drive(f:number,fast=false,brake=false,steps=1){
    for(let i=0;i<steps;i++){
      p.tick(.05,f,0,fast,brake,false)
      trams.frame(p,.05)
    }
    return t.speed
  }
  return {drive,t}
}

test('Shift and the outer edge of the stick give the driver a faster start only under power',()=>{
  const normal=start().drive(1,false,false,40)
  assert.ok(Math.abs(normal-2.5)<1e-6)
  for(const input of [keyDrive(new Set(['ShiftLeft','KeyW'])),keyDrive(new Set(['ShiftRight','ArrowUp'])),
    steer(keyDrive(new Set()),stick(0,-100,100))]){
    const {drive,t}=start()
    assert.equal(drive(0,input.fast),0)
    const quick=drive(input.f,input.fast,false,40)
    assert.ok(quick>normal*1.2)
    assert.ok(Math.abs(drive(1)-quick-.05*1.25)<1e-6)
    assert.ok(drive(-1,true)<quick)
    assert.equal(drive(1,true,true,40),0)
    t.driver!.open=true
    assert.equal(drive(1,true,false,40),0)
  }
})

test('extra power respects the speed ceiling and releasing Shift restores normal speed',()=>{
  const {drive,t}=start()
  const top=drive(1,true,false,220)
  assert.ok(top>16&&top<=60/3.6,String(top))
  const easing=drive(1)
  assert.ok(easing<top&&easing>top-.2)
  assert.equal(drive(1,false,false,30),15.3)
  assert.ok(t.metres>100)
})
