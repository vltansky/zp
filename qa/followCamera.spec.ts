import {surveyWorld} from './surveyWorld.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {World} from '../src/geography.ts'
import {followCamera} from '../src/followCamera.ts'
import {rushAt,steadyChase,saveSteadyChase} from '../src/speedView.ts'
import {Player} from '../src/motion.ts'
import {KeyboardDrive} from '../src/keyboardDrive.ts'
import {courtArches} from '../src/courtyardArchPlan.ts'
import {rows} from '../src/passageRows.ts'

const rates=[[1/30],[1/60],[1/120],[.009,.014,.045,.008,.024]]
const boom=(c:PerspectiveCamera,p:Player)=>Math.hypot(c.position.x-p.x,c.position.z-p.z,c.position.y-p.y-1.05)
function rig(still=false){
  const cam=new PerspectiveCamera(),follow=followCamera(cam,still)
  let limit=Infinity,ceiling=Infinity
  const p=new Player({ground:()=>0,wall:(_x:number,z:number,_r:number,y:number)=>z>limit||y>ceiling} as unknown as World)
  Object.assign(p,{drive:true,pitch:-.035,speed:10})
  return {cam,p,follow,wall:(z:number)=>{limit=z},roof:(y:number)=>{ceiling=y}}
}

test('load transfer pulls the boom forward on braking and outside turns before collision checks',()=>{
  const {p,cam,follow,wall}=rig()
  follow(p,false)
  const rest=cam.position.clone()
  p.dive=-.036
  follow(p,false)
  assert.ok(cam.position.z<rest.z-.03&&cam.position.z>rest.z-.06&&cam.position.y<rest.y)
  p.dive=.022
  p.lean=.04
  follow(p,false)
  assert.ok(cam.position.z>rest.z+.01&&cam.position.x<-.02&&cam.position.x>-.04)
  p.lean=-.04
  follow(p,false)
  assert.ok(cam.position.x>.02)
  wall(rest.z+.01)
  follow(p,false)
  assert.ok(cam.position.z<=rest.z+.01)
  assert.deepEqual([p.x,p.z,p.yaw,p.dive,p.lean],[0,0,0,.022,-.04])
})

test('the same distance feels rougher on gravel, joint kicks settle and pause without replaying',()=>{
  for(const steps of rates){
    const {p,cam,follow}=rig()
    const contact=p.roadContact
    follow(p,false)
    const y=cam.position.y
    const peak=(surface:string)=>{
      let max=0
      contact.surface=surface
      for(let i=0;i<120;i++){
        const dt=steps[i%steps.length]
        contact.distance+=10*dt
        follow(p,false,dt)
        max=Math.max(max,Math.abs(cam.position.y-y))
      }
      return max
    }
    assert.ok(peak('asphalt')<=.005)
    const gravel=peak('gravel')
    assert.ok(gravel>.004&&gravel<=.014)
    contact.surface='concrete'
    for(let k=0;k<60;k++)follow(p,false,1/60)
    assert.ok(Math.abs(cam.position.y-y)<1e-6,'settled at rest')
    contact.joints++
    contact.distance+=steps[0]*10
    follow(p,false,steps[0])
    const hit=cam.position.y
    assert.ok(hit-y>.002&&hit-y<.015)
    follow(p,false,0)
    assert.equal(cam.position.y,hit)
    for(let k=0;k<60;k++)follow(p,false,1/60)
    assert.ok(Math.abs(cam.position.y-y)<1e-6,'one strike per seam')
    contact.joints++;contact.distance+=22;p.z-=22
    follow(p,false)
    assert.equal(cam.position.y,y,'teleport drops prior contact')
  }
})

test('reduced motion keeps the chase lens steady through bumps and steering loads',()=>{
  const {p,cam,follow}=rig(true)
  follow(p,false)
  const position=cam.position.clone(),rotation=cam.quaternion.clone(),fov=cam.fov
  p.dive=-.038;p.lean=.042
  Object.assign(p.roadContact,{surface:'gravel',distance:.25,joints:1})
  follow(p,false)
  assert.deepEqual(cam.position,position)
  assert.ok(cam.quaternion.equals(rotation))
  assert.equal(cam.fov,fov)
})

