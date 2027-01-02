import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {KeyboardDrive} from '../src/keyboardDrive.ts'
import {Player} from '../src/motion.ts'
import {tuneOf} from '../src/carTune.ts'
import type {World} from '../src/geography.ts'

const cars=[0,1,2,3,4,5,6],degrees=180/Math.PI
function rig(model:number,kmh:number,natural=true,wet=false,paved=true){
  const p=new Player({crossingAt:()=>undefined,street:()=>({edge:{r:{w:10}},d:paved?0:99}),
    ground:()=>0,wall:()=>false,wet:()=>false} as unknown as World)
  p.model=model;p.drive=p.sport=true;p.natural=natural;p.speed=kmh/3.6
  const input=new KeyboardDrive(),held=new Set<string>()
  let now=0
  const hold=(seconds:number,codes:string[],each?:(t:number)=>void)=>{
    for(let i=1;i<=Math.round(seconds*60);i++){
      for(const code of ['KeyW','KeyS','KeyD','KeyA','Space']){
        const down=codes.includes(code)
        if(down===held.has(code))continue
        input.change(held,{timeStamp:now,code},down)
        if(down)held.add(code)
        else held.delete(code)
      }
      now+=1000/60
      input.frame(p,held,now,1/60,(dt,f,s,fast,brake)=>{p.tick(dt,f,s,fast,brake,wet)})
      each?.(i/60)
    }
  }
  return {p,hold,slip:()=>Math.abs(Math.atan2(p.side,Math.abs(p.speed)))*degrees}
}
function launch(model:number){
  const {p,hold}=rig(model,0)
  let at=Infinity
  hold(25,['KeyW'],t=>{if(at===Infinity&&p.speed>=100/3.6)at=t})
  return at
}

test('each car has its own pull: the 965 is slowest, the Nexia quickest',()=>{
  const times=cars.map(launch)
  for(const t of times)assert.ok(t>4.4&&t<8,times.join(' '))
  assert.equal(times.indexOf(Math.max(...times)),5)
  assert.equal(times.indexOf(Math.min(...times)),3)
})

test('stopping from 100 km/h takes 33 to 46 metres',()=>{
  for(const model of cars){
    const {p,hold}=rig(model,100),z=p.z
    let stop=0
    hold(6,['KeyS'],()=>{stop=Math.max(stop,z-p.z)})
    assert.ok(stop>33&&stop<46,model+' '+stop)
  }
})

test('a full bend on full gas costs speed instead of gaining it',()=>{
  for(const model of cars){
    const {p,hold}=rig(model,90)
    hold(3,['KeyW','KeyD'])
    assert.ok(p.speed*3.6<92&&p.speed*3.6>70,model+' '+p.speed*3.6)
  }
})

test('on gas a rear-driven car swings its tail in a long bend, a front-driven one runs wide',()=>{
  for(const wet of [false,true])for(const speed of [70,90])for(const model of cars){
    const {p,hold,slip}=rig(model,speed,true,wet)
    let most=0
    hold(3,['KeyW','KeyD'],()=>{most=Math.max(most,slip())})
    if(tuneOf(model).drive==='rear')assert.ok(most>3&&most<9,model+' '+most)
    else{
      assert.ok(most<4,model+' '+most)
      const eased=rig(model,speed,true,wet)
      eased.hold(1,['KeyD'])
      const pushed=rig(model,speed,true,wet)
      pushed.hold(1,['KeyW','KeyD'])
      assert.ok(pushed.p.yaw<eased.p.yaw*.8,'lifting tightens the line')
    }
    hold(1,['KeyW'])
    assert.ok(slip()<1,'straightens by itself on release: '+slip())
    assert.ok(p.speed>10)
  }
})

test('an ordinary street corner leaves no marks in any car',()=>{
  for(const wet of [false,true])for(const model of cars){
    const {p,hold,slip}=rig(model,40,true,wet)
    hold(1.4,['KeyW','KeyD'],()=>assert.ok(slip()<4&&p.skid<.1,model+' '+slip()))
    assert.ok(p.yaw>1,'and the car still makes the corner')
  }
})

test('a handbrake slide still holds on gas and ends on release',()=>{
  for(const speed of [60,70,90])for(const model of cars){
    const {hold,slip}=rig(model,speed)
    hold(.45,['KeyD','Space'])
    hold(2,['KeyW','KeyD'])
    assert.ok(slip()>10&&slip()<35,model+' '+slip())
    hold(1,['KeyW'])
    assert.ok(slip()<1)
  }
})

test('tasks keep the tune their goals were set with',()=>{
  const {p,hold}=rig(2,0,false)
  hold(4.5,['KeyW'])
  assert.ok(p.speed>100/3.6)
})

test('a right-angle turn on full gas never becomes a big slide or a line of marks',()=>{
  for(const wet of [false,true])for(const speed of [50,60,70,80])for(const model of cars){
    const {p,hold,slip}=rig(model,speed,true,wet)
    let most=0,marks=0,steps=0
    while(p.yaw<Math.PI/2&&steps<400)hold(1/60,['KeyW','KeyD'],()=>{steps++;most=Math.max(most,slip());if(p.skid>.05)marks++})
    assert.ok(most<9,`${model} ${speed} ${most}`)
    assert.ok(marks/steps<.05,`${model} ${speed} marks ${marks/steps}`)
  }
})

