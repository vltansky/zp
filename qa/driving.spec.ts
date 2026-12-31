import test from 'node:test'
import assert from 'node:assert/strict'
import {stick,steer} from '../src/joystick.ts'
import {Player} from '../src/motion.ts'
import {defaultModel} from '../src/handling.ts'
import type {World} from '../src/geography.ts'

function track(){
  const p=new Player({crossingAt:()=>undefined,street:()=>({edge:{r:{w:10}},d:0}),ground:()=>0,wall:()=>false,wet:()=>false} as unknown as World)
  p.drive=true
  p.speed=16
  return p
}
test('a new player starts in the ЗАЗ-1102 Таврія',()=>{
  assert.equal(defaultModel,2)
  assert.equal(track().model,2)
})
test('handbrake breaks rear grip and releasing it restores traction',()=>{
  const p=track()
  for(let i=0;i<40;i++)p.tick(.01,1,1,false,true,false)
  assert.ok(p.side< -2&&p.yaw>.35&&p.speed<16)
  for(let i=0;i<100;i++)p.tick(.01,0,0,false,false,false)
  assert.ok(Math.abs(p.side)<.1)
})
test('braking through zero delays reverse and a collision cancels lateral motion',()=>{
  const p=track()
  p.speed=.05
  for(let i=0;i<10;i++)p.tick(.01,-1,0,false,false,false)
  assert.equal(p.speed,0)
  for(let i=0;i<50;i++)p.tick(.01,-1,0,false,false,false)
  assert.ok(p.speed<0)
  p.side=2;p.obstacle=()=>true
  p.tick(.01,0,0,false,false,false)
  assert.equal(p.side,0)
  assert.equal(p.speed,0)
})
test('brake lights respond to pedals even at rest and stay off while coasting',()=>{
  const p=track()
  p.tick(.01,0,0,false,false,false)
  assert.equal(p.braking,false)
  p.tick(.01,-1,0,false,false,false)
  assert.equal(p.braking,true)
  p.speed=0
  p.tick(.01,0,0,false,true,false)
  assert.equal(p.braking,true)
  p.tick(.01,1,0,false,false,false)
  assert.equal(p.braking,false)
})
test('the gearbox holds a shift across a small speed fluctuation and resets on foot',()=>{
  const p=track()
  p.speed=0
  for(let i=0;i<190;i++)p.tick(.01,1,0,false,false,false)
  assert.equal(p.gear,2)
  p.speed=8.7
  p.tick(.01,0,0,false,false,false)
  assert.equal(p.gear,2)
  p.toggle()
  assert.equal(p.gear,1)
})
test('a rear-driven car keeps its grip on power like a front-driven one',()=>{
  const classic=track(),nine=track()
  classic.model=0;nine.model=1
  for(const p of [classic,nine])for(let i=0;i<70;i++)p.tick(.01,1,.95,false,false,false)
  assert.ok(Math.abs(Math.abs(classic.side)-Math.abs(nine.side))<.2)
  assert.ok(classic.slip<.01&&nine.slip<.01)
})
test('high speed steering respects wet grip and the weight comes forward on braking',()=>{
  const rain=track(),road=track()
  for(const p of [rain,road]){
    p.speed=27
    for(let i=0;i<40;i++)p.tick(.01,0,1,false,false,p===rain)
  }
  assert.ok(rain.yaw<road.yaw*.93)
  for(let i=0;i<20;i++)road.tick(.01,-1,0,false,false,false)
  assert.ok(road.dive<-.01)
})

test('different frame steps converge on the same bend',()=>{
  const turn=(hz:number)=>{
    const p=track()
    for(let i=0;i<hz;i++)p.tick(1/hz,1,.56,false,false,false)
    return p
  }
  const a=turn(60),b=turn(144)
  assert.ok(Math.abs(a.yaw-b.yaw)<.02)
  assert.ok(Math.hypot(a.x-b.x,a.z-b.z)<.35)
})

test('the foot brake leaves rubber on asphalt and coasting clears it',()=>{
  const p=track()
  p.tick(.02,-1,0,false,false,false)
  assert.ok(p.skid>.5)
  p.tick(.02,0,0,false,false,false)
  assert.equal(p.skid,0)
  p.speed=0
  p.tick(.02,-1,0,false,false,false)
  assert.equal(p.skid,0)
})