test('a wall or low ceiling retracts immediately and releases over time at every render rate',()=>{
  for(const steps of rates)for(const kind of ['wall','roof'] as const){
    const r=rig(),{p,cam,follow}=r
    follow(p,false)
    const full=boom(cam,p)
    r[kind](kind==='wall'?2.6:2.01)
    follow(p,false,0)
    const near=boom(cam,p)
    assert.ok(near<full-3)
    assert.ok(kind==='wall'?cam.position.z<=2.6:cam.position.y<=2.01)
    r[kind](Infinity)
    follow(p,false,0)
    assert.equal(boom(cam,p),near,'paused')
    let last=near,t=0
    for(let i=0;t<.5;i++){
      const dt=steps[i%steps.length]
      t+=dt
      follow(p,false,dt)
      const next=boom(cam,p)
      assert.ok(next>last&&next-last<=18*dt+1e-8,`${kind}: ${next-last} m over ${dt} s`)
      if(t>=.1)assert.ok(next-near>1.4,'return must begin promptly')
      last=next
    }
    assert.ok(full-last<.05)
    r[kind](kind==='wall'?2.6:2.01)
    follow(p,false)
    assert.equal(boom(cam,p),near)
  }
})

test('rear-view edges, a teleport, walking and framed cameras discard a shortened boom',()=>{
  for(const action of ['rear','release','teleport','walk','frame']){
    const {p,cam,follow,wall}=rig()
    if(action==='release'){p.yaw=Math.PI;p.rear=true}
    wall(1.9)
    assert.ok(follow(p,false))
    wall(Infinity)
    if(action==='rear'||action==='release')p.rear=!p.rear
    if(action==='teleport'){p.x=20;p.yaw=Math.PI}
    // Walking is always first person. Getting back in starts a full boom.
    if(action==='walk'){
      p.drive=false
      assert.ok(follow(p,false))
      assert.equal(cam.position.y,1.64)
      p.drive=true
    }
    if(action==='frame'){
      assert.ok(follow(p,true))
      assert.equal(cam.position.y,1.64)
    }
    assert.ok(!follow(p,false))
    assert.ok(boom(cam,p)>6.6)
    if(action==='walk')assert.ok(cam.position.z>6)
    else if(action!=='frame')assert.ok(cam.position.z< -6)
  }
})

test('on a phone open-road heading and distance retain the chase response through turns, reverse and mouse look',()=>{
  for(const steps of rates)for(const speed of [-5,2,10]){
    const {p,cam,follow}=rig()
    p.speed=speed
    follow(p,false)
    let heading=0,t=0
    for(let i=0;t<2;i++){
      const dt=steps[i%steps.length]
      t+=dt
      p.yaw=speed===10?.45*Math.sin(4*t):speed<0?-.7*t:.5*t
      p.view=t>.7&&t<1.2?1.35:0
      heading+=(p.yaw-heading)*(1-Math.exp(-7.5*dt))
      follow(p,false,dt,false,false,true)
      assert.ok(Math.abs(Math.atan2(-cam.position.x,cam.position.z)-heading-p.view)<1e-7)
      assert.ok(Math.abs(boom(cam,p)-6.85)<1e-7)
    }
  }
})

test('looking sideways out of every drivable arch keeps the camera clear without jumping outward',()=>{
  const world=surveyWorld.world
  // Some buildings have multiple separate drives. A single facade lookup misses the other exits.
  const plans=new Set(world.city.buildings.flatMap(b=>rows.get(b)??[courtArches.get(b)]))
  let sampled=0
  for(const a of plans){
    if(!a||a.walkOnly)continue
    for(const dir of [1,-1]){
      const p=new Player(world),cam=new PerspectiveCamera(),follow=followCamera(cam)
      Object.assign(p,{drive:true,speed:5,pitch:-.035,view:1.35,yaw:Math.atan2(a.v*dir,a.u*dir)})
      // Advance 5 m/s at 60 Hz with the same sideways look held through the exit.
      let last=Infinity
      for(let i=0;i<=96;i++){
        const d=(dir===1?a.length:0)+dir*(i/12-1)
        p.x=a.x+a.v*d;p.z=a.z-a.u*d;p.y=world.ground(p.x,p.z)
        if(!p.free(p.x,p.z)){last=Infinity;continue}
        follow(p,false,1/60)
        const length=boom(cam,p)
        assert.ok(length-last<=.300001,`exit at ${p.x},${p.z}: ${length-last} m`)
        assert.ok(!world.wall(cam.position.x,cam.position.z,.18,cam.position.y))
        last=length
        sampled++
      }
    }
  }
  assert.ok(sampled>1000)
})

