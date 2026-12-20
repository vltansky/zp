import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Player,jumpFeel,jumpSpeed} from '../src/motion.ts'
import {landingDip} from '../src/followCamera.ts'
import {bindings} from '../src/pauseMenu.ts'
import type {World} from '../src/geography.ts'

// Flat open ground at y=0 away from the subway mouths, so only the jump
// logic in Player.tick decides the height.
const flat={ground:()=>0,crossingAt:()=>undefined,wall:()=>false,wet:()=>false,pierStep:()=>false,
  street:()=>({d:99}),near:()=>({}),height:()=>0} as unknown as World
const dt=.01

function walker(){
  const p=new Player(flat)
  p.place({id:'test',name:'test',p:[0,0],target:[0,-1]} as never)
  return p
}
// Runs `seconds` of ticks with the jump input held or released and returns the peak height.
function run(p:Player,seconds:number,held:boolean){
  let peak=p.y
  for(let t=0;t<seconds;t+=dt){p.tick(dt,0,0,false,held,false);peak=Math.max(peak,p.y)}
  return peak
}

// Height of one ground jump with the key held through the rise.
function full(){
  const p=walker()
  return run(p,1.5,true)
}

test('a held jump reaches the full height, a tap stays short',()=>{
  const once=full()
  // The apex float adds a little over the ballistic height.
  assert.ok(once>jumpSpeed**2/2/9.81&&once<jumpSpeed**2/2/9.81+.06,'full jump height '+once)
  const tap=walker()
  run(tap,.02,true)
  const short=run(tap,1.5,false)
  assert.ok(short<once*.5&&short>.15,'tapped jump height '+short)
  assert.equal(tap.y,0)
})

test('a second press in the air jumps once more, a third does not',()=>{
  const once=full()
  const p=walker()
  run(p,.33,true);run(p,.05,false)
  run(p,.05,true)
  const peak=run(p,.7,true)
  run(p,.05,false);run(p,.05,true)
  const after=run(p,2,false)
  assert.ok(peak>once*1.8&&peak<once*2.1,'double jump height '+peak)
  assert.ok(after<=peak,'third press adds nothing')
  assert.equal(p.y,0,'lands back on the ground')
})

test('the fall is heavier than the rise',()=>{
  const p=walker()
  let up=0,down=0
  run(p,.02,true)
  for(let t=0;t<3&&!(t>0&&p.y===0);t+=dt){
    p.tick(dt,0,0,false,true,false)
    if(p.vertical>0)up+=dt;else if(p.y>0)down+=dt
  }
  assert.ok(down<up,'fall '+down+' rise '+up)
})

test('the air jump turns the body to the stick at once',()=>{
  const p=walker()
  for(let t=0;t<.3;t+=dt)p.tick(dt,1,0,true,t<.25,false)
  const before=p.speed
  for(let t=0;t<.05;t+=dt)p.tick(dt,0,1,true,true,false)
  assert.ok(before>3,'running forward '+before)
  assert.ok(Math.abs(p.speed)<.01&&p.side>4,'redirected '+p.speed+' '+p.side)
})

test('air control is softer than on the ground',()=>{
  const ground=walker(),air=walker()
  ground.tick(dt,1,0,false,false,false)
  air.y=2
  air.tick(dt,1,0,false,false,false)
  assert.ok(air.speed<ground.speed*.5,'air '+air.speed+' ground '+ground.speed)
})

// Ground that drops away 1 m past z<-1, a kerb to walk off.
function ledge(){
  const world={...flat,ground:(_x:number,z:number)=>z<-1?-1:0} as unknown as World
  const p=new Player(world)
  p.place({id:'test',name:'test',p:[0,0],target:[0,-1]} as never)
  return p
}

test('coyote time keeps the ground jump just after walking off a ledge',()=>{
  const p=ledge()
  while(p.z>-1.02)p.tick(dt,1,0,false,false,false)
  for(let t=0;t<jumpFeel.coyote*.5;t+=dt)p.tick(dt,1,0,false,false,false)
  assert.ok(p.y<0,'already over the drop '+p.y)
  p.tick(dt,1,0,false,true,false)
  assert.equal(p.vertical>0,true,'late press still jumps')
  assert.equal(p.airJump,true,'and keeps the air jump')
})

test('a press just before landing is buffered into a jump',()=>{
  const p=walker()
  run(p,.02,true);run(p,.1,false);run(p,.02,true)
  assert.equal(p.airJump,false,'air jump spent')
  let t=0
  for(;t<3&&!(p.vertical<0&&p.y<.12);t+=dt)p.tick(dt,0,0,false,false,false)
  run(p,.02,true)
  let jumped=false,landed=false
  for(t=0;t<.3;t+=dt){p.tick(dt,0,0,false,false,false);if(p.y===0)landed=true;if(landed&&p.vertical>0)jumped=true}
  assert.ok(landed&&jumped,'hops off the landing')
  const late=walker()
  run(late,.02,true);run(late,.1,false);run(late,.02,true)
  for(t=0;t<3&&!(late.vertical<0&&late.y<.6);t+=dt)late.tick(dt,0,0,false,false,false)
  run(late,.02,true)
  run(late,2,false)
  assert.equal(late.vertical,0,'an early press is dropped')
})

test('the landing dip sinks the eye and springs back',()=>{
  const dip=landingDip()
  let low=dip(4.5,1/60)
  for(let i=0;i<10;i++)low=Math.min(low,dip(0,1/60))
  assert.ok(low<-.025&&low>-.08,'dip '+low)
  let y=low
  for(let i=0;i<40;i++)y=dip(0,1/60)
  assert.ok(Math.abs(y)<.002,'recovered '+y)
})

test('holding the key hops on the ground but never spends the air jump',()=>{
  const p=walker()
  run(p,.3,true)
  assert.ok(p.y>0&&p.airJump,'held key leaves the air jump unused')
  run(p,.05,false);run(p,.05,true)
  assert.equal(p.airJump,false)
})

test('the air jump resets on landing',()=>{
  const p=walker()
  run(p,.05,true);run(p,.2,false);run(p,.05,true);run(p,2,false)
  assert.equal(p.y,0)
  assert.equal(p.airJump,true)
  run(p,.05,true);run(p,.2,false);run(p,.05,true)
  assert.equal(p.airJump,false,'second airtime gets its own air jump')
})

test('the jump key in the car stays a handbrake',()=>{
  const p=walker()
  p.drive=true
  run(p,.05,true);run(p,.05,false);run(p,.05,true)
  assert.equal(p.y,0)
  assert.equal(p.vertical,0)
})

test('the controls reference mentions the air jump for keyboard and pad',()=>{
  const rows=Object.fromEntries(bindings.map(([name,list])=>[name,Object.fromEntries(list)]))
  assert.match(rows['Рух']['Пробіл'],/у повітрі ще раз/)
  assert.match(rows['Геймпад']['A · L3'],/у повітрі ще раз/)
})
