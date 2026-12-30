import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {Traffic} from '../src/traffic.ts'
import {Player} from '../src/motion.ts'
import {targetAt,type Movers} from '../src/contactTargets.ts'
import {LooseCars,released,isReleased} from '../src/looseCars.ts'
import {blockAt} from '../src/blockContact.ts'
import {cars,eachParked,type Parked} from '../src/vehicle.ts'
import type {ParkedCar} from '../src/parking.ts'
import type {Blocker} from '../src/streetBatch.ts'
import {surveyWorld} from './surveyWorld.ts'

const {city,world}=surveyWorld

function rig(pages=new Map<number,{blocks:Blocker[]}>()){
  released.clear()
  const district={pages} as never
  const traffic=new Traffic(world),movers={shove:traffic.shove} as Movers
  const loose=new LooseCars(world,(x,z,r)=>traffic.obstacle(x,z,r),(x,z,r,e)=>targetAt(world,district,traffic.cars,x,z,r,movers,e))
  movers.loose=loose
  traffic.strike=(x,z,r)=>targetAt(world,district,[],x,z,r,movers)
  const p=new Player(world)
  p.obstacle=(x,z,r)=>loose.obstacle(x,z,r)
  p.vehicleTarget=(x,z,r)=>targetAt(world,district,traffic.cars,x,z,r,movers)
  return {p,traffic,loose,district}
}
// Line the player up behind a car on its long axis, `back` metres from its centre.
function behind(p:Player,c:{x:number,z:number,dx:number,dz:number},back:number,speed:number){
  p.drive=true;p.yaw=Math.atan2(c.dx,-c.dz)
  p.x=c.x-c.dx*back;p.z=c.z-c.dz*back;p.y=world.ground(p.x,p.z);p.speed=speed
}
// Mapped bays with an open approach behind them.
function bays(){
  const seen=new Set<ParkedCar>(),open:ParkedCar[]=[]
  for(let i=-30;i<30;i++)for(let j=-30;j<30;j++)for(const c of world.at(i,j).parked){
    if(seen.has(c))continue
    seen.add(c)
    const p=new Player(world)
    p.yaw=Math.atan2(c.dx,-c.dz)
    if(![4.6,5.5,6.5,7.5].every(d=>p.free(c.x-c.dx*d,c.z-c.dz*d,true)))continue
    open.push(c)
  }
  return {open}
}
const {open}=bays()

// The affected runner shares one process across specs. Release the simulated
// cars even on assertion failure so later collision tests see a fresh world.
test('a mapped parked bay is shoved by a hit, leaves its bay open and stops on its own',ctx=>{
  ctx.after(()=>released.clear())
  assert.ok(open.length>20,String(open.length))
  let moved=0
  for(const c of open.slice(0,12)){
    const {p,loose}=rig()
    behind(p,c,7,16)
    assert.ok(world.wall(c.x,c.z,.5))
    for(let i=0;i<300;i++){p.tick(1/60,0,0,false,false,false);loose.frame(p,1/60);assert.ok(p.free(p.x,p.z))}
    if(!isReleased(c.x,c.z))continue
    const l=released.values().next().value!
    const shift=Math.hypot(l.x-c.x,l.z-c.z)
    // The free body owns the collision: the bay is empty unless the car is still on it.
    assert.equal(loose.obstacle(l.x,l.z,.3),true)
    if(shift>3.5)assert.equal(world.wall(c.x,c.z,.3),false)
    assert.ok(l.vx===0&&l.vz===0&&l.spin===0)
    if(shift>1)moved++
  }
  assert.ok(moved>=8,String(moved))
})