test('pothole jolts remain distinct by speed and depth with a steady camera option',()=>{
  function peak(kick:number,speed:number,still=false){
    const {p,cam,follow}=rig(still)
    follow(p,false)
    const y=cam.position.y
    p.roadContact.kick=kick
    p.roadContact.joints++
    let dip=0
    for(let i=0;i<25;i++){
      p.roadContact.distance+=speed/60
      follow(p,false,1/60)
      dip=Math.max(dip,y-cam.position.y)
    }
    return dip
  }
  const shallow=peak(-1.6,10),deep=peak(-3.4,10)
  assert.ok(shallow>.012&&deep>.028&&deep<.045)
  assert.ok(peak(-3.4,3)<shallow)
  assert.equal(peak(-3.4,10,true),0)
})

test('chase defaults to dynamic and respects an explicit choice',()=>{
  const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  const values=new Map<string,string>()
  try{
    Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
      getItem:(key:string)=>values.get(key)??null,
      setItem:(key:string,value:string)=>values.set(key,value)
    }})
    assert.equal(steadyChase(),false)
    for(const steady of [false,true]){
      saveSteadyChase(steady)
      assert.equal(steadyChase(),steady)
    }
    Object.defineProperty(globalThis,'localStorage',{configurable:true,get(){throw new Error('storage unavailable')}})
    assert.equal(steadyChase(),false)
  }finally{
    if(original)Object.defineProperty(globalThis,'localStorage',original)
    else Reflect.deleteProperty(globalThis,'localStorage')
  }
})

test('slowing through 3 m/s during a slide keeps the chase direction continuous',()=>{
  const {p,cam,follow}=rig()
  p.side=4
  p.speed=3.01
  for(let i=0;i<90;i++)follow(p,false)
  const before=cam.position.clone()
  p.speed=2.99
  follow(p,false)
  assert.ok(cam.position.distanceTo(before)<.001)
})

test('steering, speed and nitro keep a fixed chase lens, distance and horizon',()=>{
  for(const still of [false,true]){
    const {p,cam,follow}=rig(still),base=cam.fov
    follow(p,false)
    const eye=cam.position.clone(),orientation=cam.quaternion.clone()
    p.speed=42;p.steer=.12;p.tank.boost=1
    for(let i=0;i<60;i++)follow(p,false,1/60)
    assert.equal(cam.fov,base)
    assert.deepEqual(cam.position,eye)
    assert.ok(cam.quaternion.equals(orientation))
    p.lean=.04
    follow(p,false)
    cam.updateMatrix()
    // The camera right vector is horizontal, even with pitch and yaw.
    assert.ok(Math.abs(cam.matrix.elements[1])<1e-9)
    follow(p,true)
    assert.equal(cam.fov,base)
  }
})

test('desktop chase widens with road speed and boost, then yields to other lenses',()=>{
  const {p,cam,follow}=rig()
  cam.fov=62
  const drive=()=>follow(p,false,1/60,false,true)
  p.speed=0
  drive()
  const rest=cam.position.clone()
  assert.equal(cam.fov,60)
  assert.ok(rest.y<2.7)
  for(const [kmh,lens] of [[20,60.8],[50,65.1],[70,70],[90,74.899],[150,78]]){
    p.speed=kmh/3.6
    for(let i=0;i<100;i++)drive()
    assert.ok(Math.abs(cam.fov-lens)<.01)
  }
  p.tank.boost=1
  drive()
  assert.equal(cam.fov,84)
  assert.ok(cam.position.z<rest.z-.4)
  p.rear=true
  drive()
  assert.equal(cam.fov,62)
  p.rear=false
  drive()
  cam.fov=44
  follow(p,true)
  assert.equal(cam.fov,44)
})

test('desktop surge settles, braking closes the gap and walls still win',()=>{
  const {p,cam,follow,wall}=rig()
  const drive=()=>follow(p,false,1/60,false,true)
  drive()
  const rest=boom(cam,p)
  p.dive=.022
  drive()
  const tug=boom(cam,p)
  for(let i=0;i<90;i++)drive()
  assert.ok(tug>boom(cam,p)+.25&&boom(cam,p)>rest)
  p.dive=-.03
  drive()
  assert.ok(boom(cam,p)<rest-.3)
  wall(3)
  p.tank.boost=1
  drive()
  assert.ok(cam.position.z<=3)
  wall(Infinity)
  follow(p,false,1/60,false,false)
  assert.equal(cam.fov,62)
  const stable=rig(true)
  stable.p.tank.boost=1
  const original=stable.cam.fov
  stable.follow(stable.p,false,1/60,false,true)
  assert.equal(stable.cam.fov,original)
})

