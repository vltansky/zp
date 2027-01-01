import test from 'node:test'
import assert from 'node:assert/strict'
import {GamepadInput,connectedPad,focusStep,padMode,radial,topLayer,response,stickDeadzone,trigger,triggerDeadzone,withPad,type PadState} from '../src/gamepad.ts'
import {dismiss} from '../src/padMenu.ts'
import {keyDrive,steer,stick} from '../src/joystick.ts'
import {Player} from '../src/motion.ts'
import type {World} from '../src/geography.ts'

const near=(a:number,b:number,e=1e-9)=>Math.abs(a-b)<e
type Hold={axes?:number[];press?:number[];values?:Record<number,number>;mapping?:string;buttons?:number}
const pad=({axes=[0,0,0,0],press=[],values={},mapping='standard',buttons=17}:Hold={}):PadState=>({
  axes,mapping,connected:true,
  buttons:Array.from({length:buttons},(_,i)=>{
    const value=values[i]??(press.includes(i)?1:0)
    return {pressed:press.includes(i)||value>.5,value}
  })
})
const rest=pad()
const dt=1/60
// Holds the same pad for several frames and returns every frame.
const hold=(g:GamepadInput,state:PadState,frames:number,mode:'play'|'menu'|'off'='play',drive=false)=>
  Array.from({length:frames},()=>g.poll(state,dt,mode,drive))

