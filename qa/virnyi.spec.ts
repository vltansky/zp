import assert from 'node:assert/strict'
import {test} from 'node:test'
import {surveyWorld} from './surveyWorld.ts'
import {metal17a,virnyiWidth} from '../src/quarter12.ts'
import {bar,booths,cellar,streetD,depthScale,drop,end,farBooths,chairs,passage,stoolOffset,stools} from '../src/virnyiPlan.ts'
import {Player} from '../src/motion.ts'
import type {Point} from '../src/types.ts'

test('Вірний has its own descent beside the raised OVAL entrance',()=>{
  const w=surveyWorld.world,b=w.city.buildings.find(b=>b.id===metal17a)!
  const [[a,c],[p,q]]=b.p,len=Math.hypot(a-p,c-q),u=(a-p)/len,v=(c-q)/len
  const street=(s:number,d:number):Point=>[a+u*(s-virnyiWidth/2)+d*v,c+v*(s-virnyiWidth/2)-d*u]
  const at=(s:number,d:number)=>street(streetD-d,(cellar.right-s)*depthScale)
  const blocked=(s:number,d:number,r=.32)=>w.wall(...at(s,d),r,undefined,true)
  const sill=w.ground(...street(0,0)),room=w.rooms.get(b)!
  assert.ok(room.groundOpening)
  assert.ok(blocked(cellar.right,streetD,.8))
  assert.ok(blocked(1,streetD+.55))
  let y=sill
  for(let i=11;i<=76;i++){
    const d=.1*i
    assert.ok(!blocked(0,d),'flight '+d)
    const h=w.ground(...at(0,d),y)
    assert.ok(y>=h-.001&&y-h<.07)
    if(d>=0)assert.ok(room.ceiling(...at(0,d),h)!>h+2)
    y=h
  }
  assert.ok(Math.abs(sill-drop-y)<.001)
  assert.ok(blocked(-.75,end-.4))
  // The landing is enclosed on both sides of the doorway. The actual
  // opening stays clear at player radius, including the step into the hall.
  for(const side of [-1,1]){
    assert.ok(blocked(passage.end,bar.d+side*(passage.r+.24),.1))
    for(let i=0;i<=12;i++)assert.ok(!blocked(-i*.21,bar.d+side*.37))
  }
  assert.ok(blocked(0,passage.returnDepth))
  assert.ok(blocked(-11.28,8.52)) // table in the shared room
  assert.ok(blocked(-12,9.18)) // bench
  assert.ok(blocked(-10.25,10.97)) // end wall
  assert.ok(blocked(-1,streetD)) // cannot descend straight from the street
  assert.ok(!blocked(bar.x,bar.d))
  assert.ok(blocked(bar.x,bar.d+.87))
  assert.ok(blocked(bar.x,bar.d-.87))
  assert.ok(blocked(bar.x+bar.width/2-.1,bar.d))
  for(const x of booths)assert.ok(blocked(x,5))
  for(const x of farBooths)assert.ok(blocked(x,11.5))
  for(const x of chairs)assert.ok(blocked(x,1))
  for(const x of stools)for(const side of [-1,1])assert.ok(blocked(x,bar.d+side*stoolOffset))
  for(const side of [-1,1])assert.ok(blocked(-1.5,bar.d+side*passage.r))
  for(const [s,d] of [[-11,1.3],[-10.8,3.1],[-11.8,4.63],[-9.5,4],[-9.4,8],[-10.91,4.87],
    [-11.73,.48],[-12,5.1],[-12,6],[-5,3.1],[-9.6,10]])assert.ok(blocked(s,d),String([s,d]))
  for(let i=0;i<=58;i++)for(const d of [5.9,10.16]){
    const s=-2.65-i*.1
    assert.ok(!blocked(s,d),'aisle '+[s,d])
    assert.equal(w.ground(...at(s,d)),y)
  }
  const player=new Player(w)
  const origin=street(0,-.93),goal=at(0,streetD)
  player.place({...w.city.places[0],p:origin,target:goal})
  // Street to landing, left along the façade, then right into the pub.
  const walk=(x:number,z:number)=>{
    player.yaw=Math.atan2(x-player.x,player.z-z)
    for(let i=0;i<300&&Math.hypot(x-player.x,z-player.z)>.12;i++)
      player.tick(1/60,1,0,false,false,false)
    for(let i=0;i<60;i++)player.tick(1/60,0,0,false,false,false)
    assert.ok(Math.hypot(x-player.x,z-player.z)<.25,'missed '+[x,z]+' at '+[player.x,player.z])
  }
  walk(...goal)
  const streetYaw=player.yaw
  walk(...at(0,bar.d))
  const down=player.yaw
  assert.ok(Math.sin(down-streetYaw)<-.98)
  assert.ok(Math.abs(player.y-y)<.01)
  walk(...at(-2.65,bar.d))
  assert.ok(Math.sin(player.yaw-down)>.98)
  const entry=player.yaw
  walk(...at(-2.65,5.9))
  assert.ok(Math.sin(player.yaw-entry)>.98)
  // One unbroken walk from the stairs, through each door, into the
  // service lane and around both ends. No jump or collision reset.
  for(const [s,d] of [
    [-1.51,5.9],[-1.51,2.18],[-8.62,2.18],[-1.51,2.18],
    [-1.51,5.9],[-10.25,5.9],[-10.25,9.93],[-11.24,9.93],[-10.25,9.93],[-10.25,5.5],[-11.28,5.5],[-10.25,5.5],
    [-10.25,1.36],[-10.25,3.92],[-11.68,3.92],[-11.68,1.36],[-11.68,3.92],
    [-10.25,3.92],[-10.25,5.9],[-8.33,5.9],[-8.33,bar.d],[-4.25,bar.d],
    [-8.33,bar.d],[-8.33,10.16],[-2.65,10.16],[-2.65,bar.d],[0,bar.d]
  ]){
    walk(...at(s,d))
    assert.ok(Math.abs(player.y-y)<.01)
  }
  walk(...goal)
  walk(...origin)
  assert.ok(Math.abs(player.y-w.ground(...origin))<.01)
})
