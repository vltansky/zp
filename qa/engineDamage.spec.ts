import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Player} from '../src/motion.ts'
import type {World} from '../src/geography.ts'

const flat={crossingAt:()=>undefined,street:()=>({edge:{r:{w:12}},d:0}),
  ground:()=>0,wall:()=>false,wet:()=>false} as unknown as World
function driver(model=2){
  return Object.assign(new Player(flat),{drive:true,sport:true,model})
}
function strike(p:Player,speed=18,hz=60){
  // Move the same car back to the start of the test lane without a
  // teleport, which would repair the engine between hits.
  p.x=p.z=p.yaw=p.steer=p.side=0
  p.speed=speed
  p.obstacle=(_,z,r)=>Math.abs(z+2.22*Math.sign(speed))<r
  const previous=p.impact
  for(let i=0;i<hz/4&&previous===p.impact;i++)p.tick(1/hz,0,0,false,false,false)
  assert.notEqual(p.impact,previous)
  p.obstacle=()=>false
  p.speed=p.side=0
  for(let i=0;i<Math.ceil(.3*hz);i++)p.tick(1/hz,0,0,false,false,false)
}
function launch(p:Player,hz=60){
  p.speed=p.side=p.x=p.z=p.yaw=0
  for(let i=0;i<4*hz;i++)p.tick(1/hz,1,0,false,false,false)
  assert.equal(p.x,0)
  assert.equal(p.yaw,0)
  return p.speed
}

test('front hits reduce power progressively without disabling any garage car',()=>{
  for(let model=0;model<6;model++)for(const hz of [30,60,120]){
    const run=(hits:number,speed=18)=>{
      const p=driver(model)
      for(let i=0;i<hits;i++)strike(p,speed,hz)
      return launch(p,hz)
    }
    const clean=run(0),one=run(1),two=run(2),full=run(4)
    assert.equal(run(5,6),clean)
    assert.equal(run(1,-9),clean)
    assert.ok(clean>one&&one>two&&two>full&&full>=clean*.65)
    assert.equal(full,run(8))
  }
})

test('parking torque, braking, reverse and steering remain available',()=>{
  function manoeuvre(damaged:boolean){
    const p=driver()
    if(damaged)strike(p,34)
    p.z=0
    for(let i=0;i<12;i++)p.tick(1/60,1,0,false,false,false)
    const start=p.speed
    p.speed=20
    for(let i=0;i<180&&p.speed>0;i++)p.tick(1/60,-1,0,false,false,false)
    assert.equal(p.speed,0)
    const distance=-p.z
    for(let i=0;i<60;i++)p.tick(1/60,-1,1,false,false,false)
    return {start,distance,reverse:p.speed,steer:p.steer}
  }
  assert.deepEqual(manoeuvre(true),manoeuvre(false))
})

test('a hit is counted once, fades in driving time and clears on model change or teleport',()=>{
  const p=driver()
  strike(p)
  const loss=p.engineDamage.level
  assert.ok(Math.abs(loss-(p.impact!.strength-8)/24)<.001)
  for(let i=0;i<60;i++)p.tick(1/60,0,0,false,false,false)
  assert.equal(p.engineDamage.level,loss)
  for(let i=0;i<120;i++)p.tick(1/60,0,0,false,false,false)
  assert.ok(p.engineDamage.level>0&&p.engineDamage.level<loss)
  for(let i=0;i<600;i++)p.tick(1/60,0,0,false,false,false)
  assert.equal(p.engineDamage.level,0)
  strike(p)
  p.model=1
  assert.equal(launch(p),launch(driver(1)))
  strike(p)
  p.place({id:'',name:'',current:'',note:'',p:[0,0],target:[0,-1]})
  assert.equal(p.engineDamage.level,0)
})

test('scrapes, breakaway posts and pedestrian contact leave the engine intact',()=>{
  for(const kind of ['glance','prop','person']){
    const p=driver()
    p.speed=26
    if(kind==='glance'){
      p.yaw=.14
      p.obstacle=(x,z,r)=>x+r>1.22
    }else if(kind==='prop'){
      let standing=true
      p.obstacle=(_,z,r)=>standing&&z-r< -2.22
      p.vehicleTarget=()=>({mass:.15,strike:()=>{standing=false;return true}})
    }else p.pedestrianContact=(_,z,r)=>Math.abs(z+3)<r+.31
    for(let i=0;i<30;i++)p.tick(1/60,0,0,false,false,false)
    if(kind==='prop')assert.equal(p.impact?.kind,'prop')
    else assert.ok(p.contacts>0)
    assert.equal(p.engineDamage.level,0)
  }
})

test('a car hit uses exchanged momentum and the impact normal in world space',()=>{
  const p=driver(1)
  p.speed=30;p.yaw=Math.PI/2
  const hull={id:{},x:5,z:0,u:1,v:0,radius:.93,spin:0,inertia:1.7,discs:[0,1.17,-1.17]}
  let pushed=0
  p.obstacle=(x,_,r)=>!pushed&&x+r>hull.x-1.17-hull.radius
  p.vehicleTarget=()=>({mass:1,hull,push:ix=>{pushed=ix}})
  for(let i=0;i<10&&!pushed;i++)p.tick(1/60,0,0,false,false,false)
  assert.ok(pushed>8)
  assert.equal(p.impact!.kind,'car')
  assert.ok(Math.abs(p.engineDamage.level-(pushed-8)/24)<.001)
  p.board(1)
  assert.equal(p.engineDamage.level,0)
})
