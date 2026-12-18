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
      assert.ok(p.speed>19&&p.damage<=2,JSON.stringify([p.speed,p.damage]))
    }
  })
  test('front and rear impacts rebound once at '+hz+' Hz',()=>{
    for(const speed of [-8,8,18,36]){
      const p=drive(speed)
      p.obstacle=(x,z,r)=>Math.abs(z+2.3*Math.sign(speed))<r
      for(let i=0;i<hz*.15;i++)p.tick(1/hz,0,0,false,false,false)
      assert.ok(p.speed*speed<0&&Math.abs(p.speed)<Math.abs(speed)*.25)
      assert.ok(p.damage>0&&p.damage<=Math.ceil((Math.abs(speed)-3)*1.4))
      const damage=p.damage
      for(let i=0;i<hz;i++)p.tick(1/hz,Math.sign(speed),0,false,false,false)
      assert.equal(p.damage,damage)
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
test('closing speed, target weight and garage model change damage',()=>{
  function hit(mass:number,vz:number,model=1){
    const p=drive(20)
    p.model=model
    p.obstacle=(_,z,r)=>z-r< -2.2
    p.vehicleTarget=()=>({mass,vz})
    p.tick(.01,0,0,false,false,false)
    return p.damage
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
  assert.equal(p.damage,0)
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
    assert.ok(p.z< -9&&p.damage<4,JSON.stringify([bridge,p.z,p.speed,p.side,p.damage]))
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
})
