import assert from 'node:assert/strict'
import {test} from 'node:test'
import {packedCity} from './packedCity.ts'
import {World} from '../src/geography.ts'
import {Player} from '../src/motion.ts'
import {Traffic,hits} from '../src/traffic.ts'
import {Chase,away,blocked,bump,close,patience,pursuits} from '../src/games/chase.ts'
import type {Point} from '../src/types.ts'
import {roadPilot} from './gamePilots.ts'

const world=new World(packedCity())

test('a chase ends in a catch, a loss or a timeout',()=>{
  const r=pursuits[0]
  const won=new Chase(r);let e
  while(!won.stopped)assert.equal(won.frame(.1,close-1),undefined)
  assert.equal(won.pace(20),0,'it gives up once the road is closed')
  assert.equal(won.frame(.1,8,12,0),undefined,'the player has to stop')
  assert.equal(won.frame(.1,30,0,0),undefined,'and stop beside it')
  assert.equal(won.frame(.1,8,0,0),'caught');assert.deepEqual(won.result().met,[true,true,true])
  const lost=new Chase(r);let t=0
  while(!(e=lost.frame(.1,away+1)))t+=.1
  assert.equal(e,'lost');assert.ok(Math.abs(t-patience)<.3);assert.equal(lost.result().met[0],false)
  const late=new Chase(r)
  while(!(e=late.frame(.1,close+5)));
  assert.equal(e,'late');assert.deepEqual(late.result().met,[false,false,false])
})

test('a bump brings the road block nearer and standing in the way ends the chase',()=>{
  const c=new Chase(pursuits[0]);c.ram();assert.equal(c.closed,bump)
  for(let i=0;i<50;i++)c.frame(.1,20,14,14)
  const before=c.closed
  // Sliding after a bump is not being blocked.
  for(let i=0;i<30;i++)c.frame(.1,5,5,Infinity,true)
  assert.ok(!c.stopped)
  for(let i=0;i<30;i++)c.frame(.1,5,0,0,false)
  assert.ok(!c.stopped,'a queue stopped it')
  let t=0
  while(!c.stopped){c.frame(.1,5,0,.2,true);t+=.1}
  assert.ok(Math.abs(t-blocked)<.3);assert.ok(before<.5)
  assert.equal(c.frame(.1,5,0,0),'caught');assert.deepEqual(c.result().met,[true,true,true])
})

function start(level:number){
  const r=pursuits[level],p=new Player(world),[x,z]=r.start
  p.place({id:'game',name:'',current:'',note:'',p:[x,z],target:[x+r.way[0]*10,z+r.way[1]*10]})
  assert.ok(p.toggle('opening'),'no lane to start in')
  const t=new Traffic(world,()=>false);t.reset(p)
  const go=(d:number)=>t.dash(p.x+Math.sin(p.yaw)*d,p.z-Math.cos(p.yaw)*d,Math.sin(p.yaw),-Math.cos(p.yaw),r.pace,.3,.5,7,r.streets)
  const thief=go(48)!,police=go(24)!
  assert.ok(thief&&police,'level '+level+' has no lane ahead')
  return {r,p,t,thief,police}
}

test('the runaway keeps moving through live traffic without touching a car, and the patrol stays with it',()=>{
  for(const level of pursuits.keys()){
    const {p,t,thief,police}=start(level),trail:string[]=[]
    const chase=new Chase(pursuits[level])
    let still=0,apart=0,corners=0,lane=thief.lane
    for(let i=0;i<30*120;i++){
      p.x=police.x-police.u*22;p.z=police.z-police.v*22;p.yaw=Math.atan2(police.u,-police.v)
      police.dash!.pace=chase.patrol(Math.hypot(police.x-thief.x,police.z-thief.z))
      t.frame(p,1/30)
      still=thief.speed<.5&&i>60?still+1/30:0
      assert.ok(still<8,'level '+level+' stuck at '+thief.x+','+thief.z)
      const o=t.cars.find(c=>c!==thief&&hits(c,thief.x,thief.z,.6))
      assert.ok(!o,'level '+level+' drove through a car at '+thief.x+','+thief.z)
      apart=Math.max(apart,Math.hypot(police.x-thief.x,police.z-thief.z))
      if(lane!==thief.lane){if(lane.u*thief.lane.u+lane.v*thief.lane.v<.6)corners++;lane=thief.lane}
      const name=thief.lane.road.name??''
      if(trail.at(-1)!==name)trail.push(name)
    }
    console.log('chase',level,Math.round(thief.metres),'m',trail.join(' > '),'corners',corners,'patrol fell back',Math.round(apart),'m')
    assert.ok(corners>=3,'level '+level+' is a straight road')
    assert.deepEqual(trail.filter(Boolean),pursuits[level].streets.slice(0,trail.filter(Boolean).length))
    assert.ok(thief.metres>120*13,'it crawls: '+thief.metres.toFixed(0)+' m in two minutes')
    assert.ok(apart<130)
    assert.ok(t.cars.includes(thief)&&t.cars.includes(police))
  }
})

