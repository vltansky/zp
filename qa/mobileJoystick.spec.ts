import test from 'node:test'
import assert from 'node:assert/strict'
import {driftBrake,Thumb,calm,deadzone,knob,sprint,steer,stick,touchMode} from '../src/joystick.ts'
import {savedSplitPedals,saveSplitPedals,savedSteering,saveSteering,steering,steeringScale} from '../src/steeringSensitivity.ts'
import {Player} from '../src/motion.ts'
import type {World} from '../src/geography.ts'

const near=(a:number,b:number)=>Math.abs(a-b)<1e-9
const still={f:0,s:0,fast:false}
test('the deadzone holds still and travel past it rescales from zero to one',()=>{
  assert.deepEqual(stick(0,0,60),{x:0,y:0,power:0})
  assert.equal(stick(0,-60*deadzone,60).power,0)
  const edge=stick(0,-60*deadzone-.6,60)
  assert.ok(edge.power>0&&edge.power<.02,'motion starts near zero, not at the deadzone value')
  const half=stick(30,0,60)
  assert.ok(near(half.power,(.5-deadzone)/(1-deadzone))&&near(half.x,half.power)&&half.y===0)
  assert.equal(stick(0,0,0).power,0,'a collapsed base never divides by zero')
})
test('screen up is forward, travel past the ring clamps to full power',()=>{
  const up=stick(0,-60,60)
  assert.ok(near(up.y,1)&&up.x===0&&up.power===1)
  const far=stick(300,-400,60)
  assert.ok(near(far.power,1)&&near(Math.hypot(far.x,far.y),1)&&near(far.x,.6)&&near(far.y,.8))
  assert.deepEqual(knob(300,-400,60),[36,-48])
  assert.deepEqual(knob(10,-20,60),[10,-20])
})
test('the outer ring runs on foot and keys still add up',()=>{
  assert.equal(steer(still,stick(0,-60*.9,60)).fast,false)
  const rim=steer(still,stick(0,-60,60))
  assert.ok(rim.fast&&near(rim.f,1)&&rim.s===0)
  assert.ok(stick(0,-60*(deadzone+sprint*(1-deadzone))-.01,60).power>=sprint)
  const both=steer({f:1,s:-1,fast:true},stick(60,-60,60))
  assert.ok(both.f===1&&both.s<0&&both.s>-1&&both.fast,'sums stay within the key range')
  assert.deepEqual(steer({f:-1,s:0,fast:false},stick(0,0,60)),{f:-1,s:0,fast:false})
})
test('one finger owns the stick, others are ignored, cancel and reset release it',()=>{
  const t=new Thumb()
  assert.ok(t.down(7,100,300))
  assert.equal(t.down(8,120,320),false,'a second finger does not steal the stick')
  assert.equal(t.move(8,500,0,60),false)
  assert.equal(t.value.power,0)
  assert.ok(t.move(7,100,240,60))
  assert.ok(near(t.value.y,1)&&t.value.x===0)
  assert.deepEqual(t.offset,[0,-60])
  assert.equal(t.up(8),false,'lifting the look finger leaves movement alone')
  assert.ok(near(t.value.y,1))
  assert.ok(t.up(7))
  assert.ok(t.id===undefined&&t.value.power===0&&t.offset[0]===0&&t.offset[1]===0)
  assert.ok(t.down(8,50,50),'the next finger takes over after release')
  t.move(8,50,0,60);t.reset()
  assert.ok(t.id===undefined&&t.value.power===0,'blur or a hidden tab stops the player')
  assert.equal(t.move(8,50,0,60),false,'moves after a cancel are ignored')
})
test('detection follows the device unless the query forces it',()=>{
  assert.equal(touchMode('',true,5,false),true)
  assert.equal(touchMode('',false,0,true),false)
  assert.equal(touchMode('',false,10,true),false,'a touch laptop with a mouse keeps the desktop layout')
  assert.equal(touchMode('',false,5,false),true)
  assert.equal(touchMode('?qa&touch=1',false,0,true),true)
  assert.equal(touchMode('?touch=0',true,5,false),false)
  assert.equal(touchMode('?touch=yes',false,0,true),false)
})
const flat={crossingAt:()=>undefined,street:()=>({edge:{r:{w:10}},d:0}),ground:()=>0,wall:()=>false,wet:()=>false,height:()=>0} as unknown as World
const walk=(v:ReturnType<typeof stick>)=>{
  const p=new Player(flat),{f,s,fast}=steer(still,v)
  for(let i=0;i<100;i++)p.tick(.01,f,s,fast,false,false)
  return {p,step:Math.hypot(p.x,p.z)}
}
test('stick output drives the walker with analog speed and runs at the rim',()=>{
  const slow=walk(stick(0,-30,60)).step,full=walk(stick(0,-54,60)).step,run=walk(stick(0,-60,60)).step
  assert.ok(slow>.2&&slow<full*.6,`half travel walks slower (${slow} vs ${full})`)
  assert.ok(run>full*2,'the outer ring switches to a run')
  const side=walk(stick(60,0,60)).p
  assert.ok(side.x>1&&Math.abs(side.z)<1e-6,'sideways travel strafes right')
})
test('touch pedal holds full throttle at full lock and ignores vertical drift',()=>{
  for(const x of [-60,60]){
    const turn=stick(x,5,60)
    assert.equal(steer(still,turn,true).f,1)
    assert.equal(steer(still,turn,true).s,turn.x)
    assert.equal(steer(still,turn,false).f,turn.y)
  }
})

