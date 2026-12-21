import test from 'node:test'
import assert from 'node:assert/strict'
import {Thumb,deadzone,knob,sprint,steer,stick,touchMode} from '../src/joystick.ts'
import {Player} from '../src/motion.ts'
import type {World} from '../src/geography.ts'

const near=(a:number,b:number)=>Math.abs(a-b)<1e-9
const still={f:0,s:0,fast:false}
test('the deadzone holds still and travel past it rescales from zero to one',()=>{
  assert.deepEqual(stick(0,0,60),{x:0,y:0,power:0})
  assert.equal(stick(0,-60*deadzone,60).power,0)
  const edge=stick(0,-60*deadzone-.6,60)
  assert.ok(edge.power>0&&edge.power<.02,'motion starts near zero, not at the deadzone value')
  const half=stick(30,0,60)
  assert.ok(near(half.power,(.5-deadzone)/(1-deadzone))&&near(half.x,half.power)&&half.y===0)
  assert.equal(stick(0,0,0).power,0,'a collapsed base never divides by zero')
})
test('screen up is forward, travel past the ring clamps to full power',()=>{
  const up=stick(0,-60,60)
  assert.ok(near(up.y,1)&&up.x===0&&up.power===1)
  const far=stick(300,-400,60)
  assert.ok(near(far.power,1)&&near(Math.hypot(far.x,far.y),1)&&near(far.x,.6)&&near(far.y,.8))
  assert.deepEqual(knob(300,-400,60),[36,-48])
  assert.deepEqual(knob(10,-20,60),[10,-20])
})
test('the outer ring runs on foot and keys still add up',()=>{
  assert.equal(steer(still,stick(0,-60*.9,60)).fast,false)
  const rim=steer(still,stick(0,-60,60))
  assert.ok(rim.fast&&near(rim.f,1)&&rim.s===0)
  assert.ok(stick(0,-60*(deadzone+sprint*(1-deadzone))-.01,60).power>=sprint)
  const both=steer({f:1,s:-1,fast:true},stick(60,-60,60))
  assert.ok(both.f===1&&both.s<0&&both.s>-1&&both.fast,'sums stay within the key range')
  assert.deepEqual(steer({f:-1,s:0,fast:false},stick(0,0,60)),{f:-1,s:0,fast:false})
})
test('one finger owns the stick, others are ignored, cancel and reset release it',()=>{
  const t=new Thumb()
  assert.ok(t.down(7,100,300))
  assert.equal(t.down(8,120,320),false,'a second finger does not steal the stick')
  assert.equal(t.move(8,500,0,60),false)
  assert.equal(t.value.power,0)
  assert.ok(t.move(7,100,240,60))
  assert.ok(near(t.value.y,1)&&t.value.x===0)
  assert.deepEqual(t.offset,[0,-60])
  assert.equal(t.up(8),false,'lifting the look finger leaves movement alone')
  assert.ok(near(t.value.y,1))
  assert.ok(t.up(7))
  assert.ok(t.id===undefined&&t.value.power===0&&t.offset[0]===0&&t.offset[1]===0)
  assert.ok(t.down(8,50,50),'the next finger takes over after release')
  t.move(8,50,0,60);t.reset()
  assert.ok(t.id===undefined&&t.value.power===0,'blur or a hidden tab stops the player')
  assert.equal(t.move(8,50,0,60),false,'moves after a cancel are ignored')
})
test('detection follows the device unless the query forces it',()=>{
  assert.equal(touchMode('',true,5,false),true)
  assert.equal(touchMode('',false,0,true),false)
  assert.equal(touchMode('',false,10,true),false,'a touch laptop with a mouse keeps the desktop layout')
  assert.equal(touchMode('',false,5,false),true)
  assert.equal(touchMode('?qa&touch=1',false,0,true),true)
  assert.equal(touchMode('?touch=0',true,5,false),false)
  assert.equal(touchMode('?touch=yes',false,0,true),false)
})
const flat={crossingAt:()=>undefined,street:()=>({edge:{r:{w:10}},d:0}),ground:()=>0,wall:()=>false,wet:()=>false,height:()=>0} as unknown as World
const walk=(v:ReturnType<typeof stick>)=>{
  const p=new Player(flat),{f,s,fast}=steer(still,v)
  for(let i=0;i<100;i++)p.tick(.01,f,s,fast,false,false)
  return {p,step:Math.hypot(p.x,p.z)}
}
test('stick output drives the walker with analog speed and runs at the rim',()=>{
  const slow=walk(stick(0,-30,60)).step,full=walk(stick(0,-54,60)).step,run=walk(stick(0,-60,60)).step
  assert.ok(slow>.2&&slow<full*.6,`half travel walks slower (${slow} vs ${full})`)
  assert.ok(run>full*2,'the outer ring switches to a run')
  const side=walk(stick(60,0,60)).p
  assert.ok(side.x>1&&Math.abs(side.z)<1e-6,'sideways travel strafes right')
})
test('in a car the same axes are throttle and wheel',()=>{
  const p=new Player(flat),{f,s}=steer(still,stick(45,-45,60))
  p.drive=true
  for(let i=0;i<100;i++)p.tick(.01,f,s,false,false,false)
  assert.ok(p.speed>1&&p.yaw>0,'forward-right accelerates and turns right')
  const {f:back}=steer(still,stick(0,60,60))
  for(let i=0;i<300;i++)p.tick(.01,back,0,false,false,false)
  assert.ok(p.speed<1,'pulling back brakes')
})

test('touch pedal holds full throttle at full lock and ignores vertical drift',()=>{
  for(const x of [-60,60]){
    const turn=stick(x,5,60)
    assert.equal(steer(still,turn,true).f,1)
    assert.equal(steer(still,turn,true).s,turn.x)
    assert.equal(steer(still,turn,false).f,turn.y)
  }
})

test('pedal steering ignores vertical thumb travel and small lateral drift',()=>{
  const t=new Thumb()
  t.down(1,100,200)
  for(const dy of [0,-80,120]){
    t.move(1,105,200+dy,60)
    assert.equal(t.drive(still,true).s,0)
    t.move(1,160,200+dy,60)
    assert.equal(t.drive(still,true).s,1)
  }
  assert.ok(t.drive(still,false).f<0)
  t.up(1)
  assert.equal(t.drive(still,true).s,0)
})

test('nitro accelerates from rest without a stick and release restores normal throttle',()=>{
  const p=new Player(flat),t=new Thumb()
  p.drive=true
  const {f,s}=t.drive(still,true)
  assert.equal(f,1)
  for(let i=0;i<40;i++)p.tick(.01,f,s,true,false,false)
  assert.ok(p.tank.active&&p.speed>0)
  const released=t.drive(still,false)
  assert.equal(released.f,0)
  p.tick(.01,released.f,released.s,false,false,false)
  assert.equal(p.tank.active,false)
})
