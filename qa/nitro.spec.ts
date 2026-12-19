import test from 'node:test'
import assert from 'node:assert/strict'
import {NitroTank,gauge,nitro,speedCap,thrust} from '../src/nitro.ts'
import {defaultModel} from '../src/handling.ts'
import {Player} from '../src/motion.ts'
import {GamepadInput,type PadState} from '../src/gamepad.ts'
import {keyDrive} from '../src/joystick.ts'
import {nitroCamera} from '../src/followCamera.ts'
import {nitroMix} from '../src/nitroSound.ts'
import {tailpipes} from '../src/nitroFlame.ts'
import {bindings} from '../src/pauseMenu.ts'
import type {World} from '../src/geography.ts'

const dt=.01
const run=(t:NitroTank,seconds:number,want:boolean,canBurn=true)=>{for(let i=0;i<Math.round(seconds/dt);i++)t.step(dt,want,canBurn)}
function track(wall:(x:number,z:number,r:number)=>boolean=()=>false){
  const p=new Player({crossingAt:()=>undefined,street:()=>({edge:{r:{w:10}},d:0}),ground:()=>0,wall,wet:()=>false} as unknown as World)
  p.drive=true
  return p
}
const drive=(p:Player,seconds:number,f:number,boost:boolean,brake=false)=>{
  for(let i=0;i<Math.round(seconds/dt);i++)p.tick(dt,f,0,boost,brake,false)
}