test('every playable car stops on uphill and downhill grades without sinking or reversing',()=>{
  for(const model of [0,1,2,3,4,5,6])for(const slope of [-.12,.12])for(const handbrake of [false,true]){
    const p=track()
    p.model=model
    p.world.ground=(x,z)=>.1*x-slope*z
    for(let i=0;i<180&&p.speed>0;i++){
      const previous=p.speed
      p.tick(1/60,handbrake?0:-1,0,false,handbrake,false)
      assert.ok(p.braking&&p.speed<previous&&p.speed>=0)
      assert.equal(p.y,p.world.ground(p.x,p.z))
    }
    assert.equal(p.speed,0)
  }
})

test('every car unwinds on release and changes direction promptly in a slalom',()=>{
  for(const model of [0,1,2,3,4,5,6])for(const hz of [30,60,120,144])for(const touch of [false,true]){
    const p=track()
    p.model=model;p.speed=10
    // Match Controls.frame substeps so a slow render cannot hide steering lag.
    const steps=hz*Math.ceil(100/hz)
    const run=(seconds:number,f:number,s:number)=>{
      const input=steer({f:touch?0:f,s:touch?0:s,fast:false},stick(touch?s*.75:0,touch?-f:0,1))
      let lag=0
      for(let i=0;i<Math.round(seconds*steps);i++){
        p.tick(1/steps,input.f,input.s,false,false,false)
        if(input.s*p.steer<0)lag+=1/steps
      }
      return lag
    }
    const label=JSON.stringify({model,hz,touch})
    run(.5,0,1)
    const bend=p.yaw
    assert.ok(bend>.30&&bend<.52,label)
    run(.5,0,0)
    assert.ok(p.yaw-bend<.070,label)
    run(.5,0,-1)
    for(const s of [1,-1,1])assert.ok(run(.5,0,s)<.065,label)
    run(.6,-1,0)
    assert.equal(p.speed,0,label)
    run(.5,-1,0)
    assert.ok(p.speed<0,label)
  }
})

test('a small opposite thumb correction settles without swinging past the requested angle',()=>{
  const p=track()
  p.speed=0
  for(let i=0;i<60;i++)p.tick(1/120,0,1,false,false,false)
  let minimum=0
  for(let i=0;i<120;i++){
    p.tick(1/120,0,-.05,false,false,false)
    minimum=Math.min(minimum,p.steer)
  }
  assert.ok(p.steer<0&&minimum>=p.steer-1e-6)
})

test('matching the current wheel angle cancels residual velocity before the next thumb movement',()=>{
  for(const model of [0,1,2,3,4,5,6])for(const hz of [30,60,120,144]){
    const p=track(),rest=track(),full=track()
    p.model=rest.model=full.model=model
    p.speed=rest.speed=full.speed=0
    // Each car has its own steering lock, so measure it at rest.
    for(let i=0;i<200;i++)full.tick(.01,0,1,false,false,false)
    p.tick(.05,0,1,false,false,false)
    rest.steer=p.steer
    const hold=p.steer/full.steer
    for(const s of [hold,hold-.02,0]){
      for(const car of [p,rest])car.tick(1/hz,0,s,false,false,false)
      assert.ok(Math.abs(p.steer-rest.steer)<1e-10,JSON.stringify({model,hz,s,actual:p.steer,expected:rest.steer}))
    }
  }
})

test('every car holds a stop on grades until the requested direction has enough torque',()=>{
  for(const model of [0,1,2,3,4,5,6])for(const wet of [false,true])for(const hz of [30,60,120]){
    for(const slope of [-.12,.12])for(const touch of [false,true]){
      const p=track(),up=Math.sign(slope),dt=1/(hz*Math.ceil(100/hz))
      p.model=model
      p.world.ground=(x,z)=>-slope*z
      const tick=(axis:number)=>{
        const {f}=steer({f:touch?0:axis,s:0,fast:false},stick(0,touch?-axis:0,1))
        p.tick(dt,f,0,false,false,wet)
      }
      const label=JSON.stringify({model,wet,hz,slope,touch})
      p.speed=10
      for(let i=0;i<2/dt&&p.speed>0;i++)tick(touch?-.8:-1)
      assert.equal(p.speed,0,label)
      const stop=p.z
      assert.ok(Math.abs(-stop-(wet?4.53:3.58))<.02,label)
      for(let i=0;i<3/dt;i++)tick(0)
      assert.equal(p.z,stop,label)
      if(touch){
        for(let i=0;i<.25/dt;i++)tick(.18*up)
        assert.equal(p.z,stop,label)
      }
      tick(up)
      assert.ok(p.speed*up>0,label)
    }
  }
})

