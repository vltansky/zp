import {test} from 'node:test'
import assert from 'node:assert/strict'
import {hits,Traffic,type Guest,type Motorist} from '../src/traffic.ts'
import {danger} from '../src/dodge.ts'
import {streetSchedule} from '../src/streetSounds.ts'
import {packedWorld} from './packedWorld.ts'

const world=packedWorld.world,dt=.04
const spots=[[101,-449],[800,60],[1490,790],[2448,1407]] as const
const discs=[-1.17,0,1.17]
type Way='front'|'rear'|'side'
type Driver={x:number;z:number;yaw:number;drive:boolean;speed:number;belowStreet?:boolean}

// Drive a car that never steers or brakes at one driver after another.
function ram(way:Way,pace:number,asGuest=false){
  const traffic=new Traffic(world)
  const out={tries:0,hit:0,startled:0,overlaps:0,walls:0}
  for(const [x,z] of spots){
    const watcher={x,z,yaw:0,drive:false,belowStreet:true}
    traffic.reset(watcher)
    for(let i=0;i<60;i++)traffic.frame(watcher,.05)
    const saved=traffic.cars.map(c=>({...c}))
    for(let k=0;k<saved.length;k+=3){
      const cars=saved.map(c=>({...c,space:undefined})) as Motorist[],c=cars[k]
      if(c.service||c.speed<5||c.lane.len-c.at<25||way==='rear'&&pace-c.speed<7)continue
      traffic.cars=cars
      const u=way==='front'?-c.u:way==='rear'?c.u:-c.v,v=way==='front'?-c.v:way==='rear'?c.v:c.u
      const lead=way==='side'?2.6:0,back=way==='front'?60:way==='rear'?32:pace*lead
      const p:Driver={x:c.x+c.u*c.speed*lead-u*back,z:c.z+c.v*c.speed*lead-v*back,yaw:Math.atan2(u,-v),drive:true,speed:pace}
      const guest:Guest={...p,y:world.ground(c.x,c.z,undefined,true)}
      if(asGuest)traffic.guests=[guest]
      const touching=()=>traffic.cars.filter(o=>o!==c&&discs.some(d=>hits(o,c.x+c.u*d,c.z+c.v*d,.9)))
      const before=touching().length,inWall=world.wall(c.x,c.z,.9)
      let hit=false,startled=false
      for(let i=0;i<110&&!hit;i++){
        p.x+=u*pace*dt;p.z+=v*pace*dt
        guest.x=p.x;guest.z=p.z
        traffic.frame(asGuest?watcher:p,dt)
        hit=discs.some(d=>hits(c,p.x+u*d,p.z+v*d,.96))
        startled||=!!c.startled
        if(!before&&touching().length){out.overlaps++;break}
        if(!inWall&&world.wall(c.x,c.z,.9)){out.walls++;break}
      }
      out.tries++;out.hit+=+hit;out.startled+=+startled
    }
  }
  traffic.guests=[]
  return out
}

for(const [way,pace,most] of [['front',11,.6],['front',20,.6]] as const)
  test(`most drivers get out of the way of a car from the ${way} at ${pace} m/s, some do not`,()=>{
    const r=ram(way,pace),note=JSON.stringify(r)
    assert.ok(r.tries>25,note)
    assert.ok(r.hit/r.tries<most&&r.hit>0,note)
    assert.ok(r.startled/r.tries>.8,note)
    // Dodging one car must not put a driver into another or into a house.
    assert.ok(r.overlaps<=1&&r.walls===0,note)
  })

for(const [way,pace] of [['rear',24],['side',14]] as const)
  test(`nobody dodges a car from the ${way}`,()=>{
    const r=ram(way,pace),note=JSON.stringify(r)
    assert.ok(r.tries>25&&r.startled===0,note)
  })

test('the host’s traffic dodges the other players too',()=>{
  const r=ram('front',16,true),note=JSON.stringify(r)
  assert.ok(r.hit/r.tries<.6,note)
})

test('a dodge ends: the driver returns to the lane and drives on',()=>{
  const traffic=new Traffic(world),[x,z]=spots[1]
  const watcher={x,z,yaw:0,drive:false,belowStreet:true}
  traffic.reset(watcher)
  // One driver in eight looks elsewhere. Meet them until somebody swerves.
  let c!:Motorist,most=0
  for(const one of traffic.cars.filter(c=>!c.service&&c.speed>7&&c.lane.len-c.at>40)){
    c=one;most=0
    traffic.cars=[c]
    const u=-c.u,v=-c.v,p:Driver={x:c.x-u*60,z:c.z-v*60,yaw:Math.atan2(u,-v),drive:true,speed:16}
    for(let i=0;i<90;i++){p.x+=u*16*dt;p.z+=v*16*dt;traffic.frame(p,dt);most=Math.max(most,Math.abs(c.drift??0))}
    if(most>1)break
  }
  assert.ok(most>1,String(most))
  const metres=c.metres
  for(let i=0;i<200;i++)traffic.frame(watcher,dt)
  assert.equal(c.drift,undefined);assert.equal(c.dodge,undefined);assert.ok(!c.startled)
  assert.ok(c.metres-metres>20)
})

test('ordinary driving frightens nobody',()=>{
  const lane={a:[0,0] as [number,number],u:1,v:0,len:200,road:{w:7}}
  for(let seed=0;seed<50;seed++){
    const c={x:0,z:1.75,u:1,v:0,speed:11,seed,lane}
    const meet=(x:number,z:number,vx:number,vz=0,braking=false)=>danger(c,{x,z,vx,vz,braking})
    assert.equal(meet(20,-1.75,-14),undefined,'oncoming in its own lane')
    assert.equal(meet(-12,1.75,13),undefined,'following')
    assert.equal(meet(-12,-1.4,20),undefined,'overtaking in the next lane')
    assert.equal(meet(15,1.75,4),undefined,'a slower player ahead')
    assert.equal(meet(80,1.75,-14),undefined,'far away')
    assert.equal(meet(0,-20,0,20),undefined,'passing behind')
  }
})

test('a scared driver honks once, not for as long as the scare lasts',()=>{
  const cars=Array.from({length:12},(_,i)=>({x:i*3,z:8,speed:8,seed:i,braking:false,startled:false}))
  const schedule=streetSchedule(()=>.4),p={x:0,z:0} as Parameters<typeof schedule.tick>[1]
  let honks=0
  for(let i=0;i<40;i++){
    cars[0].startled=i>5
    if(schedule.tick(i*.1,p,[],cars,13))honks++
  }
  assert.equal(honks,1)
})