test('pedal steering ignores vertical thumb travel and small lateral drift',()=>{
  const t=new Thumb()
  t.down(1,100,200)
  for(const dy of [0,-80,120]){
    t.move(1,105,200+dy,60)
    assert.equal(t.drive(still,true,0).s,0)
    t.move(1,160,200+dy,60)
    assert.equal(t.drive(still,true,0).s,1)
  }
  assert.equal(t.drive(still,false,0,true).f,-1,'without nitro a thumb far down reverses')
  t.move(1,160,200,60)
  assert.equal(t.drive(still,false,0,true).f,1)
  t.up(1)
  assert.equal(t.drive(still,true,0).s,0)
})

test('nitro accelerates from rest without a stick and release restores normal throttle',()=>{
  const p=new Player(flat),t=new Thumb()
  p.drive=true
  const {f,s}=t.drive(still,true,0)
  assert.equal(f,1)
  for(let i=0;i<40;i++)p.tick(.01,f,s,true,false,false)
  assert.ok(p.tank.active&&p.speed>0)
  const released=t.drive(still,false,0)
  assert.equal(released.f,0)
  p.tick(.01,released.f,released.s,false,false,false)
  assert.equal(p.tank.active,false)
})

const radius=60
const thumb=(dx:number,dy:number,sensitivity=1)=>{
  const t=new Thumb(sensitivity)
  t.down(1,0,0);t.move(1,dx,dy,radius)
  return t
}
const input=(dx:number,dy:number,speed=0,sensitivity=1)=>thumb(dx,dy,sensitivity).drive(still,false,speed)
test('sideways drift with the gas held keeps the car straight and the edge gives full lock',()=>{
  for(const side of [-1,1]){
    assert.deepEqual(input(side*6,-radius),{f:1,s:0,fast:false})
    const small=input(side*10,-radius)
    assert.ok(small.f===1&&small.s*side>0&&small.s*side<.05,`10 px steers ${small.s}`)
    for(const dy of [-radius,0,5,radius])assert.equal(input(side*radius,dy).s,side,'full lock at any height')
  }
  // An 844x390 phone has a slightly smaller stick, radius 58.5 px.
  const phone=new Thumb()
  phone.down(1,0,0);phone.move(1,6,-58.5,58.5)
  assert.ok(phone.drive(still,false,0).s<.001)
  let last=0
  for(let dx=7;dx<=radius;dx++){
    const {s}=input(dx,-radius)
    assert.ok(s>last,'steering grows with every pixel');last=s
  }
})
test('holding the stick drives straight or turns, lifting coasts and brake overrides nitro',()=>{
  const t=new Thumb()
  const buttons=new Set<string>()
  const drive=()=>t.drive(still,buttons.has('Nitro'),20,true,0,buttons)
  assert.deepEqual(drive(),still)
  t.down(7,0,0)
  assert.equal(drive().f,1)
  for(const dy of [-60,0,60]){
    t.move(7,60,dy,60)
    assert.deepEqual(drive(),{f:1,s:1,fast:false})
  }
  buttons.add('FootBrake')
  assert.equal(drive().f,-1)
  buttons.add('Nitro')
  assert.equal(drive().f,-1)
  t.up(7)
  buttons.clear()
  assert.deepEqual(drive(),still)
  assert.ok(input(0,-30).f>0&&input(0,-30).f<1,'parking keeps fine throttle')
})