test('only the requested direction change waits after braking to zero',()=>{
  for(const direction of [-1,1])for(const wet of [false,true])for(const hz of [30,60,120]){
    const dt=1/(hz*Math.ceil(100/hz))
    for(const axis of [.35,1]){
      const p=track()
      p.speed=.05*direction
      const tick=(sign:number)=>p.tick(dt,axis*direction*sign,0,false,false,wet)
      tick(-1)
      assert.equal(p.speed,0)
      tick(1)
      assert.ok(p.speed*direction>0)
      tick(-1)
      assert.equal(p.speed,0)
      for(let i=0;i<Math.floor(.17/dt);i++)tick(-1)
      assert.equal(p.speed,0)
      for(let i=0;i<Math.ceil(.03/dt);i++)tick(-1)
      assert.ok(p.speed*direction<0)
    }
  }
})

test('a moving car still coasts downhill and cannot roll back through zero uphill',()=>{
  const p=track()
  p.world.ground=(x,z)=>-.12*z
  p.speed=-1
  p.tick(.01,0,0,false,false,false)
  assert.ok(p.speed< -1)
  p.speed=.001
  p.tick(.01,0,0,false,false,false)
  assert.equal(p.speed,0)
})
test('off the road a car still reaches a brisk top speed below its paved one',()=>{
  const top=(w:number)=>{
    const p=new Player({crossingAt:()=>undefined,street:()=>({edge:{r:{w}},d:20}),ground:()=>0,wall:()=>false,wet:()=>false,near:()=>({})} as unknown as World)
    p.drive=true;p.speed=0
    for(let i=0;i<6000;i++)p.tick(.01,1,0,false,false,false)
    return p.speed
  }
  const rough=top(10),paved=top(60)
  assert.ok(rough>15&&rough<20,`off-road top ${rough}`)
  assert.ok(paved>rough*1.5,`paved top ${paved}`)
})

test('a short highway tap changes lane gently, lifting tightens a committed bend',()=>{
  const tap=track()
  tap.speed=30
  for(let i=0;i<53;i++)tap.tick(.01,1,i<8?1:0,false,false,false)
  assert.ok(tap.x>.22&&tap.x<.40)
  const bend=(f:number)=>{
    const p=track()
    p.speed=27
    for(let i=0;i<60;i++)p.tick(.01,f,1,false,false,false)
    return p
  }
  const power=bend(1),lift=bend(0)
  assert.ok(lift.yaw>power.yaw*1.10)
  assert.ok(power.skid>lift.skid&&lift.skid>0)
  assert.ok(bend(-.3).speed>bend(-1).speed+2)
})

test('a tapped handbrake sustains a powered slide and pays only on a clean exit',()=>{
  for(const sign of [-1,1])for(const hz of [100,144]){
    const p=track()
    p.speed=20
    const run=(t:number,s:number,brake=false)=>{
      for(let i=0;i<Math.round(t*hz);i++)p.tick(1/hz,1,s*sign,false,brake,false)
    }
    run(.22,1,true)
    run(.5,.75)
    assert.ok(p.side*sign< -3&&p.slip>.65)
    assert.equal(p.driftExits,0)
    run(.15,-.6)
    run(.6,0)
    assert.ok(Math.abs(p.side)<.1&&p.slip<.05)
    assert.equal(p.driftExits,1)
    run(.22,1,true)
    run(.5,.75)
    p.impactDelay=.2
    run(.7,0)
    assert.equal(p.driftExits,1)
  }
})

test('paved acceleration reaches 100 km/h in about six seconds without boost',()=>{
  const p=track()
  p.speed=0
  let ticks=0
  while(p.speed<100/3.6&&ticks<800){p.tick(.01,1,0,false,false,false);ticks++}
  assert.ok(ticks>=550&&ticks<650)
})

