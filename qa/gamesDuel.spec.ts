import assert from 'node:assert/strict'
import {test} from 'node:test'
import {clock} from '../src/bustle.ts'
import {Player} from '../src/motion.ts'
import {Traffic,hits} from '../src/traffic.ts'
import {elapsedAt,greenWave,period,phase} from '../src/signalPlan.ts'
import {Passes} from '../src/drivingSkills.ts'
import {Duel,avenue,close,courses,grace} from '../src/games/duel.ts'
import {avenuePilot} from './gamePilots.ts'
import {packedWorld} from './packedWorld.ts'

const world=packedWorld.world,dt=1/60

// The grid of duelRun.ts without the scene.
function start(level:number){
  const r=courses[level],duel=new Duel(r),p=new Player(world),[u,v]=duel.way,[x,z]=r.start
  clock.hour=r.hour;greenWave.value=1
  p.place({id:'game',name:'',current:'',note:'',p:[x,z],target:[x+u*10,z+v*10]})
  const yaw=Math.atan2(u,-v),{edge,d}=world.street(x,z,false,true)
  assert.ok(p.free(x,z,true,yaw),'the grid is blocked');assert.ok(edge?.r.name===avenue&&d<1,'the grid is off the axis of the avenue')
  Object.assign(p,{drive:true,x,z,yaw,speed:0,y:world.ground(x,z,undefined,true)})
  const t=new Traffic(world,()=>false);t.reset(p)
  t.cars=t.cars.filter(c=>{const a=(c.x-p.x)*u+(c.z-p.z)*v;return a<-22||a>45||Math.abs((c.x-p.x)*v-(c.z-p.z)*u)>7})
  const rival=t.dash(p.x,p.z,u,v,0,.135,.904,7,[avenue],true)!
  assert.ok(rival,'level '+level+' has no lane for the rival')
  const l=rival.lane
  rival.x=p.x+v*3.35;rival.z=p.z-u*3.35;rival.at=(rival.x-l.a[0])*l.u+(rival.z-l.a[1])*l.v;rival.drift=-3.35
  return {r,duel,p,t,rival}
}
// `still` leaves the player on the line.
function race(level:number,top:number){
  const {duel,p,t,rival}=start(level),grid={x:p.x,z:p.z,yaw:p.yaw},drive=avenuePilot(world,t,duel.way,top)
  const passes=new Passes()
  p.tank.limited=true;p.tank.level=.4
  let event,stop=0,worst=0,swaps=0,ahead=false,vx=0,vz=0,lines=0,line:number|undefined
  while(!event){
    if(duel.elapsed<0){Object.assign(p,grid);p.speed=p.side=0}
    else{
      const {f,s,nitro}=top?drive(p,dt):{f:0,s:0,nitro:false}
      p.tick(dt,f,s,nitro,false,false)
      const n=passes.check(p,t,dt)
      duel.passes+=n;p.tank.level=Math.min(1,p.tank.level+n*close)
    }
    t.frame(p,dt)
    const ux=p.speed*Math.sin(p.yaw)+p.side*Math.cos(p.yaw),uz=p.side*Math.sin(p.yaw)-p.speed*Math.cos(p.yaw)
    if(duel.elapsed>0)duel.car.ride(vx,vz,ux,uz,dt)
    vx=ux;vz=uz
    event=duel.frame(dt,[p.x,p.z],[rival.x,rival.z]);rival.dash!.pace=duel.pace()
    stop=duel.elapsed>3&&rival.speed<1?stop+dt:0;worst=Math.max(worst,stop)
    if(rival.weave?.way!==line){line=rival.weave?.way;lines++}
    if(Math.abs(duel.lead)>6&&duel.lead>0!==ahead){ahead=duel.lead>0;swaps++}
    assert.ok(!t.cars.some(c=>c!==rival&&hits(c,rival.x,rival.z,.6)),'the rival drove through a car at '+rival.x+','+rival.z)
    assert.ok(t.cars.includes(rival))
  }
  console.log('duel',level,'top',top,event,duel.elapsed.toFixed(0)+' s','lead',duel.lead.toFixed(0),'swaps',swaps,'lines',lines,'rival stood',worst.toFixed(1),'crashes',duel.car.crashes,'passes',duel.passes)
  return {event,duel,swaps,worst,lines}
}