test('a shoved bay passes the push to the neighbouring car it slides into',ctx=>{
  ctx.after(()=>released.clear())
  let tried=0,chained=0
  for(const c of open){
    const next=world.near(c.x,c.z).parked.filter(o=>o!==c).sort((a,b)=>Math.hypot(a.x-c.x,a.z-c.z)-Math.hypot(b.x-c.x,b.z-c.z))[0]
    if(!next||Math.hypot(next.x-c.x,next.z-c.z)>6)continue
    const {p,loose}=rig()
    p.x=c.x+400;p.z=c.z
    const l=loose.release(c),d=Math.hypot(next.x-c.x,next.z-c.z)
    // Enough speed to close the gap against the 7.6 m/s² of a braked car.
    const v=Math.sqrt(2*7.6*d)
    loose.shove(l,(next.x-c.x)/d*v,(next.z-c.z)/d*v,c.x,c.z)
    for(let i=0;i<120;i++)loose.frame(p,1/60)
    if(isReleased(next.x,next.z))chained++
    if(++tried===10)break
  }
  assert.ok(tried>=6&&chained===tried,tried+' '+chained)
})

// qa/looseCourtyard.mjs checks the courtyard sedans' blocks in Chrome.
test('a kerbside car frees its page blocks and drawn copy',ctx=>{
  ctx.after(()=>released.clear())
  const {p,loose}=rig()
  const car:Parked=[5,0,0,0,0,.4]
  const blocks:Blocker[]=[-1.37,0,1.37].map(d=>[5+d,0,.92,1,car])
  const pages=new Map([[0,{blocks}]])
  const scene=new T.Scene()
  scene.add(cars([car]))
  const drawn=()=>{let n=0;eachParked(c=>{if(c===car)n++});return n}
  assert.equal(drawn(),1)
  const hit=targetAt(world,{pages} as never,[],5,0,.93,{shove:()=>{},loose})
  assert.ok(hit?.push)
  hit.push(2,0,4,.3)
  assert.ok(isReleased(5,0))
  assert.equal(blockAt(pages,5,0,.5),undefined)
  assert.equal(drawn(),0)
  loose.frame(p,.1)
  const l=released.values().next().value!
  assert.ok(l.x>5&&l.pose!==car&&l.pose[0]===l.x)
})

test('a traffic car sliding into a parked bay shoves it loose',ctx=>{
  ctx.after(()=>released.clear())
  let freed=0
  for(const c of open.slice(0,10)){
    const {p,traffic,loose}=rig()
    const t=new Traffic(world)
    p.place(city.places[0]);t.reset(p)
    const car=t.cars.find(a=>!a.service)!
    // Put a sliding car right behind the bay on its axis.
    Object.assign(car,{x:c.x-c.dx*5.4,z:c.z-c.dz*5.4,u:c.dx,v:c.dz,speed:0,knock:{vx:c.dx*9,vz:c.dz*9,spin:0,rest:1}})
    traffic.cars=[car]
    p.x=c.x+400;p.z=c.z
    for(let i=0;i<60;i++){traffic.frame(p,1/60);loose.frame(p,1/60)}
    if(isReleased(c.x,c.z))freed++
  }
  assert.ok(freed>=6,String(freed))
})

test('traffic brakes for a parked car pushed into its lane, short of touching it',ctx=>{
  ctx.after(()=>released.clear())
  released.clear()
  let loose!:LooseCars
  const t=new Traffic(world,(x,z,r)=>loose.obstacle(x,z,r))
  loose=new LooseCars(world,()=>false,()=>undefined)
  const p=new Player(world)
  p.place(city.places[0]);t.reset(p)
  const car=t.cars.find(a=>!a.service&&a.lane.len-a.at>60)!
  t.cars=[car]
  const x=car.x+car.u*30,z=car.z+car.v*30,yaw=Math.atan2(-car.v,car.u)
  loose.release([x,world.height(x,z),z,yaw+.4,0,.3] as Parked)
  p.x=car.x+300;p.z=car.z
  let closest=Infinity
  for(let i=0;i<250;i++){
    t.frame(p,.04)
    closest=Math.min(closest,Math.hypot(car.x-x,car.z-z))
    assert.equal(loose.obstacle(car.x+car.u*1.24,car.z+car.v*1.24,.97),false)
  }
  assert.ok(car.speed<.2&&closest>3.5&&closest<9,car.speed+' '+closest)
})
