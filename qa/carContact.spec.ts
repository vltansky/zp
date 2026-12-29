import {test} from 'node:test'
import assert from 'node:assert/strict'
import {carImpulse,carInertia,contactPatch,rotationGain} from '../src/carContact.ts'
import {Player} from '../src/motion.ts'
import {advance} from '../src/impact.ts'
import {driveEffects} from '../src/driveEffects.ts'
import {Traffic,hits,trafficHull,type Motorist} from '../src/traffic.ts'
import {targetAt} from '../src/contactTargets.ts'
import type {World} from '../src/geography.ts'

const world={signals:{lanes:[]},cells:new Map(),near:()=>({parked:[]}),crossingAt:()=>undefined,
  street:()=>({edge:{r:{w:12}},d:0}),ground:()=>0,wall:()=>false,wet:()=>false} as unknown as World
const car=(x:number,z:number)=>({x,z,u:0,v:-1,speed:0,seed:1,metres:0,lane:{road:{bridge:true},a:[0,0],u:0,v:-1}} as Motorist)
const district={pages:new Map()} as never
function connect(p:Player,t:Traffic,o:Motorist){
  const movers={shove:t.shove,loose:{at:()=>undefined}} as never
  p.vehicleTarget=(x,z,r)=>targetAt(world,district,[o],x,z,r,movers)
}
function strike(offset:number,speed=30,hz=60){
  const t=new Traffic(world),other=car(offset,-6)
  const p=Object.assign(new Player(world),{drive:true,model:1,speed})
  p.obstacle=(x,z,r)=>!other.knock&&hits(other,x,z,r)
  connect(p,t,other)
  for(let i=0;i<hz&&!other.knock;i++)advance(p,1/hz)
  assert.ok(other.knock)
  return {p,k:other.knock,other}
}

test('a centered bumper hit stays straight and high-speed offsets retain distinct turning rates',()=>{
  for(const hz of [30,60,144]){
    const straight=strike(0,30,hz)
    assert.equal(straight.p.collisionSpin,0)
    assert.equal(straight.k.spin,0)
    const a=strike(1,30,hz),b=strike(1.25,30,hz),mirror=strike(-1,30,hz)
    assert.ok(a.p.collisionSpin<0&&b.p.collisionSpin<a.p.collisionSpin-.05)
    assert.ok(Math.abs(a.p.collisionSpin+mirror.p.collisionSpin)<1e-6)
    assert.ok(Math.abs(a.k.spin+mirror.k.spin)<1e-6)
    assert.equal(a.p.lastVehicle,a.other)
    assert.ok(Math.abs(a.p.side+a.k.vx)<1e-6&&Math.abs(a.p.speed-a.k.vz-30)<1e-6)
  }
})

test('wet roads prolong the same spin, countersteering catches it and a teleport clears it',()=>{
  const run=(wet:boolean,steer:number)=>{
    const {p}=strike(1)
    for(let i=0;i<18;i++)advance(p,1/60,wet?.78:1,steer)
    return p
  }
  const dry=run(false,0),wet=run(true,0),caught=run(false,1)
  assert.ok(Math.abs(wet.yaw)>Math.abs(dry.yaw)&&Math.abs(dry.yaw)>Math.abs(caught.yaw))
  assert.ok(wet.collisionSpin&&wet.impactDelay===0)
  wet.place({id:'',name:'',current:'',note:'',p:[0,0],target:[0,-1]})
  assert.equal(wet.collisionSpin,0)
  assert.equal(wet.scrape,undefined)
})

test('hitting opposite quarters turns the victim in opposite directions, a flat side stays neutral',()=>{
  const victim=car(0,0),h=trafficHull(victim)
  const side=(z:number)=>{
    const point=contactPatch(-3.07,z,1,0,[-1.17,0,1.17],.93,h)!
    const j=carImpulse(point,-3.07,z,11,0,0,1,carInertia,h,0,0,1)
    return point.x*j.iz-point.z*j.ix
  }
  assert.ok(side(1.24)<0&&side(-1.24)>0)
  assert.ok(side(0)===0)
  const flat=contactPatch(-1.9,0,0,-1,[-1.24,0,1.24],.93,h)!
  assert.equal(flat.z,0)
  assert.equal(flat.nx,1)
})

