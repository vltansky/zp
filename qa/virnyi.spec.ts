import assert from 'node:assert/strict'
import {test} from 'node:test'
import {surveyWorld} from './surveyWorld.ts'
import {metal17a,virnyiWidth} from '../src/quarter12.ts'
import {bar,booths,cellar,drop,end,farBooths,passage,stoolOffset,stools} from '../src/virnyiPlan.ts'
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
  assert.equal(bar.d,(cellar.back+passage.start)/2)
  assert.equal(bar.x,(cellar.left+cellar.right)/2)
  assert.ok(blocked(-4.4,8))
  assert.ok(blocked(-9.6,7.6))
  for(const x of booths)assert.ok(blocked(x,5))
  for(const x of farBooths)assert.ok(blocked(x,11.5))
  for(const x of stools)for(const side of [-1,1])assert.ok(blocked(x,bar.d+side*stoolOffset))

  // Walk a complete loop, including the old solid area behind the counter.
  for(let i=0;i<=86;i++)for(const d of [6.2,9.86]){
    const s=-i*.1
    if(s> -1.5&&d<7)continue // stair partition
    assert.ok(!blocked(s,d),'aisle '+[s,d])
    assert.equal(w.ground(...at(s,d)),y)
  }
  for(let i=0;i<=30;i++)for(const s of [-8.6,0])
    assert.ok(!blocked(s,6.86+i*.1),'end '+[s,i])
  for(let i=0;i<=41;i++){
    const d=6.2-i*.1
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
  for(const [s,d] of [[0,9.86],[-8.6,9.86],[-8.6,6.2],[-6.53,6.2],[-6.53,2.1],
    [-2,2.1],[-6.53,2.1],[-6.53,6.2],[-1.38,6.2],[-1.38,7.6],[0,7.6]]){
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