test('one brake button drifts at speed, stops the car and reverses even with a steering finger down',()=>{
  const p=new Player(flat),t=thumb(60,0),buttons=new Set(['FootBrake'])
  p.drive=p.sport=true;p.speed=19
  assert.ok(!driftBrake(buttons,19,.15)&&!driftBrake(buttons,7,1))
  function step(){
    const {f,s}=t.drive(still,false,p.speed,true,p.side,buttons)
    p.tick(.01,f,s,false,driftBrake(buttons,p.speed,s),false)
  }
  for(let i=0;i<25;i++)step()
  assert.ok(p.handbrake&&p.side<-1)
  buttons.clear()
  for(let i=0;i<25;i++)step()
  assert.ok(!p.handbrake&&p.slip>.3&&p.side<-2)
  buttons.add('FootBrake')
  for(let i=0;i<350;i++)step()
  assert.ok(p.speed<0&&!p.handbrake)
})
test('touch lock shrinks with speed while keys keep theirs',()=>{
  assert.equal(calm(0),1)
  const v=50/3.6
  assert.ok(near(input(radius,0,v).s,(1+.009*v**2)/(1+.018*v**2)))
  assert.ok(input(radius,0,30).s<input(radius,0,v).s)
  assert.equal(input(radius,0,-v).s,input(radius,0,v).s,'reverse matches')
  assert.deepEqual(new Thumb().drive({f:1,s:1,fast:true},false,30),{f:1,s:1,fast:true})
  assert.deepEqual(thumb(30,-30).walk(still),steer(still,stick(30,-30,radius)),'walking keeps the round stick')
})
test('sensitivity bends the curve and never moves the ends',()=>{
  const at=(value:number)=>input(30,-radius,0,value).s
  assert.ok(at(steering.min)<at(1)&&at(1)<at(steering.max))
  for(const value of [steering.min,1,steering.max]){
    assert.equal(input(5,-radius,0,value).s,0)
    assert.equal(input(radius,-radius,0,value).s,1)
  }
})
test('the sensitivity choice starts at 1 and survives a reload',()=>{
  assert.deepEqual(steering,{min:.6,max:1.4,initial:1})
  assert.equal(steeringScale(Number.NaN),1)
  const own=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  const store=new Map<string,string>()
  const use=(get:()=>unknown)=>Object.defineProperty(globalThis,'localStorage',{configurable:true,get})
  try{
    use(()=>({getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>{store.set(k,v)}}))
    assert.equal(savedSteering(),1)
    saveSteering(1.3)
    assert.equal(savedSteering(),1.3)
    for(const [raw,value] of [['9',1.4],['0.1',.6],['junk',1],['',1]] as const){
      store.set([...store.keys()][0],raw)
      assert.equal(savedSteering(),value,raw)
    }
    assert.equal(savedSplitPedals(),false)
    saveSplitPedals(true)
    assert.equal(savedSplitPedals(),true)
    saveSplitPedals(false)
    assert.equal(savedSplitPedals(),false)
    use(()=>{throw Error('blocked')})
    saveSplitPedals(true)
    assert.equal(savedSplitPedals(),false)
    saveSteering(1.2)
    assert.equal(savedSteering(),1,'a blocked store falls back to the default')
  }finally{
    if(own)Object.defineProperty(globalThis,'localStorage',own)
    else Reflect.deleteProperty(globalThis,'localStorage')
  }
})

test('a racing thumb has full lock and extra countersteer',()=>{
  const t=thumb(60,60),buttons=new Set<string>()
  assert.equal(t.drive(still,false,24,true,0,buttons).s,1)
  assert.equal(t.drive(still,false,24,true,0,buttons).f,1)
  buttons.add('FootBrake')
  assert.equal(t.drive(still,true,24,true,0,buttons).f,-1)
  const mid=thumb(29,0)
  assert.ok(mid.drive(still,false,24,true,3).s>mid.drive(still,false,24,true,0).s)
  assert.equal(thumb(5,0).drive(still,false,24,true,3).s,0)
})