test('whoever crosses the line first wins, and the last stretch is honest',()=>{
  const r=courses[0],at=(d:Duel,m:number):[number,number]=>[r.start[0]+d.way[0]*m,r.start[1]+d.way[1]*m]
  const won=new Duel(r)
  assert.equal(won.pace(),0,'he waits for the countdown');assert.equal(won.frame(2,at(won,0),at(won,0)),undefined)
  won.frame(2,at(won,0),at(won,0))
  assert.equal(won.frame(50,at(won,won.length+1),at(won,won.length-5)),'won');assert.deepEqual(won.result().met,[true,true,true])
  const late=new Duel(r);late.frame(4,at(late,0),at(late,0))
  assert.equal(late.frame(r.gold+5,at(late,late.length+1),at(late,0)),'won');assert.deepEqual(late.result().met,[true,false,true])
  const lost=new Duel(r);lost.frame(4,at(lost,0),at(lost,0))
  assert.equal(lost.frame(60,at(lost,lost.length-40),at(lost,lost.length+1)),undefined,'the player still rolls in')
  assert.equal(lost.frame(2,at(lost,lost.length+1),at(lost,lost.length+50)),'lost');assert.deepEqual(lost.result().met,[false,false,false])
  const far=new Duel(r);far.frame(4,at(far,0),at(far,0));far.frame(60,at(far,0),at(far,far.length+1))
  assert.equal(far.frame(grace+.1,at(far,0),at(far,far.length+1)),'lost')
  const idle=new Duel(r);idle.frame(4,at(idle,0),at(idle,0))
  assert.equal(idle.frame(r.limit,at(idle,0),at(idle,0)),'late')
  // He eases off ahead and hurries behind, but not near the finish.
  const d=new Duel(r);d.elapsed=10;d.own=500;d.his=600
  const ahead=d.pace();d.his=400;assert.ok(d.pace()>ahead*1.5)
  d.his=d.length-100;d.own=0;assert.equal(d.pace(),r.pace)
})

test('the green wave opens the avenue, holds the side streets and leaves the ordinary cycle alone',t=>{
  t.after(()=>{greenWave.value=0})
  const on=world.signals!.entries.filter(e=>e.lane.road.name===avenue),across=world.signals!.entries.filter(e=>e.offset>=2*period)
  assert.ok(on.length>20&&across.length>10)
  for(const e of world.signals!.entries)assert.equal(elapsedAt(7,e.offset),(7+e.offset)%period)
  greenWave.value=1
  for(let time=0;time<period;time+=5){
    for(const e of on)assert.equal(phase(time,e.offset),'green')
    for(const e of across)assert.equal(phase(time,e.offset),'red')
    for(const e of world.signals!.entries)if(e.offset<period)assert.equal(elapsedAt(time,e.offset),(time+e.offset)%period)
  }
})

test('a steady driver beats the rival on both courses and a parked one loses',t=>{
  const hour=clock.hour
  t.after(()=>{clock.hour=hour;greenWave.value=0})
  for(const level of courses.keys()){
    // Live traffic makes single races a matter of luck. The quicker of two
    // steady drivers is enough, and neither of them may find him asleep.
    const races=[36,30].map(top=>race(level,top))
    assert.ok(races.some(r=>r.event==='won'),'level '+level+' cannot be won')
    for(const {swaps,worst,lines} of races){
      assert.ok(swaps>0,'he never led');assert.ok(lines>5,'he kept to one line');assert.ok(worst<15,'he stood for '+worst+' s')
    }
  }
  const {event,duel}=race(0,0)
  assert.equal(event,'lost');assert.ok(duel.elapsed<courses[0].limit,'he did not finish in time')
})

test('nobody pulls over for a racer, and a bump does not end his race',t=>{
  const hour=clock.hour
  t.after(()=>{clock.hour=hour;greenWave.value=0})
  const {p,t:traffic,rival}=start(0)
  rival.dash!.pace=25
  const follow=()=>{p.x=rival.x-rival.u*25;p.z=rival.z-rival.v*25;p.yaw=Math.atan2(rival.u,-rival.v);p.speed=rival.speed;traffic.frame(p,1/30)}
  for(let i=0;i<30*12;i++){follow();assert.ok(traffic.cars.every(c=>c===rival||c.service||c.dodge||!c.drift),'somebody made way')}
  traffic.shove(rival,rival.u*4-rival.v*2,rival.v*4+rival.u*2,rival.x-rival.u*2,rival.z-rival.v*2)
  const from=rival.metres
  for(let i=0;i<30*12;i++)follow()
  assert.ok(!rival.knock&&rival.metres-from>100,'he gave up after '+(rival.metres-from).toFixed(0)+' m')
})
