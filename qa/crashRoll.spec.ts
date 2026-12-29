import test from 'node:test'
import assert from 'node:assert/strict'
import {tip,settle,type CrashRoll} from '../src/crashRoll.ts'
import {Player} from '../src/motion.ts'
import {driveEffects} from '../src/driveEffects.ts'
import {tyreTracks} from '../src/tyreTracks.ts'
import {Traffic,hits,trafficHull,type Motorist} from '../src/traffic.ts'
import {launchHeight} from '../src/games/launch.ts'
import type {World} from '../src/geography.ts'

const world={signals:{lanes:[]},cells:new Map(),crossingAt:()=>undefined,street:()=>({edge:{r:{w:12}},d:0}),
  ground:()=>0,wall:()=>false,wet:()=>false} as unknown as World
const player=()=>Object.assign(new Player(world),{drive:true,model:2,side:7})

test('a lateral hit loads one side, an extreme hit rolls once then settles at any frame rate',()=>{
  for(const hz of [30,60,144])for(const kick of [1,-10,10,20,-20]){
    const body:{rollHit?:CrashRoll}={}
    tip(body,kick)
    let peak=0,air=0
    for(let i=0;i<hz*3&&body.rollHit;i++){
      settle(body,1/hz)
      const r=body.rollHit
      if(!r)break
      if(i===0)assert.equal(Math.sign(r.angle),Math.sign(kick))
      assert.ok(Number.isFinite(r.lift)&&r.lift>=0)
      if(r.air)air++
      peak=Math.max(peak,Math.abs(r.angle))
    }
    if(Math.abs(kick)<2)assert.equal(peak,0)
    else if(Math.abs(kick)<19)assert.ok(peak>.1&&peak<.4&&!air)
    else assert.ok(peak>6&&peak<=2*Math.PI&&air/hz>.95&&air/hz<1.1)
    assert.equal(body.rollHit,undefined)
  }
})

test('only a lateral shove can roll traffic, buses stay grounded',()=>{
  const t=new Traffic(world)
  function shove(x:number,z:number,bus=false){
    const c={x:0,z:0,u:0,v:-1,speed:0,seed:1,service:bus?{}:undefined} as Motorist
    t.shove(c,x,z,0,0)
    return c.knock?.rollHit
  }
  assert.equal(shove(0,35),undefined)
  assert.equal(shove(22,0,true),undefined)
  assert.equal(shove(8,0)?.duration,0)
  assert.ok(shove(21,0)?.duration)
})

test('airborne player cannot steer or accelerate and reset cancels the roll',()=>{
  const p=player()
  p.speed=10;tip(p,21)
  p.tick(.05,1,1,true,false,false)
  assert.ok(p.rollHit?.air)
  assert.equal(p.yaw,0);assert.ok(p.speed<10&&p.speed>9)
  assert.ok(p.z<0)
  p.place({id:'',name:'',current:'',note:'',p:[0,0],target:[0,-1]})
  assert.equal(p.rollHit,undefined)
})

test('sideways skid draws four full-width tracks with no bridge across air or teleport',()=>{
  const p=player(),t=tyreTracks(()=>0),g=t.mesh.geometry
  p.impactDelay=.2
  t.update(p,.04)
  p.x+=.4;t.update(p,.04)
  assert.equal(g.drawRange.count,24)
  const pos=g.attributes.position
  for(let i=0;i<16;i+=4){
    assert.ok(Math.abs(pos.getZ(i)-pos.getZ(i+1))>.2)
    assert.ok(Math.abs(pos.getX(i+2)-pos.getX(i))>.39)
  }
  launchHeight.set(p,.6);p.x+=.4;t.update(p,.04)
  launchHeight.delete(p);p.x+=.4;t.update(p,.04)
  p.poseVersion++;p.x+=.4;t.update(p,.04)
  assert.equal(g.drawRange.count,24)
  tip(p,15);settle(p,.1)
  p.x+=.4;t.update(p,.04)
  for(const i of [4,12])assert.equal(pos.getX(i+16),pos.getX(i+18))
})

