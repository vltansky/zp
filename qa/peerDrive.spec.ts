import test from 'node:test'
import assert from 'node:assert/strict'
import {routes,driver,watch} from './peerDrive.mjs'
import {goMeter,linkLag,measureGo,peerDrive} from '../src/peerDrive.ts'
import {track} from '../src/sampleMotion.ts'
import {decode} from '../src/cityWire.ts'

const nets={
  near:{up:10,down:10},usual:{up:35,down:35},
  // Half a round trip is wrong by 20 ms when one way is longer.
  skewed:{up:20,down:60},far:{up:75,down:75,jitter:20},
  phone:{up:60,down:60,jitter:40,loss:.02}
}
function shown(net:{up:number,down:number},blocked?:(x:number,z:number)=>boolean){
  const lag=(net.up+net.down)/2,drive=peerDrive(blocked)
  const motion:any={at:0,gap:0,vx:0,vy:0,vz:0,spin:0}
  let pose:any,at:any,next=0
  return {
    send(s:any,prev:any,dt:number){
      if(s.t<next-1)return
      next=(s.t-next>=50?s.t:next)+50
      return {...s,sent:Math.round(s.t),go:measureGo(prev,s,dt),lag}
    },
    show:{
      receive(p:any,now:number){
        if(at)track(motion,pose,p,now)
        else{at={x:p.x,y:p.y,z:p.z,yaw:p.yaw};motion.at=now}
        pose=p
        drive.receive(p,motion,now,lag,at)
      },
      frame:(dt:number,now:number)=>at&&(at=drive.frame(dt,now))
    }
  }
}
const run=(route:keyof typeof routes,net:keyof typeof nets)=>{
  const {send,show}=shown(nets[net])
  return watch(driver(routes[route]),nets[net],send,show)
}

// The chord between two poses used to trail the driver by 2.4 m on average at
// a 70 ms one-way delay, 4.2 m at 150 ms, and 5 m in a slide.
test('another driver is shown where they are now, not where they were',()=>{
  for(const [route,net,mean,p95,yaw] of [
    ['city','near',.08,.15,.3],['city','usual',.1,.2,.5],['city','skewed',.25,.4,.8],['city','far',.4,.6,1.2],
    ['slide','usual',.25,.6,.8],['slide','far',.7,1.3,2.2],
    ['stop','usual',.06,.12,.1],['stop','far',.25,.5,.1]
  ] as const){
    const r=run(route,net),at=`${route} ${net} ${JSON.stringify(r)}`
    assert.ok(r.mean<mean&&r.p95<p95&&r.yaw<yaw,at)
    // Speed may not step visibly between two frames.
    assert.ok(r.jerk95<2,at)
  }
})

test('a lossy phone link pays its debt back without a jump',()=>{
  const r=run('city','phone')
  assert.ok(r.mean<1&&r.jerk<38,JSON.stringify(r))
})

test('a braking car stops without rolling back',()=>{
  const {send,show}=shown(nets.far),samples=driver([[4,1,0],[8,-1,0,true],[9,0,0]])
  let furthest=Infinity,back=0
  watch(samples,nets.far,send,{receive:show.receive,frame(dt,now){
    const p=show.frame(dt,now)
    if(p&&now>4000){furthest=Math.min(furthest,p.z);back=Math.max(back,p.z-furthest)}
    return p
  }})
  assert.ok(back<.35,`rolled back ${back} m`)
})

test('a silent car coasts briefly and stops',()=>{
  const drive=peerDrive(),m:any={at:0,gap:.05,vx:0,vy:0,vz:0,spin:0}
  drive.receive({x:0,y:0,z:0,yaw:0,go:[20,0,0,0],lag:30},m,0,30,{x:0,y:0,z:0,yaw:0})
  let at:any
  for(let t=16;t<3000;t+=16)at=drive.frame(.016,t)
  const settled=at.z
  at=drive.frame(.016,3016)
  assert.ok(Math.abs(at.z-settled)<1e-6)
  assert.ok(settled<-3&&settled>-7.5,String(settled))
})

test('prediction does not put a car inside a wall',()=>{
  const drive=peerDrive((_x,z)=>z<-1),m:any={at:0,gap:.05,vx:0,vy:0,vz:0,spin:0}
  drive.receive({x:0,y:0,z:0,yaw:0,go:[20,0,0,0],lag:80},m,0,80,{x:0,y:0,z:0,yaw:0})
  let at:any
  for(let t=16;t<600;t+=16)at=drive.frame(.016,t)
  assert.ok(at.z>=-1.05,String(at.z))
})

test('the report is the car’s own velocity and is exactly zero at rest',()=>{
  const at={x:0,y:0,z:0,yaw:0,speed:20,side:0},m=goMeter()
  assert.equal(m.frame(at,.016,true),undefined)
  at.z=-.32
  assert.deepEqual(m.frame(at,.016,true),[20,0,0,0])
  // Pushed out of an obstacle: a step, not a speed.
  at.x=1;at.speed=0
  assert.deepEqual(m.frame(at,.016,true),[0,0,0,0])
  assert.equal(JSON.stringify(m.frame(at,.016,true)),'[0,0,0,0]')
  assert.equal(m.frame(at,.016,false),undefined)
  assert.equal(m.frame(at,.016,true),undefined)
})

test('link delay ignores a queue and is bounded',()=>{
  const lag=linkLag()
  assert.equal(lag.ms,0)
  lag.pong(400);lag.pong(70);lag.pong(90)
  assert.equal(lag.ms,35)
  lag.reset();lag.pong(9000)
  assert.equal(lag.ms,250)
})

test('the wire carries velocity only for cars and only when it is sane',()=>{
  const base={type:'pose',seq:1,x:0,y:0,z:0,yaw:0,model:1,jump:false}
  const read=(more:object)=>decode(JSON.stringify({...base,...more})) as any
  const good=read({go:[20,-1,.5,0],lag:40,skid:.6})
  assert.deepEqual([good.go,good.lag,good.skid],[[20,-1,.5,0],40,.6])
  for(const go of [[1,2,3],[500,0,0,0],[0,0,99,0],['1',0,0,0],[null,0,0,0],{}])
    assert.equal(read({go,lag:40}).go,undefined)
  assert.equal(read({go:[1,0,0,0],lag:9999}).lag,undefined)
  assert.equal(read({skid:3}).skid,undefined)
  assert.equal(read({model:-1,go:[1,0,0,0]}).go,undefined)
})