// Real tyres and key steering, seen through the desktop chase camera.
function bend(kmh:number,keys:(t:number)=>string[],view=(_t:number)=>0){
  const cam=new PerspectiveCamera(),follow=followCamera(cam),timing=new KeyboardDrive()
  const p=new Player({ground:()=>0,height:()=>0,wall:()=>false,wet:()=>false,crossingAt:()=>undefined,pierStep:()=>false,
    street:()=>({edge:{r:{w:400,name:''},a:[0,1e4],b:[0,-1e4],len:2e4},d:0,q:[0,0]})} as unknown as World)
  Object.assign(p,{drive:true,pitch:-.035,speed:kmh/3.6,sport:true,natural:true})
  const dt=1/60,rates:number[]=[]
  let last=0,astray=0
  for(let i=0;i<180;i++){
    timing.frame(p,new Set(keys(i*dt)),i*dt*1000,dt,(step,f,s,fast,brake)=>{p.tick(step,f,s,fast,brake,false)})
    p.view=view(i*dt)
    follow(p,false,dt,false,true)
    const d=cam.getWorldDirection(cam.position.clone()),yaw=Math.atan2(d.x,-d.z)
    rates.push(Math.atan2(Math.sin(yaw-last),Math.cos(yaw-last))/dt)
    last=yaw
    cam.updateMatrixWorld();cam.updateProjectionMatrix()
    astray=Math.max(astray,Math.abs(new Vector3(p.x,p.y+.7,p.z).project(cam).x))
  }
  return {rates,yaw:p.yaw,astray}
}
test('the view turns into a bend in one sweep and never swings back after it',()=>{
  for(const kmh of [20,40,60,90,120])for(const end of [.5,1.5]){
    const {rates,yaw,astray}=bend(kmh,t=>t>.3&&t<end?['KeyW','KeyD']:['KeyW']),label=`${kmh} km/h until ${end}`
    assert.ok(yaw>.02,label)
    // It slid up to 4% of the picture sideways before, and players disliked it.
    assert.ok(astray<.01,`${label}: car ${astray} off centre`)
    // Radians per second. It swung back at .17 to .28 before.
    assert.ok(Math.min(...rates)>-.02,`${label}: back at ${Math.min(...rates)}`)
    const jerk=Math.max(...rates.map((r,i)=>i?Math.abs(r-rates[i-1]):0))
    assert.ok(jerk<.35,`${label}: ${jerk} rad/s in a frame`)
  }
})
test('brushing the mouse in a bend moves the view by no more than the mouse did',()=>{
  const drive=(t:number)=>t>.3?['KeyW','KeyD']:['KeyW']
  const plain=bend(60,drive),brushed=bend(60,drive,t=>t>1.4&&t<1.5?.012:0)
  let apart=0
  for(let i=0;i<plain.rates.length;i++)apart=Math.max(apart,Math.abs(plain.rates[i]-brushed.rates[i])/60)
  assert.ok(apart<.015,`${apart} rad in a frame`)
})

test('fast chase lowers smoothly by at most 38 cm, then clears on rear view',()=>{
  const {cam,p,follow}=rig()
  const drive=()=>follow(p,false,1/60,false,true)
  p.speed=30/3.6
  drive()
  const y=cam.position.y
  p.speed=47
  drive()
  assert.ok(cam.position.y<=y&&cam.position.y>y-.02)
  for(let i=0;i<120;i++)drive()
  assert.ok(Math.abs(cam.position.y-y+.38)<.03)
  assert.ok(cam.fov<=78)
  p.rear=true
  drive()
  const normal=rig()
  normal.p.rear=true
  normal.follow(normal.p,false)
  assert.equal(cam.position.y,normal.cam.position.y)
})