test('nearby traffic shares a bounded mesh and pool, wet tyres throw water instead of smoke',()=>{
  for(const wet of [false,true]){
    const fx=driveEffects(),t=tyreTracks(()=>0,fx.spray),p=player()
    const cars=Array.from({length:12},()=>({}))
    const g=t.mesh.geometry,pos=g.attributes.position
    for(let i=0;i<120;i++){
      t.update(p,.04,wet)
      for(const c of cars)t.trace(c,i*.3,0,0,0,-1,2,9,0,0)
      fx.update(p,.04,true,wet)
      if(i===1)assert.equal(g.drawRange.count,5*24)
    }
    assert.equal(pos,g.attributes.position)
    assert.equal(g.drawRange.count,g.index!.count)
    const sparks=fx.mesh.geometry
    assert.ok(fx.mesh.visible&&sparks.drawRange.count<=48)
    for(let i=0;i<sparks.drawRange.count;i++){
      const tint=sparks.attributes.style.getY(i)
      assert.ok(wet?tint===-3:tint>0)
    }
    fx.update(p,.01,false,wet)
    assert.ok(!fx.mesh.visible)
  }
})

test('a fast sideways kerb crossing trips a car only on the paved side',()=>{
  const run=(sidewalk:string)=>{
    const edge={a:[0,20],b:[0,-20],len:40,r:{w:12,sidewalk}}
    const street=()=>({edge,d:5.2,cell:{edges:[edge]}})
    const p=Object.assign(new Player({...world,street} as unknown as World),{drive:true,model:2,x:5.2,speed:28,side:18})
    p.tick(1/120,0,0,false,false,false)
    return p
  }
  assert.ok(run('right').rollHit?.air)
  assert.equal(run('left').rollHit,undefined)
})

test('a bus side impact rolls a compact, suppresses airborne tracks and leaves a landing skid',()=>{
  const p=player(),t=tyreTracks(()=>0)
  p.side=2.5;p.speed=10;p.x=-1
  const traffic=new Traffic(world)
  const bus={x:2.97,z:-.4,u:-1,v:0,speed:22,seed:1,service:{}} as Motorist
  p.obstacle=(x,z,r)=>!bus.knock&&hits(bus,x,z,r)
  p.vehicleTarget=(x,z,r)=>hits(bus,x,z,r)?{mass:3,vx:-22,hull:trafficHull(bus),push:(...args)=>traffic.shove(bus,...args)}:undefined
  for(let i=0;i<8&&!p.rollHit;i++)p.tick(.01,0,0,false,false,false)
  assert.ok(p.rollHit?.air)
  for(let i=0;i<120;i++){
    p.tick(1/60,0,0,false,false,false)
    t.update(p,1/60)
    if(p.rollHit?.air)assert.equal(t.mesh.geometry.drawRange.count,0)
  }
  assert.ok(t.mesh.geometry.drawRange.count>0)
  assert.ok(!p.rollHit)
})

test('only a heavy vehicle hit sheds fragments and all effects share the spark cap',()=>{
  const p=player(),fx=driveEffects()
  fx.update(p,.01,true,false)
  function fragments(strength:number){
    p.impact={kind:'car',x:1,z:0,strength}
    fx.update(p,.01,true,false)
    const g=fx.mesh.geometry
    assert.ok(g.drawRange.count<=48)
    for(let i=0;i<g.drawRange.count;i++)if(g.attributes.style.getY(i)<-1.5)return true
    return false
  }
  assert.ok(!fragments(6))
  assert.ok(fragments(20))
  fx.update(p,.01,false,false)
  assert.equal(fx.mesh.visible,false)
})

test('traffic skids cap road samples and dirty bytes even when the tyre ring wraps',()=>{
  let samples=0
  const t=tyreTracks(()=>{samples++;return 0}),p=player()
  const cars=Array.from({length:16},()=>({}))
  const g=t.mesh.geometry
  const attributes=Object.values(g.attributes)
  p.side=0
  const versions=()=>attributes.map(a=>'version' in a?a.version:0)
  const clean=versions()
  for(let i=0;i<60;i++)t.update(p,1/60)
  assert.deepEqual(versions(),clean)
  assert.equal(samples,0)
  for(let i=0;i<=26;i++){
    samples=0
    t.update(p,1/60)
    for(const car of cars)t.trace(car,i*.4,0,0,0,-1,2,7,0,0)
    assert.equal(samples,20)
    if(!i)continue
    let bytes=0
    for(const a of attributes){
      assert.ok('updateRanges' in a)
      assert.equal(a.updateRanges.length,i===26?2:1)
      for(const range of a.updateRanges)bytes+=range.count*a.array.BYTES_PER_ELEMENT
    }
    assert.equal(bytes,2240)
  }
  const end=versions()
  t.update(p,18)
  assert.equal(t.mesh.visible,false)
  assert.deepEqual(versions(),end)
})