test('a full tank burns for about three seconds and stops when empty',()=>{
  const t=new NitroTank()
  assert.equal(t.level,1)
  run(t,1,true)
  assert.ok(t.active&&Math.abs(t.level-(1-nitro.drain))<1e-6,'drains at the nominal rate')
  run(t,2.4,true)
  assert.equal(t.level,0)
  assert.equal(t.active,false,'an empty tank cannot burn')
  assert.ok(t.dry)
})
test('the tank waits for the cooldown, then recharges smoothly to full',()=>{
  const t=new NitroTank()
  run(t,1.5,true)
  const spent=t.level
  run(t,nitro.cooldown*.9,false)
  assert.equal(t.level,spent,'no recharge during the cooldown')
  run(t,nitro.cooldown*.1+.05,false)
  const first=t.level-spent
  assert.ok(first>0&&first<.002,'the refill eases in instead of jumping')
  let prior=t.level,rising=true
  for(let i=0;i<300;i++){t.step(dt,false,true);if(t.level<prior)rising=false;prior=t.level}
  assert.ok(rising,'the level never drops while resting')
  run(t,10,false)
  assert.equal(t.level,1,'refills completely and stops at full')
})
test('an empty tank needs a release before the next burn',()=>{
  const t=new NitroTank()
  run(t,4,true)
  run(t,4,true)
  assert.ok(t.level>.3,'the tank refills while the button stays held')
  assert.equal(t.active,false,'but it does not stutter back on')
  run(t,.05,false)
  t.step(dt,true,true)
  assert.equal(t.active,true)
})
test('a burn is refused when the car cannot use it and resets keep the fuel',()=>{
  const t=new NitroTank()
  run(t,1,true,false)
  assert.equal(t.level,1)
  assert.equal(t.active,false)
  run(t,.5,true)
  assert.ok(t.boost>.9,'the smoothed intensity follows the burn')
  const level=t.level
  t.reset()
  assert.equal(t.level,level)
  assert.equal(t.boost,0);assert.equal(t.active,false)
})
test('the speed cap rises only during a burn and bleeds back to cruise',()=>{
  assert.equal(speedCap(true,20,dt),nitro.top)
  assert.equal(speedCap(false,20,dt),nitro.cruise)
  assert.ok(Math.abs(speedCap(false,45,.1)-(45-nitro.bleed*.1))<1e-9)
  assert.equal(speedCap(false,60,dt),nitro.top,'never above the nitro top')
  assert.equal(thrust(false,10,1),0)
  assert.equal(thrust(true,10,1),nitro.thrust)
  assert.equal(thrust(true,nitro.top,1),0,'no push at the top speed')
  assert.ok(thrust(true,10,.73)<nitro.thrust,'loose ground takes part of the push')
})
test('nitro gives the default Таврія a clear surge and a higher top speed',()=>{
  assert.equal(defaultModel,2)
  const plain=track(),boosted=track()
  assert.equal(boosted.model,2)
  plain.speed=boosted.speed=15
  drive(plain,1,1,false);drive(boosted,1,1,true)
  assert.ok(boosted.speed-plain.speed>7,'about 25 km/h more after one second: '+plain.speed+' vs '+boosted.speed)
  assert.ok(boosted.tank.level<.75)
  const top=track(),fast=track()
  top.speed=fast.speed=34
  drive(top,4,1,false)
  for(let i=0;i<400;i++){fast.tick(dt,1,0,true,false,false);assert.ok(fast.speed<=nitro.top+1e-9)}
  assert.ok(top.speed<=nitro.cruise,'without nitro the old limit holds')
  assert.ok(fast.speed>42,'the burn passes 150 km/h: '+fast.speed)
  drive(fast,6,1,false)
  assert.ok(fast.speed<=nitro.cruise+1e-9,'the extra speed bleeds off after the burn')
})
test('nitro never burns on the brake, the handbrake or in reverse',()=>{
  const p=track()
  p.speed=20
  drive(p,.5,-1,true)
  assert.equal(p.tank.level,1,'brake pedal')
  p.speed=20
  drive(p,.5,1,true,true)
  assert.equal(p.tank.level,1,'handbrake')
  p.speed=-5
  drive(p,.5,0,true)
  assert.equal(p.tank.level,1,'rolling backwards')
  p.speed=0
  drive(p,.2,0,true)
  assert.equal(p.tank.level,1,'standing still without throttle')
  drive(p,.2,1,true)
  assert.ok(p.tank.level<1&&p.speed>0,'a standing start with throttle burns')
})
test('on foot Shift still runs and leaves the tank alone',()=>{
  const p=track()
  p.drive=false
  for(let i=0;i<60;i++)p.tick(dt,1,0,true,false,false)
  assert.ok(Math.abs(p.speed-4.6)<.05,'sprint pace '+p.speed)
  assert.equal(p.tank.level,1)
  assert.equal(p.tank.boost,0)
  for(let i=0;i<60;i++)p.tick(dt,1,0,false,false,false)
  assert.ok(Math.abs(p.speed-1.86)<.05,'walk pace')
  assert.deepEqual(keyDrive(new Set(['KeyW','ShiftLeft'])),{f:1,s:0,fast:true})
  assert.deepEqual(keyDrive(new Set(['KeyW','ShiftRight'])),{f:1,s:0,fast:true})
})
test('getting out stops the burn and the plume input',()=>{
  const p=track()
  p.speed=20
  drive(p,.5,1,true)
  assert.ok(p.tank.active&&p.tank.boost>.5)
  p.speed=0
  p.toggle()
  assert.equal(p.drive,false)
  assert.equal(p.tank.active,false);assert.equal(p.tank.boost,0)
  assert.ok(p.tank.level<1,'the fuel is kept')
})
test('a car at nitro top speed cannot tunnel through a thin wall',()=>{
  // A 10 cm wall across the road, 40 m ahead of a car already at top speed.
  const p=track((_x,z,r)=>Math.abs(z+40)<.05+r)
  p.speed=nitro.top
  let passed=false
  for(let frame=0;frame<120;frame++){
    // The game splits each frame into 10 ms ticks.
    const n=Math.ceil(.1*100)
    for(let i=0;i<n;i++)p.tick(.1/n,1,0,true,false,false)
    if(p.z<-40)passed=true
  }
  assert.equal(passed,false)
  assert.ok(p.z>-40+.93,'stopped at the wall: '+p.z)
  assert.ok(p.damage>0,'the crash still counts')
})
test('pad A requests nitro in the car and still jumps on foot',()=>{
  const pad=(press:number[]):PadState=>({axes:[0,0,0,0],mapping:'standard',connected:true,
    buttons:Array.from({length:17},(_,i)=>({pressed:press.includes(i),value:press.includes(i)?1:0}))})
  const g=new GamepadInput()
  const car=g.poll(pad([0,7]),dt,'play',true)
  assert.equal(car.drive.fast,true)
  assert.equal(car.drive.f,1)
  assert.equal(car.brake,false,'A is not the handbrake')
  g.poll(pad([]),dt,'play',true)
  const foot=g.poll(pad([0]),dt,'play',false)
  assert.equal(foot.drive.fast,false)
  assert.equal(foot.brake,true,'A jumps on foot')
  g.poll(pad([]),dt,'play',true)
  g.poll(pad([0]),dt,'menu',true)
  assert.equal(g.poll(pad([0,7]),dt,'play',true).drive.fast,false,'A that confirmed a menu stays inert until released')
  assert.equal(g.poll(pad([]),dt,'play',true).drive.fast,false)
})
test('the HUD gauge follows the tank state',()=>{
  const t=new NitroTank()
  assert.deepEqual(gauge(t),{fill:1,on:false,low:false,charging:false})
  run(t,.5,true)
  const burning=gauge(t)
  assert.equal(burning.on,true)
  assert.ok(Math.abs(burning.fill-.85)<.011)
  run(t,3,true)
  assert.deepEqual(gauge(t),{fill:0,on:false,low:true,charging:false})
  run(t,nitro.cooldown+.5,false)
  const refill=gauge(t)
  assert.ok(refill.charging&&refill.fill>0&&refill.low)
  run(t,10,false)
  assert.deepEqual(gauge(t),{fill:1,on:false,low:false,charging:false})
})
test('the camera, sound and plume scale with the burn',()=>{
  assert.deepEqual(nitroCamera(0,1),{boost:0,shake:0})
  const full=nitroCamera(1,1)
  assert.ok(full.boost>5&&full.boost<=10,'a noticeable but gentle lens kick')
  assert.ok(full.shake>0&&full.shake<.05,'shake stays a few centimetres')
  assert.deepEqual(nitroCamera(3,9),nitroCamera(1,1.5),'inputs clamp')
  const quiet=nitroMix(1,false)
  assert.equal(quiet.hiss,0);assert.equal(quiet.rumble,0)
  const loud=nitroMix(1,true),soft=nitroMix(.3,true)
  assert.ok(loud.hiss>soft.hiss&&loud.band>soft.band&&loud.hiss<.1)
  assert.equal(tailpipes.length,5,'one pipe per playable model')
  for(const [x,y,z] of tailpipes)assert.ok(Math.abs(x)<.6&&y>.15&&y<.35&&z>1.8,'behind and below the bumper')
})
test('the controls reference lists nitro for keyboard and pad',()=>{
  const rows=Object.fromEntries(bindings.map(([name,list])=>[name,Object.fromEntries(list)]))
  assert.equal(rows['Транспорт']['Shift'],'Нітро в авто')
  assert.equal(rows['Рух']['Shift'],'Біг')
  assert.equal(rows['Геймпад']['A в авто'],'Нітро')
})
