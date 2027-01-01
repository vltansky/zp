import {test} from 'node:test'
import assert from 'node:assert/strict'
import {KeyboardDrive} from '../src/keyboardDrive.ts'
import {Player} from '../src/motion.ts'
import {tuneOf} from '../src/carTune.ts'
import type {World} from '../src/geography.ts'

const cars=[0,1,2,3,4,5,6],degrees=180/Math.PI
function rig(model:number,kmh:number,natural=true,wet=false){
  const p=new Player({crossingAt:()=>undefined,street:()=>({edge:{r:{w:10}},d:0}),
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
  for(const t of times)assert.ok(t>6.5&&t<14,times.join(' '))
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
    assert.ok(p.speed*3.6<87&&p.speed*3.6>70,model+' '+p.speed*3.6)
  }
})

test('on gas a rear-driven car swings its tail in a long bend, a front-driven one runs wide',()=>{
  for(const wet of [false,true])for(const model of cars){
    const {p,hold,slip}=rig(model,60,true,wet)
    let most=0
    hold(3,['KeyW','KeyD'],()=>{most=Math.max(most,slip())})
    if(tuneOf(model).drive==='rear')assert.ok(most>8&&most<22,model+' '+most)
    else{
      assert.ok(most<4,model+' '+most)
      const eased=rig(model,60,true,wet)
      eased.hold(1,['KeyD'])
      const pushed=rig(model,60,true,wet)
      pushed.hold(1,['KeyW','KeyD'])
      assert.ok(eased.p.yaw>pushed.p.yaw,'lifting tightens the line')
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
  for(const model of cars){
    const {hold,slip}=rig(model,70)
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
