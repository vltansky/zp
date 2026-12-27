import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera} from 'three'
import {crashTrauma,followCamera} from '../src/followCamera.ts'
import {impacts,type Impact} from '../src/impact.ts'
import {crashMix} from '../src/crashSound.ts'
import {crashHaptics,crashPulse} from '../src/haptics.ts'
import {Player} from '../src/motion.ts'
import type {World} from '../src/geography.ts'

const flat={crossingAt:()=>undefined,street:()=>({edge:{r:{w:12}},d:0}),ground:()=>0,wall:()=>false,wet:()=>false} as unknown as World
const car=(speed:number)=>Object.assign(new Player(flat),{drive:true,speed})
const hit=(strength:number,kind:Impact['kind']='wall'):Impact=>({strength,x:0,z:-1,kind})

test('a head-on hit publishes its strength, direction and what was struck',()=>{
  const crash=(speed:number,target?:Parameters<typeof Object.assign>[0])=>{
    const p=car(speed)
    p.obstacle=(_,z,r)=>z-r< -2.2
    if(target)p.vehicleTarget=()=>target as never
    for(let i=0;i<20&&!p.impact;i++)p.tick(.01,0,0,false,false,false)
    return p.impact
  }
  const wall=crash(15)!
  assert.equal(wall.kind,'wall')
  assert.ok(wall.strength>13&&wall.strength<=15&&wall.z<-.99&&Math.abs(wall.x)<.05,JSON.stringify(wall))
  assert.ok(crash(25)!.strength>wall.strength)
  assert.ok(crash(15,{mass:1})!.strength<wall.strength,'a car that gives way hits softer')
  assert.deepEqual([{mass:1},{mass:.08},{mass:9},{mass:12,axis:[0,1]}].map(t=>crash(60,t)?.kind),['car','prop','bus','tram'])
  assert.equal(crash(2),undefined,'a parking nudge is no crash')
})

test('each reader sees a hit once, never one from before it looked, and a jump clears it',()=>{
  const p=car(0),early=impacts(),late=impacts()
  assert.equal(early(p.impact),undefined)
  p.impact=hit(8)
  assert.equal(early(p.impact)?.strength,8)
  assert.equal(early(p.impact),undefined)
  assert.equal(late(p.impact),undefined,'loaded after the crash')
  p.place({id:'x',name:'',current:'',note:'',p:[0,0],target:[0,-1]})
  assert.equal(p.impact,undefined)
  assert.equal(early(p.impact),undefined)
})

test('trauma adds up to one, shakes by its square and drains at any frame rate',()=>{
  for(const hz of [30,60,144]){
    const trauma=crashTrauma()
    const first=trauma(6,1/hz)
    assert.ok(first>.1&&first<.3)
    for(let i=0;i<50;i++)assert.ok(trauma(40,1/hz)<=1)
    assert.equal(trauma(40,1/hz),1)
    let last=1,t=0
    while(last&&t<2){
      const next=trauma(0,1/hz)
      assert.ok(next<last)
      last=next;t+=1/hz
    }
    assert.ok(Math.abs(t-1/1.7)<.05,`${hz} Hz: ${t} s`)
  }
  const half=crashTrauma()
  half(100,0)
  assert.ok(Math.abs(half(0,.5/1.7)-.25)<1e-9,'half the trauma is a quarter of the shake')
  assert.equal(half(0,0),half(0,0),'a pause holds it')
  assert.equal(half(20,.01,true),0)
})

test('the chase camera shakes within its cap, settles, and stays still under reduced motion',()=>{
  const run=(strength:number,still=false)=>{
    const cam=new PerspectiveCamera(),follow=followCamera(cam,still)
    const p=car(0)
    follow(p,false)
    const rest=cam.position.clone(),turn=cam.quaternion.clone()
    let peak=0,tilt=0
    p.impact=hit(strength)
    for(let i=0;i<60;i++){
      follow(p,false,1/60)
      peak=Math.max(peak,cam.position.distanceTo(rest))
      // angleTo can round above zero even for identical quaternions.
      if(still)assert.ok(cam.quaternion.equals(turn),'reduced motion must preserve the exact rotation')
      else tilt=Math.max(tilt,cam.quaternion.angleTo(turn))
    }
    assert.ok(cam.position.distanceTo(rest)<1e-9,'settled')
    return {peak,tilt}
  }
  const light=run(4),hard=run(18),absurd=run(1e6)
  assert.ok(light.peak>.002&&hard.peak>light.peak*2,JSON.stringify([light,hard]))
  assert.ok(absurd.peak<.16&&absurd.tilt<.03,JSON.stringify(absurd))
  assert.equal(run(30,true).peak,0)
})

test('the thud grows with the hit, stays below clipping and differs by target',()=>{
  const at=(strength:number,kind:Impact['kind']='wall')=>crashMix({strength,kind},()=>.5)
  assert.ok(at(4).thud<at(12).thud&&at(12).thud<at(20).thud)
  assert.deepEqual(at(20),at(500))
  assert.ok(at(500).thud+at(500).crunch+at(500).panel<.8)
  assert.ok(at(10,'bus').hz<at(10).hz&&at(10,'prop').panelHz>at(10,'car').panelHz)
  const {rattles}=at(15,'car')
  assert.ok(rattles.every((r,i)=>!i||r.after>rattles[i-1].after&&r.level<rattles[i-1].level))
})

test('haptics drive the pad and the phone, and do nothing where there is neither',()=>{
  const effects:unknown[]=[],buzz:number[]=[]
  const pad={axes:[],buttons:[],mapping:'standard',connected:true,
    vibrationActuator:{playEffect:async(type:string,effect:unknown)=>{effects.push([type,effect])}}}
  const phone={vibrate:(ms:number)=>{buzz.push(ms);return true}}
  crashHaptics(5,pad,phone);crashHaptics(20,pad,phone)
  assert.equal(effects.length,2)
  assert.equal((effects[0] as string[])[0],'dual-rumble')
  assert.ok(buzz[1]>buzz[0]&&buzz[1]<200)
  const full=crashPulse(1000)
  assert.ok(full.strong<=1&&full.weak<=1)
  crashHaptics(9,undefined,undefined);crashHaptics(9,{...pad,vibrationActuator:null},{})
  crashHaptics(9,{...pad,vibrationActuator:{playEffect:()=>{throw Error('unsupported')}}},{vibrate:()=>{throw Error('blocked')}})
  crashHaptics(9,undefined,{...phone,userActivation:{hasBeenActive:false}})
  assert.equal(buzz.length,2)
})
