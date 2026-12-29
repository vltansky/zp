import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Player} from '../src/motion.ts'
import type {World} from '../src/geography.ts'

function drive(speed:number,yaw=0){
  const p=new Player({crossingAt:()=>undefined,street:()=>({edge:{r:{w:12}},d:0}),ground:()=>0,wall:()=>false,wet:()=>false} as unknown as World)
  return Object.assign(p,{drive:true,speed,yaw})
}
for(const hz of [30,60,120,144]){
  test('shallow scrape along an oblique wall at '+hz+' Hz',()=>{
    for(const a of [0,.73,2.6]){
      const p=drive(24,a+.15)
      const projection=(x:number,z:number)=>x*Math.cos(a)+z*Math.sin(a)
      p.obstacle=(x,z,r)=>projection(x,z)+r>1.2
      for(let i=0;i<hz*.4;i++){
        p.tick(1/hz,0,0,false,false,false)
        assert.ok(p.free(p.x,p.z))
      }
      assert.ok(p.speed>19,String(p.speed))
    }
  })
  test('front and rear impacts rebound once at '+hz+' Hz',()=>{
    for(const speed of [-8,8,18,36]){
      const p=drive(speed)
      p.obstacle=(x,z,r)=>Math.abs(z+2.3*Math.sign(speed))<r
      for(let i=0;i<hz*.15;i++)p.tick(1/hz,0,0,false,false,false)
      assert.ok(p.speed*speed<0&&Math.abs(p.speed)<Math.abs(speed)*.25)
      assert.ok(p.impactDelay>0)
      for(let i=0;i<hz;i++)p.tick(1/hz,Math.sign(speed),0,false,false,false)
      assert.ok(p.free(p.x,p.z))
    }
  })
}
test('a long step cannot skip a thin barrier or a strip of water',()=>{
  for(const wet of [false,true]){
    const p=drive(36)
    if(wet)p.world.wet=(_,z)=>Math.abs(z+3)<.25
    else p.obstacle=(_,z,r)=>Math.abs(z+3)<r
    p.tick(.2,0,0,false,false,false)
    assert.ok(p.z> -1.6&&p.free(p.x,p.z))
  }
})
test('closing speed, target weight and garage model change the rebound',()=>{
  function hit(mass:number,vz:number,model=1){
    const p=drive(12)
    p.model=model
    p.obstacle=(_,z,r)=>z-r< -2.2
    p.vehicleTarget=()=>({mass,vz})
    p.tick(.01,0,0,false,false,false)
    return -p.speed
  }
  assert.ok(hit(1,-12)<hit(1,0)&&hit(1,0)<hit(1,10))
  assert.ok(hit(.1,0)<hit(1,0)&&hit(1,0)<hit(9,0))
  assert.ok(hit(1,0,4)>hit(1,0,3))
})
test('pedestrian contact slows once without blocking driving or allowing occupied spawns',()=>{
  const p=drive(15)
  p.obstacle=(_,z,r,moving)=>!moving&&Math.abs(z+3)<r+.31
  p.pedestrianContact=(_,z,r)=>Math.abs(z+3)<r+.31
  assert.equal(p.free(0,-3),false)
  for(let i=0;i<30;i++)p.tick(.02,0,0,false,false,false)
  assert.ok(p.z< -6&&p.speed>12&&p.speed<14)
  assert.equal(p.free(0,-3,false),false)
})

test('bridge curbs and water remain solid and preserve tangential motion',()=>{
  for(const bridge of [false,true]){
    const p=drive(20,.2)
    if(bridge)p.world.crossingAt=()=>({blocked:(x:number,z:number,r:number)=>x+r>1.4,floor:()=>0}) as never
    else p.world.wet=x=>x>.47
    for(let i=0;i<60;i++){
      p.tick(.01,0,0,false,false,false)
      assert.ok(p.free(p.x,p.z))
    }
    assert.ok(p.z< -9&&p.speed>10,JSON.stringify([bridge,p.z,p.speed,p.side]))
  }
})

