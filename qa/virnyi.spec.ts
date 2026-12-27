import assert from 'node:assert/strict'
import {test} from 'node:test'
import {surveyWorld} from './surveyWorld.ts'
import {metal17a,virnyiWidth} from '../src/quarter12.ts'
import {drop,end} from '../src/virnyiPlan.ts'
import {Player} from '../src/motion.ts'
import type {Point} from '../src/types.ts'

test('Вірний has its own descent beside the raised OVAL entrance',()=>{
  const w=surveyWorld.world,b=w.city.buildings.find(b=>b.id===metal17a)!
  const [[a,c],[p,q]]=b.p,len=Math.hypot(a-p,c-q),u=(a-p)/len,v=(c-q)/len
  const at=(s:number,d:number):Point=>[a+u*(s-virnyiWidth/2)+d*v,c+v*(s-virnyiWidth/2)-d*u]
  const blocked=(s:number,d:number,r=.32)=>w.wall(...at(s,d),r,undefined,true)
  const sill=w.ground(...at(0,0)),room=w.rooms.get(b)!
  assert.ok(room.groundOpening)
  assert.ok(blocked(0,0,.8))
  assert.ok(blocked(.55,.05))
  let y=sill
  for(let i=-5;i<=76;i++){
    const d=.1*i
    assert.ok(!blocked(0,d),'flight '+d)
    const h=w.ground(...at(0,d),y)
    assert.ok(y>=h-.001&&y-h<.07)
    if(d>=0)assert.ok(room.ceiling(...at(0,d),h)!>h+2)
    y=h
  }
  assert.ok(Math.abs(sill-drop-y)<.001)
  assert.ok(blocked(-.75,end-.4))
  for(let i=0;i<90;i++){
    assert.ok(!blocked(-i*.1,7.6),'aisle '+i)
    assert.equal(w.ground(...at(-i*.1,7.6)),y)
  }
  assert.ok(blocked(-1.68,8.63))
  assert.ok(blocked(-4,9.2))
  assert.ok(blocked(-5.25,5))
  assert.ok(blocked(-9.6,7.6))

  // Follow the narrow decorated passage, then turn behind the booths.
  for(let i=0;i<=55;i++){
    const d=7.6-i*.1
    assert.ok(!blocked(-6.53,d),'passage '+d)
    assert.equal(w.ground(...at(-6.53,d)),y)
  }
  for(let i=0;i<51;i++)assert.ok(!blocked(-6.53+i*.1,2.1),'lounge '+i)
  for(const [s,d] of [[-7.2,3.2],[-5.9,3.2],[-8.6,1.3],[-3.62,1],[-4,5.7],[-6.53,.25]])
    assert.ok(blocked(s,d),String([s,d]))

  const player=new Player(w)
  const origin=at(0,-.93),goal=at(0,7.6)
  player.place({...w.city.places[0],p:origin,target:goal})
  const walk=(direction:number)=>{
    for(let i=0;i<275;i++)player.tick(1/60,direction,0,false,false,false)
    for(let i=0;i<60;i++)player.tick(1/60,0,0,false,false,false)
  }
  walk(1)
  assert.ok(Math.hypot(player.x-goal[0],player.z-goal[1])<.05)
  assert.ok(Math.abs(player.y-y)<.01)
  const heading=player.yaw
  for(const [s,d] of [[-6.53,7.6],[-6.53,2.1],[-2,2.1],[-6.53,2.1],[-6.53,7.6],[0,7.6]]){
    const [x,z]=at(s,d)
    player.yaw=Math.atan2(x-player.x,player.z-z)
    for(let i=0;i<300&&Math.hypot(x-player.x,z-player.z)>.12;i++)
      player.tick(1/60,1,0,false,false,false)
    for(let i=0;i<60;i++)player.tick(1/60,0,0,false,false,false)
    assert.ok(Math.hypot(x-player.x,z-player.z)<.25,'turn at '+[s,d])
    assert.ok(Math.abs(player.y-y)<.01)
  }
  player.yaw=heading
  walk(-1)
  assert.ok(Math.hypot(player.x-origin[0],player.z-origin[1])<.05)
  assert.ok(Math.abs(player.y-w.ground(...origin))<.01)
})