test('two quick taps move the car towards the first one, never away',()=>{
  for(const speed of [60,80,100])for(const model of cars){
    const {p,hold}=rig(model,speed)
    hold(.25,['KeyW','KeyD']);hold(.25,['KeyW','KeyA']);hold(1,['KeyW'])
    assert.ok(p.x>(speed===60?.6:.2),`${model} ${speed} ${p.x}`)
    assert.ok(Math.abs(p.yaw)*degrees<1.5,`${model} ${speed} ${p.yaw}`)
  }
})

test('grass never turns better than asphalt and never stops a car much sooner',()=>{
  for(const wet of [false,true])for(const model of cars){
    const stop=(paved:boolean)=>{const {p,hold}=rig(model,70,true,wet,paved);let far=0;hold(6,['KeyS'],()=>{far=Math.max(far,-p.z)});return far}
    assert.ok(stop(false)>stop(true)*.9,model+' '+stop(false)+' '+stop(true))
    const turn=(paved:boolean)=>{const {p,hold}=rig(model,50,true,wet,paved);hold(1,['KeyD']);return p.yaw}
    assert.ok(turn(false)<turn(true),String(model))
  }
})

test('the verge slows a car a little by little, with no step where asphalt ends',()=>{
  const rate=(firm?:number)=>{
    const {p}=rig(0,90),grip=firm===undefined?undefined:{firm,front:firm,rear:firm,split:0}
    const from=p.speed
    ;(p as unknown as {driveStep:(...a:unknown[])=>void}).driveStep(.01,0,0,false,false,true,0,false,grip)
    return (from-p.speed)*100
  }
  assert.ok(Math.abs(rate(1)-rate())<.01)
  assert.ok(rate(.75)>rate(1)&&rate(.5)>rate(.75)&&rate(0)>rate(.5))
  assert.ok(rate(0)<14,'a soft verge is no wall: '+rate(0))
})

test('nitro is strong but each car keeps its own weight and ceiling',()=>{
  const run=(model:number)=>{
    const {p}=rig(model,0)
    let top=0
    for(let i=0;i<1200;i++){p.tick(1/60,1,0,true,false,false);top=Math.max(top,p.speed)}
    return top*3.6
  }
  const reach=(model:number)=>{
    const {p}=rig(model,0)
    let steps=0
    while(p.speed<100/3.6&&steps<1200){p.tick(1/60,1,0,true,false,false);steps++}
    return steps/60
  }
  for(const model of cars)assert.ok(reach(model)>2&&reach(model)<4.5,model+' '+reach(model))
  const light=run(5),quick=run(3)
  assert.ok(light<150&&quick>light+15,light+' '+quick)
})

test('nitro makes every car faster than it is without, the VIP cars too',()=>{
  for(const model of [...cars,14,15]){
    const settle=(boost:boolean)=>{
      const {p}=rig(model>6?0:model,0)
      if(model>6)p.borrowed={model} as typeof p.borrowed
      for(let i=0;i<2400;i++)p.tick(1/60,1,0,boost,false,false)
      return p
    }
    const plain=settle(false).speed,p=settle(true),fast=p.speed
    assert.ok(fast>plain*1.1,model+': '+plain*3.6+' plain, '+fast*3.6+' with nitro')
    p.tick(1/60,1,0,false,false,false)
    assert.ok(fast-p.speed<.2,model+' eases off when the burn ends: '+(fast-p.speed))
  }
})

test('a timed route keeps the car its record was set with',()=>{
  const {p,hold}=rig(2,0)
  p.timed=true
  hold(4.5,['KeyW'])
  assert.ok(p.speed>100/3.6)
})

test('the body leans with the load, a soft car more, and settles straight',()=>{
  const lean=(model:number)=>{
    const {p,hold}=rig(model,60)
    let most=0
    hold(1.5,['KeyW','KeyD'],()=>{most=Math.max(most,Math.abs(p.lean))})
    hold(1.5,['KeyW'])
    assert.ok(Math.abs(p.lean)<.004,'settles '+p.lean)
    return most
  }
  assert.ok(lean(0)>lean(1))
  assert.ok(lean(0)>.06&&lean(0)<.08)
})

test('every car still climbs a steep grass slope from rest',()=>{
  for(const wet of [false,true])for(const model of cars){
    const p=new Player({crossingAt:()=>undefined,street:()=>({edge:{r:{w:10}},d:99}),
      ground:(_x:number,z:number)=>-z*.3,wall:()=>false,wet:()=>false} as unknown as World)
    p.model=model;p.drive=p.sport=p.natural=true
    for(let i=0;i<360;i++)p.tick(1/60,1,0,false,false,wet)
    assert.ok(p.speed*3.6>8,model+' '+p.speed*3.6)
  }
})

// The saved records and the goals of tasks depend on these two lines.
test('timed routes and tasks switch the road tune off',()=>{
  const read=(file:string)=>readFileSync(new URL(`../src/${file}`,import.meta.url),'utf8')
  assert.match(read('control.ts'),/p\.timed=!!atlas\.timed\?\.drive/)
  assert.match(read('games/index.ts'),/player\.natural=false/)
})