test('free driving accelerates and turns in quicker while preserving low-speed precision',()=>{
  const city=track(),sport=track()
  sport.sport=true
  city.speed=sport.speed=0
  for(const p of [city,sport]){
    for(let i=0;i<380;i++)p.tick(.01,1,0,false,false,false)
  }
  assert.ok(sport.speed>=100/3.6&&sport.speed>city.speed+5)
  for(const p of [city,sport]){
    p.speed=14
    for(let i=0;i<8;i++)p.tick(.01,0,1,false,false,false)
  }
  assert.ok(sport.yaw>city.yaw*1.25)
  for(let i=0;i<1800;i++)sport.tick(.01,1,0,false,false,false)
  assert.ok(sport.speed>40&&sport.speed<=42)
})

function bend(steer=1,throttle=1,wet=false,handbrake=false,hz=100,speed=22){
  const p=track()
  Object.assign(p,{sport:true,speed,gear:speed>26?4:3})
  for(let i=0;i<.6*hz;i++)p.tick(1/hz,throttle,steer,false,handbrake&&i<.2*hz,wet)
  return p
}
const angle=(p:Player)=>Math.atan2(-p.side,p.speed)*180/Math.PI

test('the Tavria tracks an ordinary corner, slides on the handbrake and catches on countersteer',()=>{
  const dry=angle(bend())
  assert.ok(dry<3)
  assert.ok(Math.abs(angle(bend(-1))+dry)<.01)
  assert.ok(Math.abs(angle(bend(.25)))<1)
  assert.ok(angle(bend(1,0))<5&&angle(bend(1,1,true))<5)
  const p=bend(1,1,false,true)
  assert.ok(angle(p)>10)
  for(let i=0;i<60;i++)p.tick(.01,1,i<12?-.55:0,false,false,false)
  assert.ok(Math.abs(angle(p))<1.5,`${angle(p)}`)
})

test('free driving keeps turn-in consistent across physics frequencies and short taps stay small',()=>{
  const a=bend(1,1,false,false,100),b=bend(1,1,false,false,150)
  assert.ok(Math.abs(angle(a)-angle(b))<.5&&Math.abs(a.speed-b.speed)<.1&&Math.abs(a.yaw-b.yaw)<.02)
  const tap=track()
  tap.sport=true;tap.speed=34;tap.gear=4
  for(let i=0;i<60;i++)tap.tick(.01,1,i<8?1:0,false,false,false)
  assert.ok(tap.yaw>0&&tap.yaw<.08&&Math.abs(angle(tap))<1)
})

test('five automatic gears engage in order, hold near thresholds and rev match on braking',()=>{
  const p=track()
  p.sport=true;p.speed=0
  const gears=[p.gear]
  for(let i=0;i<1400;i++){
    p.tick(.01,1,0,false,false,false)
    if(p.gear!==gears.at(-1))gears.push(p.gear)
  }
  assert.deepEqual(gears,[1,2,3,4,5])
  for(let i=0;i<80;i++){
    p.speed=i%2?37.5:38.5
    p.tick(.01,0,0,false,false,false)
    assert.equal(p.gear,5)
  }
  for(let i=0;i<400&&p.speed>0;i++){
    p.tick(.01,-1,0,false,false,false)
    if(p.gear!==gears.at(-1)){
      assert.ok(p.downshift&&p.shiftTime>0)
      gears.push(p.gear)
    }
  }
  assert.deepEqual(gears,[1,2,3,4,5,4,3,2,1])
  assert.equal(p.speed,0)
})

test('throttle holds a slide only after the handbrake starts it',()=>{
  const grip=bend(),drift=bend(1,1,false,true)
  for(const p of [grip,drift])for(let i=0;i<80;i++)p.tick(.01,1,1,false,false,false)
  assert.ok(angle(grip)<3&&grip.skid<.05)
  assert.ok(angle(drift)>10&&angle(drift)<25&&drift.skid>.5,`${angle(drift)}`)
  for(let i=0;i<100;i++)drift.tick(.01,0,0,false,false,false)
  assert.ok(Math.abs(angle(drift))<1&&drift.slip<.05)
})