test('split pedals isolate steering from acceleration and leave the walking stick and keys alone',()=>{
  const t=new Thumb(1,true)
  t.down(1,0,0)
  for(const sport of [true,false]){
    for(const dy of [-60,0,60]){
      t.move(1,60,dy,60)
      assert.deepEqual(t.drive(still,false,0,sport),{...still,s:1})
      assert.equal(t.drive(still,false,0,sport,0,new Set(['Throttle'])).f,1)
      assert.equal(t.drive(still,false,0,sport,0,new Set(['Reverse'])).f,-1)
      assert.equal(t.drive({...still,f:-1},false,0,sport).f,-1)
      assert.deepEqual(t.walk(still),steer(still,t.value))
    }
  }
  t.up(1)
  assert.deepEqual(t.drive(still,false,0,true),still)
  assert.equal(t.drive(still,true,0,true).f,1)
})

test('split brake stops in either direction and never starts reverse on its own',()=>{
  const p=new Player(flat),t=new Thumb(1,true),buttons=new Set<string>()
  p.drive=p.sport=true
  for(const pedal of ['Throttle','Reverse']){
    buttons.clear()
    buttons.add(pedal)
    const step=()=>{
      const {f,s}=t.drive(still,false,p.speed,p.sport,p.side,buttons)
      p.tick(.01,f,s,false,driftBrake(buttons,p.speed,s),false)
    }
    for(let i=0;i<80;i++)step()
    assert.ok(pedal==='Throttle'?p.speed>0:p.speed<0)
    buttons.add('FootBrake')
    for(let i=0;i<140;i++)step()
    assert.equal(p.speed,0)
  }
})

test('pulling the stick down brakes, reverses and steers, pushing up drives off again',()=>{
  const p=new Player(flat),t=new Thumb()
  p.drive=p.sport=true;p.speed=12
  t.down(1,0,0)
  const step=(n:number)=>{
    for(let i=0;i<n;i++){
      const {f,s}=t.drive(still,false,p.speed,true,p.side)
      p.tick(.01,f,s,false,false,false)
    }
  }
  t.move(1,0,60,60);step(400)
  assert.ok(p.speed<-1,`reverses, speed ${p.speed}`)
  t.move(1,50,35,60)
  const turning=t.drive(still,false,p.speed,true)
  assert.ok(turning.f===-1&&turning.s>0,'a wide swing keeps reverse')
  t.move(1,0,-60,60);step(400)
  assert.ok(p.speed>1,`drives off, speed ${p.speed}`)
  t.move(1,0,60,60);t.up(1)
  assert.deepEqual(t.drive(still,false,0,true),still,'lifting coasts')
  t.down(2,0,0)
  assert.equal(t.drive(still,false,0,true).f,1,'the next touch is gas again')
})
test('a steering thumb that sags below the centre keeps the gas',()=>{
  for(const [dx,dy] of [[0,20],[40,40],[-60,60],[60,30]])
    assert.equal(thumb(dx,dy).drive(still,false,15,true).f,1,`${dx},${dy}`)
  assert.equal(thumb(0,60).drive(still,true,15,true).f,1,'held nitro wins')
  const slow=thumb(0,35).drive(still,false,0).f
  assert.ok(slow<0&&slow>-1,'parking reverses gently')
})

test('the same joystick touch can back the car away from a tree after impact',()=>{
  const p=new Player(flat),t=new Thumb()
  p.drive=true
  p.obstacle=(x,z,r)=>Math.hypot(x,z+7)<r+.25
  t.down(1,0,0)
  const hold=(y:number)=>{
    t.move(1,0,y,60)
    for(let i=0;i<200;i++){
      const {f,s}=t.drive(still,false,p.speed,p.sport,p.side)
      p.tick(.01,f,s,false,false,false)
    }
  }
  hold(-60)
  assert.ok(p.z<0&&p.z>-7&&p.speed===0,'the trunk stops the car')
  const stopped=p.z
  hold(60)
  assert.ok(p.speed<-1&&p.z>stopped+2,'reverses clear without lifting')
})