test('a missing, empty or throwing Gamepad API reports no pad',()=>{
  assert.equal(connectedPad(undefined),undefined)
  assert.equal(connectedPad({}),undefined,'old Safari has no getGamepads')
  assert.equal(connectedPad({getGamepads:()=>{throw new DOMException('blocked','SecurityError')}}),undefined,'a permissions policy throws')
  assert.equal(connectedPad({getGamepads:()=>[null,null,null,null]}),undefined)
  assert.equal(connectedPad({getGamepads:()=>[{...rest,connected:false}]}),undefined,'a stale slot is skipped')
  const generic=pad({mapping:''})
  assert.equal(connectedPad({getGamepads:()=>[null,generic]}),generic,'a generic joystick still counts')
  assert.equal(connectedPad({getGamepads:()=>[generic,rest]}),rest,'a standard pad wins over a generic one')
})
test('the round deadzone holds still and rescales travel past it',()=>{
  assert.deepEqual(radial(0,0),[0,0])
  assert.deepEqual(radial(.1,-.1),[0,0],'drift inside the circle is zero')
  assert.deepEqual(radial(stickDeadzone,0),[0,0])
  const edge=radial(stickDeadzone+.01,0)
  assert.ok(edge[0]>0&&edge[0]<.02,'motion starts near zero, not at the deadzone value')
  const half=radial(0,-.5)
  assert.ok(near(half[1],-(.5-stickDeadzone)/(1-stickDeadzone))&&half[0]===0)
  const corner=radial(1,1)
  assert.ok(near(Math.hypot(...corner),1)&&near(corner[0],corner[1]),'a square gate corner clamps to the rim')
  assert.deepEqual(radial(Number.NaN,0),[0,0])
  assert.equal(trigger(0),0);assert.equal(trigger(triggerDeadzone),0)
  assert.ok(trigger(.1)>0&&trigger(.1)<.06);assert.equal(trigger(1),1)
})
test('the steering curve is fine near centre, monotonic and reaches full lock',()=>{
  assert.equal(response(0,1.7),0)
  assert.ok(near(response(1,1.7),1)&&near(response(-1,1.7),-1))
  assert.ok(response(.3,1.7)<.3*.5,'a small lean turns gently')
  let prior=-Infinity
  for(let v=-1;v<=1;v+=.05){const r=response(v,1.7);assert.ok(r>=prior);prior=r}
})
test('no pad, or a pad at rest, leaves keys and touch untouched',()=>{
  const g=new GamepadInput()
  const none=g.poll(undefined,dt,'play',true)
  assert.deepEqual(none,{drive:{f:0,s:0,fast:false},lift:0,brake:false,rear:false,look:[0,0],actions:[],nav:[]})
  for(const drive of [false,true]){
    const idle=g.poll(rest,dt,'play',drive)
    assert.equal(idle,none,'a resting pad returns the same idle frame')
    for(const keys of [new Set<string>(),new Set(['KeyW','KeyA']),new Set(['ArrowDown','ShiftLeft'])]){
      const base=steer(keyDrive(keys),stick(10,-30,60))
      assert.equal(withPad(base,idle.drive),base,'the keyboard and touch result passes through as the same object')
    }
  }
  const drift=pad({axes:[.08,-.1,.12,.05],values:{6:.03,7:.04}})
  assert.equal(g.poll(drift,dt,'play',true),none,'stick drift and resting triggers do not move the car')
})
test('triggers drive, the left stick steers with a curve, the D-pad adds full lock',()=>{
  const g=new GamepadInput()
  const gas=g.poll(pad({values:{7:1}}),dt,'play',true).drive
  assert.deepEqual(gas,{f:1,s:0,fast:false})
  const partial=g.poll(pad({values:{7:.5}}),dt,'play',true).drive.f
  assert.ok(near(partial,(.5-triggerDeadzone)/(1-triggerDeadzone)),'throttle is analog')
  assert.equal(g.poll(pad({values:{6:1}}),dt,'play',true).drive.f,-1,'LT brakes and reverses')
  assert.equal(g.poll(pad({values:{6:1,7:1}}),dt,'play',true).drive.f,0,'both pedals cancel')
  const lean=g.poll(pad({axes:[.5,0,0,0],values:{7:1}}),dt,'play',true).drive
  const linear=(.5-stickDeadzone)/(1-stickDeadzone)
  assert.ok(lean.s>0&&lean.s<linear,'half stick steers less than half lock')
  assert.ok(near(g.poll(pad({axes:[-1,0,0,0]}),dt,'play',true).drive.s,-1))
  assert.equal(g.poll(pad({press:[14]}),dt,'play',true).drive.s,-1,'D-pad left')
  assert.equal(g.poll(pad({press:[15],axes:[1,0,0,0]}),dt,'play',true).drive.s,1,'stick and D-pad clamp')
})
test('without triggers the stick and D-pad throttle, but a steering lean never creeps',()=>{
  const g=new GamepadInput()
  assert.equal(g.poll(pad({press:[12]}),dt,'play',true).drive.f,1,'D-pad up')
  assert.equal(g.poll(pad({press:[13]}),dt,'play',true).drive.f,-1,'D-pad down')
  assert.equal(g.poll(pad({axes:[0,-1,0,0]}),dt,'play',true).drive.f,1,'stick up')
  assert.equal(g.poll(pad({axes:[0,1,0,0]}),dt,'play',true).drive.f,-1,'stick down')
  assert.equal(g.poll(pad({axes:[.9,-.3,0,0]}),dt,'play',true).drive.f,0,'a diagonal turn on a standard pad does not accelerate')
  assert.equal(g.poll(pad({axes:[0,-1,0,0],values:{6:1}}),dt,'play',true).drive.f,-1,'used triggers take over from the stick')
  const twoAxis=pad({mapping:'',buttons:4,axes:[0,-.6]})
  const f=g.poll(twoAxis,dt,'play',true).drive.f
  assert.ok(near(f,(.6-stickDeadzone)/(1-stickDeadzone)),'a 2-axis joystick has analog throttle')
  assert.ok(g.poll(pad({mapping:'',buttons:4,axes:[-1,0]}),dt,'play',true).drive.s<0,'and steers')
})
test('handbrake on RB or B, rear view on LB, horn on L3 while driving',()=>{
  const g=new GamepadInput()
  for(const b of [5,1]){
    const frame=g.poll(pad({press:[b]}),dt,'play',true)
    assert.ok(frame.brake&&!frame.actions.includes('ride'),'button '+b)
    g.poll(rest,dt,'play',true)
  }
  assert.ok(g.poll(pad({press:[4]}),dt,'play',true).rear,'LB')
  assert.ok(g.poll(pad({press:[4]}),dt,'play',true).rear,'held')
  assert.equal(g.poll(rest,dt,'play',true).rear,false,'released')
  assert.equal(g.poll(pad({press:[11]}),dt,'play',true).rear,false,'R3 no longer looks back')
  g.poll(rest,dt,'play',true)
  assert.deepEqual(g.poll(pad({press:[10]}),dt,'play',true).actions,['horn'])
  assert.deepEqual(g.poll(pad({press:[10]}),dt,'play',true).actions,[],'a held horn button honks once')
  g.poll(rest,dt,'play',false)
  assert.equal(g.poll(pad({press:[4]}),dt,'play',false).rear,false,'no rear view on foot')
})
test('R3 asks for a change request once per press, on foot and in the car',()=>{
  for(const drive of [false,true]){
    const g=new GamepadInput()
    const frames=hold(g,pad({press:[11]}),20,'play',drive)
    assert.deepEqual(frames[0].actions,['request'],drive?'car':'foot')
    assert.ok(frames.slice(1).every(f=>!f.actions.length),'a held R3 opens it once')
    assert.ok(frames.every(f=>!f.rear&&!f.brake&&!f.drive.fast),'R3 does nothing else')
    g.poll(rest,dt,'play',drive)
    assert.deepEqual(g.poll(pad({press:[11]}),dt,'play',drive).actions,['request'],'released and pressed again')
  }
})
test('the change request: R3 opens it, then A or R3 sends and B cancels without leaking into play',()=>{
  const g=new GamepadInput()
  // R3 opens in play; the next frames are the panel, a menu layer, while R3 is still held.
  assert.deepEqual(g.poll(pad({press:[11]}),dt,'play',false).actions,['request'])
  assert.ok(hold(g,pad({press:[11]}),5,'menu').every(f=>!f.nav.length),'the held R3 does not send at once')
  g.poll(rest,dt,'menu',false)
  assert.deepEqual(g.poll(pad({press:[0]}),dt,'menu',false).nav,['confirm'],'A sends')
  // A still held when the panel closes: no jump.
  assert.ok(hold(g,pad({press:[0]}),3,'play').every(f=>!f.brake),'the A that sent is not a jump')
  g.poll(rest,dt,'play',false)
  g.poll(pad({press:[11]}),dt,'play',false)
  g.poll(rest,dt,'menu',false)
  assert.deepEqual(g.poll(pad({press:[11]}),dt,'menu',false).nav,['request'],'R3 again sends')
  g.poll(rest,dt,'menu',false)
  assert.deepEqual(g.poll(pad({press:[1]}),dt,'menu',false).nav,['back'],'B cancels')
  assert.ok(hold(g,pad({press:[1]}),3,'play').every(f=>!f.actions.length),'the B that cancelled is not a bus call')
})
test('on foot the stick walks and strafes, A jumps, L3 runs until the stick rests',()=>{
  const g=new GamepadInput()
  const walk=g.poll(pad({axes:[.6,-.8,0,0]}),dt,'play',false).drive
  assert.ok(walk.f>0&&walk.s>0&&!walk.fast&&near(Math.hypot(walk.f,walk.s),1))
  assert.deepEqual(g.poll(pad({press:[12,14]}),dt,'play',false).drive,{f:1,s:-1,fast:false},'D-pad walks')
  assert.ok(g.poll(pad({press:[0]}),dt,'play',false).brake,'A jumps')
  g.poll(rest,dt,'play',false)
  assert.ok(g.poll(pad({press:[10],axes:[0,-1,0,0]}),dt,'play',false).drive.fast,'L3 click runs')
  assert.ok(g.poll(pad({axes:[0,-1,0,0]}),dt,'play',false).drive.fast,'the run continues after L3 lifts')
  g.poll(rest,dt,'play',false)
  assert.equal(g.poll(pad({axes:[0,-1,0,0]}),dt,'play',false).drive.fast,false,'a stop ends the run')
  const p=new Player({crossingAt:()=>undefined,street:()=>({edge:{r:{w:10}},d:0}),ground:()=>0,wall:()=>false,wet:()=>false,height:()=>0} as unknown as World)
  const {f,s,fast}=withPad(keyDrive(new Set()),g.poll(pad({axes:[0,-1,0,0]}),dt,'play',false).drive)
  for(let i=0;i<100;i++)p.tick(.01,f,s,fast,false,false)
  assert.ok(p.z<-1&&near(p.x,0,1e-6),'full stick walks straight ahead')
})
test('the right stick looks at a per-second rate with a smooth curve',()=>{
  const g=new GamepadInput()
  const full=g.poll(pad({axes:[0,0,1,0]}),.1,'play',false).look
  const half=g.poll(pad({axes:[0,0,1,0]}),.05,'play',false).look
  assert.ok(full[0]>0&&near(half[0],full[0]/2),'look scales with dt')
  const up=g.poll(pad({axes:[0,0,0,-1]}),.1,'play',true).look
  assert.ok(up[1]>0&&up[0]===0,'stick up looks up, like mouse up')
  const soft=g.poll(pad({axes:[0,0,.4,0]}),.1,'play',false).look[0]
  assert.ok(soft>0&&soft<full[0]*.3,'a small push turns slowly')
  assert.deepEqual(g.poll(pad({axes:[0,0,.1,.1]}),.1,'play',false).look,[0,0])
})
test('actions fire once per press and never repeat while held',()=>{
  const g=new GamepadInput()
  const map:[number,string,boolean][]=[[3,'mode',false],[3,'mode',true],[2,'chooser',false],[9,'pause',true],[8,'map',false],[1,'ride',false],[4,'smoke',false]]
  for(const [button,action,drive] of map){
    const frames=hold(g,pad({press:[button]}),30,'play',drive)
    assert.deepEqual(frames[0].actions,[action],action)
    assert.ok(frames.slice(1).every(f=>!f.actions.length),action+' held')
    hold(g,rest,2,'play',drive)
    assert.deepEqual(g.poll(pad({press:[button]}),dt,'play',drive).actions,[action],action+' again after release')
    g.poll(rest,dt,'play',drive)
  }
})
test('menus navigate with a delayed slow repeat and A, B, Start edges',()=>{
  const g=new GamepadInput()
  const down=hold(g,pad({press:[13]}),60,'menu').map(f=>f.nav.filter(n=>n==='down').length)
  const total=down.reduce((a,b)=>a+b,0)
  assert.equal(down[0],1,'the first press moves at once')
  assert.ok(down.slice(1,20).every(n=>n===0),'no repeat before the initial delay')
  assert.ok(total>=4&&total<=6,'one second of hold moves a few items, not sixty: '+total)
  hold(g,rest,1,'menu')
  assert.deepEqual(g.poll(pad({axes:[0,-.9,0,0]}),dt,'menu',false).nav,['up'],'the left stick navigates')
  assert.deepEqual(g.poll(pad({axes:[.9,-.2,0,0]}),dt,'menu',false).nav,['right'],'the dominant axis wins')
  assert.deepEqual(g.poll(pad({axes:[.3,.3,0,0]}),dt,'menu',false).nav,[],'a light lean does not navigate')
  for(const [button,nav] of [[0,'confirm'],[1,'back'],[9,'pause'],[8,'map'],[2,'chooser'],[11,'request']] as const){
    const frames=hold(g,pad({press:[button]}),20,'menu')
    assert.deepEqual(frames[0].nav,[nav]);assert.ok(frames.slice(1).every(f=>!f.nav.length),nav+' held')
    g.poll(rest,dt,'menu',false)
  }
  const play=g.poll(pad({axes:[0,-1,1,0],values:{7:1}}),dt,'menu',true)
  assert.deepEqual([play.drive,play.look,play.brake,play.actions],[{f:0,s:0,fast:false},[0,0],false,[]],'a menu never moves the player')
  assert.equal(focusStep(3,2,1),0);assert.equal(focusStep(3,0,-1),2)
  assert.equal(focusStep(3,-1,1),0);assert.equal(focusStep(3,-1,-1),2);assert.equal(focusStep(0,0,1),-1)
})
test('a button that closed a menu stays inert until released',()=>{
  const g=new GamepadInput()
  assert.deepEqual(g.poll(pad({press:[0]}),dt,'menu',false).nav,['confirm'])
  const after=hold(g,pad({press:[0]}),5,'play',false)
  assert.ok(after.every(f=>!f.brake),'A that pressed Play does not jump')
  assert.ok(!g.poll(rest,dt,'play',false).brake)
  assert.ok(g.poll(pad({press:[0]}),dt,'play',false).brake,'a fresh press jumps')
  g.poll(pad({press:[1]}),dt,'menu',true)
  assert.ok(!g.poll(pad({press:[1]}),dt,'play',true).brake,'B that closed the map is no handbrake')
  g.poll(pad({values:{7:1}}),dt,'menu',true)
  assert.equal(g.poll(pad({values:{7:1}}),dt,'play',true).drive.f,0,'a trigger held through a menu waits for release')
})
test('a hidden or unfocused page ignores the pad and needs fresh presses after',()=>{
  const g=new GamepadInput()
  const off=hold(g,pad({press:[3,0],axes:[0,-1,1,0],values:{7:1}}),10,'off',true)
  assert.ok(off.every(f=>!f.actions.length&&!f.nav.length&&!f.brake&&!f.drive.f&&!f.look[0]))
  const back=g.poll(pad({press:[3,0],axes:[0,-1,0,0]}),dt,'play',false)
  assert.deepEqual(back.actions,[],'Y held while hidden does not leave the car on return')
  assert.ok(!back.brake&&back.drive.f>0,'sticks resume, held buttons wait')
})
test('a disconnect clears every held button, run and repeat',()=>{
  const g=new GamepadInput()
  g.poll(pad({press:[10],axes:[0,-1,0,0]}),dt,'play',false)
  assert.ok(g.poll(pad({axes:[0,-1,0,0]}),dt,'play',false).drive.fast)
  const gone=g.poll(undefined,dt,'play',false)
  assert.deepEqual([gone.drive,gone.brake,gone.look],[{f:0,s:0,fast:false},false,[0,0]])
  assert.equal(g.poll(pad({axes:[0,-1,0,0]}),dt,'play',false).drive.fast,false,'reconnecting does not resume the run')
  hold(g,pad({press:[13]}),10,'menu');g.reset()
  assert.deepEqual(g.poll(pad({press:[13]}),dt,'menu',false).nav,['down'],'reset forgets the held direction')
  hold(g,pad({press:[3]}),2,'play',true);g.reset()
  assert.deepEqual(g.poll(pad({press:[3]}),dt,'play',true).actions,['mode'],'a new pad starts with fresh edges')
})
test('keys, touch and the pad add up within the key range',()=>{
  const g=new GamepadInput()
  const keys=steer(keyDrive(new Set(['KeyW'])),stick(0,0,60))
  const both=withPad(keys,g.poll(pad({values:{7:1},axes:[-1,0,0,0]}),dt,'play',true).drive)
  assert.deepEqual(both,{f:1,s:-1,fast:false})
  const fight=withPad(steer(keyDrive(new Set(['KeyS','KeyD'])),stick(0,0,60)),g.poll(pad({values:{7:1},axes:[-1,0,0,0]}),dt,'play',true).drive)
  assert.ok(near(fight.f,0)&&near(fight.s,0),'opposite inputs cancel instead of one winning')
  const run=withPad(keyDrive(new Set(['ShiftLeft'])),g.poll(pad({axes:[0,-1,0,0]}),dt,'play',false).drive)
  assert.ok(run.fast&&near(run.f,1),'Shift still runs with the stick')
})
test('chat, any open dialog and pause hold the pad in menu mode',()=>{
  const play={hidden:false,focused:true,loading:false,layer:false,paused:false}
  assert.equal(padMode(play),'play','a focused top-level page plays')
  assert.equal(padMode({...play,layer:true}),'menu','writing a chat message or an open dialog navigates only')
  assert.equal(padMode({...play,paused:true}),'menu','the change request pauses without a known menu')
  for(const off of [{hidden:true},{focused:false},{loading:true}])
    assert.equal(padMode({...play,layer:true,paused:true,...off}),'off')
  const g=new GamepadInput()
  const chat=g.poll(pad({axes:[1,-1,1,1],press:[0,3,7,5]}),dt,padMode({...play,layer:true}),true)
  assert.deepEqual([chat.drive,chat.look,chat.brake,chat.actions],[{f:0,s:0,fast:false},[0,0],false,[]],'sticks, triggers and buttons never reach the player')
  assert.ok(!chat.nav.includes('back'))
  assert.ok(g.poll(pad({press:[1]}),dt,'menu',true).nav.includes('back'),'B leaves the chat or a dialog')
  assert.equal(g.poll(pad({press:[1]}),dt,'play',true).brake,false,'the B that closed it is no handbrake')
})
test('a dialog opened above the menu or settings takes the pad first',()=>{
  const menu={},places={},settings={},request={}
  const stack=[settings,places,menu]
  assert.equal(topLayer([],stack),undefined)
  assert.equal(topLayer([menu],stack),menu)
  assert.equal(topLayer([menu,settings],stack),settings)
  assert.equal(topLayer([menu,request],stack),request,'the change request opened from the menu')
  assert.equal(topLayer([settings,request],stack),request)
  assert.equal(topLayer([request],stack),request,'I during play')
})
test('B closes a dialog through its own cancel handler',()=>{
  class Dialog extends EventTarget{closed=0;close(){this.closed++}}
  const plain=new Dialog()
  dismiss(plain)
  assert.equal(plain.closed,1,'a dialog without a handler closes like Escape')
  const own=new Dialog()
  let restored=false
  own.addEventListener('cancel',e=>{e.preventDefault();restored=true;own.closed++})
  dismiss(own)
  assert.ok(restored,'the handler that restores pause runs');assert.equal(own.closed,1,'and closes it once')
})

test('a generic pad with an uncentred trigger axis cannot continuously orbit the car',()=>{
  const input=new GamepadInput()
  const frame=(x:number,y=0)=>input.poll(pad({axes:[0,-1,x,y],mapping:''}),.05,'play',true)
  for(let i=0;i<120;i++){
    const {drive,look}=frame(-1)
    assert.deepEqual(look,[0,0])
    assert.equal(drive.f,1)
  }
  assert.deepEqual(frame(0,-1).look,[0,0])
  assert.deepEqual(frame(.02).look,[0,0])
  assert.ok(frame(.8).look[0]>0)
  input.reset()
  assert.deepEqual(frame(-1).look,[0,0])
})
