import {test} from 'node:test'
import assert from 'node:assert/strict'
import {KeyboardDrive} from '../src/keyboardDrive.ts'
import {Player} from '../src/motion.ts'
import type {World} from '../src/geography.ts'

function rig(speed=20){
  const player=new Player({crossingAt:()=>undefined,street:()=>({edge:{r:{w:10}},d:0}),
    ground:()=>0,wall:()=>false,wet:()=>false} as unknown as World)
  player.drive=player.sport=true
  player.speed=speed
  const input=new KeyboardDrive(),keys=new Set<string>()
  function edge(timeStamp:number,code:string,down:boolean){
    input.change(keys,{timeStamp,code},down)
    if(down)keys.add(code)
    else keys.delete(code)
  }
  return {player,input,keys,edge}
}

type Event=[number,string,boolean]
function replay(hz:number,events:Event[],seconds:number,speed=20){
  const {player:p,input,keys,edge}=rig(speed)
  let i=0
  for(let frame=1;frame<=Math.round(hz*seconds);frame++){
    const now=1000*frame/hz
    while(i<events.length&&events[i][0]<=now)edge(...events[i++])
    input.frame(p,keys,now,1/hz,(dt,f,s,fast,brake)=>{p.tick(dt,f,s,fast,brake,false)})
  }
  return p
}

test('an 80 ms highway correction turns consistently at different refresh rates and frame offsets',()=>{
  const angles=[]
  for(const hz of [30,60,120,144])for(let offset=0;offset<10;offset++){
    const start=200+100*offset/hz
    const p=replay(hz,[[0,'KeyW',true],[start,'KeyD',true],[start+80,'KeyD',false]],1,30)
    angles.push(p.yaw)
  }
  assert.ok(Math.min(...angles)>.015&&Math.max(...angles)<.023)
  assert.ok(Math.max(...angles)/Math.min(...angles)<1.03)
})

test('subframe taps, overlapping aliases, brake and boost keep their exact durations',()=>{
  const {player,input,keys,edge}=rig()
  edge(3,'KeyA',true);edge(6,'ArrowLeft',true);edge(8,'KeyA',false)
  edge(9,'Space',true);edge(12,'ArrowLeft',false);edge(15,'Space',false)
  edge(18,'ShiftLeft',true);edge(23,'ShiftLeft',false)
  let turn=0,brake=0,boost=0,total=0
  const advance=(now:number)=>input.frame(player,keys,now,.02,(dt,f,s,fast,stop)=>{
    total+=dt;turn+=dt*s
    if(stop)brake+=dt
    if(fast)boost+=dt
  })
  advance(20)
  assert.ok(Math.abs(boost-.002)<1e-9)
  advance(40)
  assert.ok(Math.abs(turn+.009)<1e-9&&Math.abs(brake-.006)<1e-9)
  assert.ok(Math.abs(boost-.005)<1e-9&&Math.abs(total-.04)<1e-9)
})

test('old taps expire after a stall and losing focus discards pending input',()=>{
  const {player,input,keys,edge}=rig()
  edge(1,'KeyD',true);edge(5,'KeyD',false);edge(45,'ArrowUp',true)
  let elapsed=0
  input.frame(player,keys,300,.1,(dt,f,s)=>{elapsed+=dt;assert.equal(s,0);assert.equal(f,1)})
  assert.ok(Math.abs(elapsed-.1)<1e-9)
  edge(301,'Space',true)
  keys.clear();input.clear()
  input.frame(player,keys,320,.02,(_,f,s,fast,brake)=>assert.deepEqual([f,s,fast,brake],[0,0,false,false]))
})

test('digital steering holds a powered slide, catches it and can transition both ways',()=>{
  for(const hz of [30,60,144])for(const sign of [1,-1]){
    const [into,out]=sign===1?['KeyD','KeyA']:['KeyA','KeyD']
    const start:Event[]=[[0,'KeyW',true],[0,into,true],[0,'Space',true],[180,'Space',false]]
    const slide=replay(hz,start,1)
    assert.ok(-sign*slide.side>4&&-sign*slide.side<7.6&&slide.slip>.45)
    const reverse:Event[]=[...start,[730,into,false],[730,out,true]]
    const caught=replay(hz,[...reverse,[900,out,false]],1.5)
    assert.ok(Math.abs(caught.side)<.1&&caught.slip<.05&&caught.driftExits===1)
    assert.ok(caught.yaw*sign>.55)
    const transition=replay(hz,[...reverse,[1050,'Space',true],[1230,'Space',false]],2)
    assert.ok(transition.side*sign>3&&transition.slip>.4)
  }
})

test('six keyboard profiles vary turn-in but preserve countersteer, low speed precision and full lock',()=>{
  const turns:number[]=[],slides:number[]=[]
  for(let model=0;model<6;model++){
    const {player:p,input,keys}=rig()
    p.model=model;keys.add('KeyD')
    let steering=0
    const step=()=>input.frame(p,keys,0,.01,(_,f,s)=>{steering=s})
    step();turns.push(steering)
    for(let i=0;i<25;i++)step()
    assert.equal(steering,1)
    p.side=-8;p.slip=.65;step();slides.push(steering)
    p.side=8;step();assert.equal(steering,.56)
    p.speed=4;step();assert.equal(steering,1)
    p.speed=20;p.sport=false;step();assert.equal(steering,1)
  }
  assert.equal(new Set(turns).size,6)
  assert.equal(new Set(slides).size,6)
  assert.ok(turns[2]>turns[3]&&slides[0]>slides[1])
})