test('the car keeps its size as speed widens the lens, and the camera never jumps, on desktop and phone',()=>{
  for(const phone of [false,true]){
    const {p,cam,follow,wall}=rig()
    const drive=()=>follow(p,false,1/60,false,true,phone)
    p.speed=0
    drive()
    const rest=boom(cam,p),size=()=>1/(boom(cam,p)*Math.tan(cam.fov*Math.PI/360)),whole=size()
    if(phone)assert.equal(cam.fov,62)
    let last=rest
    const settle=(speed:number)=>{
      p.speed=speed
      for(let i=0;i<300;i++){
        drive()
        assert.ok(Math.abs(boom(cam,p)-last)<.1,'no jump')
        last=boom(cam,p)
      }
      return last
    }
    assert.ok(Math.abs(settle(8)-rest)<.1,'unchanged in a yard')
    const far=settle(42)
    assert.ok(far<rest-.5&&far>rest-1.3,`${far-rest} m`)
    assert.ok(size()>.8*whole,`car at ${size()/whole} of its size`)
    assert.ok(cam.fov>=74)
    assert.ok(Math.abs(settle(0)-rest)<.03)
    p.speed=42
    wall(3)
    drive()
    assert.ok(cam.position.z<=3,'a wall still wins')
  }
  assert.deepEqual([0,20/3.6,85/3.6,50].map(v=>+rushAt(v).toFixed(9)),[0,0,1,1])
  assert.ok(rushAt(60/3.6)>.6&&rushAt(40/3.6)<.3)
})

test('only dynamic chase banks on handbrake slip and settles on grip recovery',()=>{
  for(const dynamic of [true,false]){
    const {p,cam,follow}=rig()
    cam.rotation.order='YXZ'
    const step=()=>{follow(p,false,1/60,false,dynamic);return cam.rotation.z}
    step()
    Object.assign(p,{handbrake:true,skid:1,side:0})
    assert.ok(Math.abs(step())<1e-6)
    p.side=3
    const entry=step()
    assert.equal(Math.abs(entry)>.001,dynamic)
    for(let i=0;i<45;i++)step()
    Object.assign(p,{handbrake:false,skid:0,side:0})
    if(dynamic)assert.ok(entry*step()<0)
    for(let i=0;i<45;i++)step()
    assert.ok(Math.abs(step())<1e-6)
  }
})

// Degrees of the car and of the view at the end of each tenth of a second.
function turning(kmh:number,keys:(t:number,yaw:number)=>string[],hz=60){
  const cam=new PerspectiveCamera(),follow=followCamera(cam),timing=new KeyboardDrive()
  const p=new Player({ground:()=>0,height:()=>0,wall:()=>false,wet:()=>false,crossingAt:()=>undefined,pierStep:()=>false,
    street:()=>({edge:{r:{w:400,name:''},a:[0,1e4],b:[0,-1e4],len:2e4},d:0,q:[0,0]})} as unknown as World)
  Object.assign(p,{drive:true,pitch:-.035,speed:kmh/3.6,sport:true,natural:true})
  const car:number[]=[],view:number[]=[]
  for(let i=0;i<7*hz;i++){
    timing.frame(p,new Set(keys(i/hz,p.yaw)),i*1000/hz,1/hz,(step,f,s,fast,brake)=>{p.tick(step,f,s,fast,brake,false)})
    follow(p,false,1/hz,false,true)
    const d=cam.getWorldDirection(cam.position.clone())
    car.push(p.yaw*180/Math.PI);view.push(Math.atan2(d.x,-d.z)*180/Math.PI)
  }
  return {car,view}
}
test('on a computer a lane change or a slalom does not turn the view',()=>{
  for(const kmh of [40,60,90]){
    const lane=turning(kmh,t=>t>.5&&t<.8?['KeyW','KeyD']:t>1&&t<1.3?['KeyW','KeyA']:['KeyW'])
    assert.ok(Math.max(...lane.car)>3&&Math.max(...lane.view.map(Math.abs))<4,`${kmh} ${Math.max(...lane.view)}`)
  }
})
test('in a street corner the view holds, goes along late and settles behind the car without overshoot',()=>{
  for(const hz of [30,60,144])for(const kmh of [30,50,70]){
    let done=false
    const {car,view}=turning(kmh,(t,yaw)=>{if(yaw>1.45)done=true;return t>.5&&!done?['KeyW','KeyD']:['KeyW']},hz)
    const label=`${kmh} km/h at ${hz} Hz`,at=car.findIndex(a=>a>15)
    assert.ok(view[at]<1,`${label}: held, ${view[at]}`)
    assert.ok(Math.max(...car.map((a,i)=>a-view[i]))<48,`${label}: the new street stays in the picture`)
    assert.ok(Math.abs(car.at(-1)!-view.at(-1)!)<1,`${label}: behind the car again`)
    for(let i=1;i<view.length;i++)assert.ok(view[i]>view[i-1]-.02&&view[i]<car.at(-1)!+2,`${label}: one sweep`)
  }
})