test('ordinary drivers pull over for the siren and return to their lane',()=>{
  const {p,t,thief,police}=start(1)
  let moved=0
  for(let i=0;i<30*40;i++){
    p.x=police.x-police.u*22;p.z=police.z-police.v*22
    t.frame(p,1/30);moved=Math.max(moved,...t.cars.map(c=>c.dash?0:c.drift??0))
  }
  assert.ok(moved>.5,'nobody moved over: '+moved)
  t.cars=t.cars.filter(c=>c!==thief&&c!==police)
  for(let i=0;i<30*20;i++)t.frame(p,1/30)
  assert.ok(t.cars.every(c=>!c.drift))
})

// It only follows. Bumping and blocking are quicker, so this is the slow way.
test('a steady driver in the real car wins every chase',()=>{
  for(const level of pursuits.keys()){
    const {r,p,t,thief}=start(level),chase=new Chase(r),dt=1/60,crumbs:Point[]=[[p.x,p.z],[thief.x,thief.z]]
    let event,vx=0,vz=0,drive=roadPilot(world,crumbs),planned=0,far=0
    while(!event){
      const last=crumbs.at(-1)!
      if(Math.hypot(last[0]-thief.x,last[1]-thief.z)>6)crumbs.push([thief.x,thief.z])
      if(chase.elapsed-planned>.6){
        planned=chase.elapsed
        while(crumbs.length>3&&Math.hypot(crumbs[1][0]-p.x,crumbs[1][1]-p.z)<12)crumbs.shift()
        drive=roadPilot(world,[[p.x,p.z],...crumbs.slice(1)])
      }
      const {f,s}=drive(p,dt)
      p.tick(dt,f,s,false,false,false);t.frame(p,dt)
      const ux=p.speed*Math.sin(p.yaw)+p.side*Math.cos(p.yaw),uz=p.side*Math.sin(p.yaw)-p.speed*Math.cos(p.yaw)
      chase.car.ride(vx,vz,ux,uz,dt);vx=ux;vz=uz
      const gap=Math.hypot(p.x-thief.x,p.z-thief.z)
      far=Math.max(far,gap);thief.dash!.pace=chase.pace(gap);event=chase.frame(dt,gap,p.speed,thief.speed)
    }
    console.log('pilot',level,event,chase.elapsed.toFixed(0)+' s of '+r.gold+'/'+r.limit,'far',far.toFixed(0),'crashes',chase.car.crashes)
    assert.equal(event,'caught','level '+level)
    // The second one needs more than following for its second star.
    if(!level)assert.ok(chase.result().met[1],'gold is out of reach')
  }
})

test('a bumped runaway recovers its lane and drives on, a blocked one waits',()=>{
  const {p,t,thief}=start(0)
  const follow=()=>{p.x=thief.x-thief.u*20;p.z=thief.z-thief.v*20;p.yaw=Math.atan2(thief.u,-thief.v);t.frame(p,1/30)}
  for(let i=0;i<30*8;i++)follow()
  for(let n=0;n<3;n++){
    t.shove(thief,thief.u*4-thief.v*2,thief.v*4+thief.u*2,thief.x-thief.u*2,thief.z-thief.v*2)
    const from=thief.metres
    for(let i=0;i<30*12;i++)follow()
    assert.ok(!thief.knock&&thief.metres-from>50,'bump '+n+' ended the drive after '+(thief.metres-from).toFixed(0)+' m')
  }
  // On a wide avenue it goes round a car that merely drives ahead of it.
  const {p:q,t:u,thief:other}=start(0)
  for(let i=0;i<30*2;i++)u.frame(q,1/30)
  Object.assign(q,{x:other.x+other.u*30,z:other.z+other.v*30,yaw:Math.atan2(other.u,-other.v)})
  for(let i=0;i<30*5;i++)u.frame(q,1/30)
  assert.ok((other.x-q.x)*other.u+(other.z-q.z)*other.v>10,'it stopped behind the player')
  // A queue can leave the thief just before a corner after the last bump.
  // Place the roadblock on its route, never across an abandoned heading.
  const straight=()=>thief.lane.len-thief.at>30&&thief.lane.road.w<=6.7&&
    thief.lane.u*thief.u+thief.lane.v*thief.v>.998&&thief.speed>5
  for(let i=0;i<30*20&&!straight();i++)follow()
  assert.ok(straight(),'no straight stretch for the roadblock')
  const {a,u:dx,v:dz}=thief.lane
  p.x=a[0]+dx*(thief.at+24);p.z=a[1]+dz*(thief.at+24);p.yaw=Math.atan2(dz,dx)
  // Only the player blocks this lane. Otherwise a queue can stop the thief farther back.
  t.cars=t.cars.filter(c=>c===thief||Math.hypot(c.x-p.x+dx*12,c.z-p.z+dz*12)>16)
  for(let i=0;i<30*5;i++)t.frame(p,1/30)
  assert.ok(thief.speed<.5&&Math.hypot(p.x-thief.x,p.z-thief.z)<12,'it drove round or through the player')
})