test('secondary impacts in a queue turn the lead car symmetrically at different update rates',()=>{
  const run=(offset:number,hz:number)=>{
    const t=new Traffic(world),a=car(0,0),b=car(offset,-4.6)
    t.cars=[a,b]
    t['index']()
    t.shove(a,0,-15,0,0)
    for(let i=0;i<hz&&!b.knock;i++)t['slide'](a,0,1/hz,{x:100,z:100} as never,false)
    assert.ok(b.knock)
    return b.knock.spin
  }
  for(const hz of [30,60,144]){
    assert.ok(Math.abs(run(0,hz))<1e-8)
    const left=run(1,hz),right=run(-1,hz)
    assert.ok(left< -1&&Math.abs(left+right)<1e-8)
  }
})

test('friction removes slip without adding kinetic energy, separating cars receive no impulse',()=>{
  const h=trafficHull(car(0,0))
  for(const spin of [-2,0,2])for(const slip of [-18,0,18])for(const offset of [-1,0,1]){
    const pt={x:-.95,z:offset,nx:1,nz:0}
    h.spin=-spin
    const j=carImpulse(pt,-1.9,0,8,slip,spin,1,carInertia,h,0,0,1)
    const i=carInertia/rotationGain
    const turn=-spin+(pt.x*j.iz-pt.z*j.ix)/i
    const before=64+slip**2+2*i*spin**2
    const after=(8-j.ix)**2+(slip-j.iz)**2+j.ix**2+j.iz**2+i*((spin+j.turn)**2+turn**2)
    assert.ok(after<=before+1e-6)
    if(slip)assert.ok(j.iz*slip>0&&Math.abs(j.iz)<=.19*j.ix)
  }
  h.spin=0
  const j=carImpulse({x:-.95,z:0,nx:1,nz:0},-1.9,0,-1,5,0,1,carInertia,h,0,0,1)
  assert.equal(Math.hypot(j.ix,j.iz),0)
})

test('lateral rubbing emits directional sparks without a crash, then expires within the fixed pool',()=>{
  const p=Object.assign(new Player(world),{drive:true,model:1,speed:14,side:1,x:-1.91,z:.14})
  const t=new Traffic(world),o=car(0,0)
  p.obstacle=(x,z,r)=>!o.knock&&hits(o,x,z,r)
  connect(p,t,o)
  const fx=driveEffects()
  fx.update(p,.01,true,false)
  advance(p,.02)
  assert.ok(p.scrape&&p.scrape.pan>.95&&p.scrape.vz>0)
  assert.equal(p.impact,undefined)
  assert.ok(p.speed<14&&p.speed>13)
  for(let i=0;i<100;i++)fx.update(p,.05,true,false)
  assert.ok(fx.mesh.visible&&fx.mesh.geometry.drawRange.count<=48)
  advance(p,.1)
  assert.equal(p.scrape,undefined)
  for(let i=0;i<10;i++)fx.update(p,.05,true,false)
  assert.equal(fx.mesh.visible,false)
})

test('an oncoming corner hit lets both cars rotate and separate after contact',()=>{
  const t=new Traffic(world),o=car(-.53,-5.4)
  o.v=1;o.speed=15
  t.cars=[o];t['index']()
  const p=Object.assign(new Player(world),{drive:true,model:1,speed:15,x:.53,z:5.4})
  p.obstacle=(x,z,r)=>hits(o,x,z,r)
  connect(p,t,o)
  for(let i=0;i<86;i++){
    p.tick(1/144,0,0,false,false,false)
    if(o.knock)t['slide'](o,0,1/144,p,false)
    else if(t['clear']({...o,z:o.z+o.speed/144},p))o.z+=o.speed/144
  }
  assert.ok(p.yaw>.05&&o.u<-.1)
  assert.ok(o.x< -1&&p.x>1)
})

test('a second vehicle can trigger feedback during the first impact cooldown',()=>{
  const {p,other}=strike(0)
  const initial=p.impact
  assert.ok(initial&&p.impactDelay>0)
  const t=new Traffic(world)
  function again(o:Motorist){
    o.knock=undefined
    p.z=0;p.speed=30
    p.obstacle=(x,z,r)=>!o.knock&&hits(o,x,z,r)
    connect(p,t,o)
    advance(p,.08)
    assert.ok(o.knock)
  }
  again(other)
  assert.equal(p.impact,initial)
  again(car(1,-6))
  assert.notEqual(p.impact,initial)
  assert.ok(p.collisionSpin<0)
})