test('contact weights cover both parking sources, props at tile edges and moving buses',async()=>{
  const {targetAt}=await import('../src/contactTargets.ts')
  const {key}=await import('../src/geography.ts')
  const district={pages:new Map([[key(0,0),{blocks:[[127.9,0,.24,.08],[40,0,.92,1],[60,0,.18]]}]])}
  const world={near:()=>({parked:[{x:10,z:0,dx:1,dz:0}]})}
  const cars=[{x:80,z:0,u:0,v:-1,speed:8,service:{coach:true}}]
  const at=(x:number)=>targetAt(world as World,district as never,cars as never,x,0,.93)
  assert.equal(at(128.4)?.mass,.08)
  assert.equal(at(40)?.mass,1)
  assert.equal(at(10)?.mass,1)
  assert.equal(at(60),undefined)
  assert.deepEqual(at(80),{mass:9,vx:0,vz:-8})
  const shoved:unknown[]=[]
  const pushed=targetAt(world as World,district as never,cars as never,80,0,.93,{shove:(...a)=>shoved.push(a)} as never)
  pushed?.push?.(0,-2,80,1)
  assert.deepEqual(shoved,[[cars[0],0,-2,80,1]])
})
test('a movable car takes the impulse: a light one is pushed ahead, a bus throws the player back',()=>{
  function hit(mass:number,vz=0){
    const p=drive(12)
    const pushes:number[][]=[]
    p.obstacle=(_,z,r)=>z-r< -2.2
    p.vehicleTarget=(x,z)=>({mass,vz,push:(ix,iz,px,pz)=>{pushes.push([ix,iz,px,pz]);assert.ok(Math.hypot(px-x,pz-z)<1e-9)}})
    p.tick(.01,0,0,false,false,false)
    return {speed:p.speed,pushes}
  }
  const car=hit(1)
  assert.equal(car.pushes.length,1)
  // Forward is -z at yaw 0. The pushed car leaves faster than the player follows.
  const [ix,iz]=car.pushes[0]
  assert.ok(Math.abs(ix)<1e-9&&-iz>car.speed&&car.speed>1,JSON.stringify(car))
  const bus=hit(9)
  assert.ok(bus.speed<0&&-bus.pushes[0][1]<2,JSON.stringify(bus))
  // A car already pulling away faster than the player costs no speed.
  const away=hit(1,-15)
  assert.equal(away.pushes.length,0)
  assert.ok(away.speed>11.9,String(away.speed))
})

test('a racing scrape steers parallel to a wall without tunnelling or losing the run',()=>{
  const p=drive(24,.32)
  p.sport=true
  p.obstacle=(x,z,r)=>x+r>1.9
  for(let i=0;i<60;i++){
    p.tick(.01,0,0,false,false,false)
    assert.ok(p.free(p.x,p.z))
  }
  assert.ok(Math.abs(p.yaw)<.15&&p.speed>19,JSON.stringify([p.yaw,p.speed]))
})

test('normal momentum breaks a light post once, with speed left over',()=>{
  for(const [speed,model,breaks] of [[12,1,true],[8,3,true],[8,5,false],[2,1,false]] as const){
    const p=drive(speed)
    p.model=model
    let down=false,hits=0
    p.obstacle=(_,z,r)=>!down&&z-r< -2.2
    p.vehicleTarget=()=>({mass:.1,strike:power=>{hits++;return down=power>=7}})
    p.tick(.08,0,0,false,false,false)
    assert.equal(down,breaks)
    if(breaks){
      assert.equal(hits,1)
      assert.equal(p.impact?.kind,'prop')
      assert.ok(p.speed>speed*.7&&p.speed<speed)
    }else assert.ok(p.speed<1)
  }
})

test('car rebound separates gently at parking speed and caps the kick in a head-on crash',async()=>{
  const {advance}=await import('../src/impact.ts')
  for(const speed of [2,15,42]){
    const p=drive(speed)
    p.model=1
    let other=0
    p.obstacle=(_,z,r)=>z-r< -2.11
    p.vehicleTarget=()=>({mass:1,push:(_,iz)=>{other-=iz}})
    advance(p,.008)
    assert.ok(Math.abs(p.speed+other-speed)<1e-6)
    const separation=other-p.speed
    assert.ok(separation>0&&separation<=6.001)
    if(speed===2)assert.ok(separation<.2)
    if(speed===15)assert.ok(separation>4)
    assert.equal(p.impact?.spin??0,0)
  }
})

test('corner impacts kick the nose away, mirror on the other side and settle at every frame rate',()=>{
  for(const hz of [30,60,144])for(const side of [-1,1]){
    const p=drive(25)
    let struck=false
    p.obstacle=(x,z,r)=>!struck&&side*.6*x-.8*z+r>1.89
    p.vehicleTarget=(x,z,r)=>p.obstacle(x,z,r)?{mass:1,push:()=>{struck=true}}:undefined
    p.tick(1/hz,0,0,false,false,false)
    assert.ok(struck&&p.side*side<0)
    for(let i=0;i<hz;i++)p.tick(1/hz,0,0,false,false,false)
    assert.ok(p.yaw*side<-.1&&Math.abs(p.yaw)<.25,String(p.yaw))
    const settled=p.yaw
    p.tick(1/hz,0,0,false,false,false)
    assert.equal(p.yaw,settled)
  }
})