test('reapplying throttle on exit kicks down once and holds the lower gear',()=>{
  const p=track()
  p.sport=true;p.speed=25;p.gear=4
  p.tick(.01,0,0,false,false,false)
  p.tick(.01,1,0,false,false,false)
  assert.ok(p.downshift&&p.gear===3)
  for(let i=0;i<30;i++)p.tick(.01,1,0,false,false,false)
  assert.ok(p.speed>26&&p.gear===3)
  for(let i=0;i<100;i++)p.tick(.01,1,0,false,false,false)
  assert.equal(p.gear,4)
})

test('a handbrake turn bites early at 60 km/h and settles on release',()=>{
  for(const hz of [60,100,120])for(const sign of [-1,1]){
    const p=track()
    p.sport=true;p.speed=60/3.6
    for(let i=0;i<hz/5;i++)p.tick(1/hz,0,sign,false,true,false)
    const angle=Math.atan2(-sign*p.side,p.speed)*180/Math.PI
    assert.ok(angle>6&&angle<7.5,`${hz} Hz: ${angle} degrees`)
    for(let i=0;i<hz;i++)p.tick(1/hz,0,0,false,false,false)
    assert.ok(Math.abs(p.side)<.05&&p.slip<.01)
  }
})

// Reference behaviour (GTA III-era source, carphysics2d): the handbrake locks
// the rear wheels only. It slows the car far less than the pedal, and a locked
// axle keeps swinging until the car has turned round.
test('the handbrake slows a straight car far less than the pedal',()=>{
  const stop=(throttle:number,brake:boolean)=>{
    const p=track()
    Object.assign(p,{sport:true,speed:60/3.6,gear:3})
    let t=0
    while(p.speed>.3&&t<8){p.tick(1/60,throttle,0,false,brake,false);t+=1/60}
    return t
  }
  const ratio=stop(0,true)/stop(-1,false)
  assert.ok(ratio>1.6&&ratio<3,`${ratio}`)
})

test('a held handbrake turns the car round without adding momentum',()=>{
  for(const model of [0,1,2,3,4,5,6])for(const wet of [false,true])for(const kmh of [60,80,100])for(const hz of [60,144]){
    const p=track()
    Object.assign(p,{model,sport:true,speed:kmh/3.6,gear:3})
    let before=p.speed
    for(let i=0;i<6*hz;i++){
      p.tick(1/hz,0,1,false,true,wet)
      const now=Math.hypot(p.speed,p.side)
      assert.ok(now<=before+1e-6,JSON.stringify({model,wet,kmh,hz,i,before,now}))
      before=now
    }
    const turned=p.yaw*180/Math.PI
    assert.ok(turned>135,JSON.stringify({model,wet,kmh,hz,turned}))
  }
})

test('a short handbrake tap at speed gives a slide that settles by itself',()=>{
  for(const model of [0,2])for(const kmh of [60,80,100]){
    const p=track()
    Object.assign(p,{model,sport:true,speed:kmh/3.6,gear:3})
    for(let i=0;i<24;i++)p.tick(1/60,0,1,false,true,false)
    const slide=Math.abs(angle(p))
    assert.ok(slide>15&&slide<35,JSON.stringify({model,kmh,slide}))
    for(let i=0;i<60;i++)p.tick(1/60,0,0,false,false,false)
    assert.ok(Math.abs(angle(p))<1,JSON.stringify({model,kmh,left:angle(p)}))
  }
})

// Reference behaviour (GTA V road cars): steering is limited to what the
// tyres hold, so a bend never slides or marks the road by itself. Only the
// handbrake breaks the rear away.
test('no car slides or marks the road in any bend without the handbrake',()=>{
  for(const model of [0,1,2,3,4,5,6])for(const sport of [true,false])for(const wet of [false,true])
    for(const speed of [8,11,17,22,30])for(const throttle of [0,1])for(const hz of [60,144]){
      const p=track()
      Object.assign(p,{model,sport,speed,gear:3})
      for(let i=0;i<2*hz;i++){
        p.tick(1/hz,throttle,1,false,false,wet)
        const label=JSON.stringify({model,sport,wet,speed,throttle,hz,i,angle:angle(p),skid:p.skid})
        assert.ok(Math.abs(angle(p))<5,label)
        assert.ok(p.slip<.01,label)
        if(sport)assert.ok(p.skid<.05,label)
      }
      if(sport)assert.ok(p.yaw>(wet?.5:.75),'still turns '+JSON.stringify({model,wet,speed,throttle,yaw:p.yaw}))
    }
})
