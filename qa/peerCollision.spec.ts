import assert from 'node:assert/strict'
import {test} from 'node:test'
import {meet} from './peerCrash.mjs'
import {peerMass} from '../src/streetRide.ts'

type Pages=ReturnType<typeof meet>['pages']
const gas=()=>[1,0],away={yaw:Math.PI}
const links=[5,35,100]

// Before: every one of these drove through with no change of speed.
test('both drivers feel the same crash, whatever the link',()=>{
  for(const delay of links)for(const offset of [0,7]){
    const at=`delay ${delay} offset ${offset}`
    const rear=meet({z:30,speed:15},{z:0},{delay,offset}),[a,b]=rear.pages
    assert.ok(rear.gap>-.15,at+' overlap '+-rear.gap)
    assert.ok(b.p.z<-8,at+' the parked car was thrown forward, '+b.p.z)
    assert.ok(a.p.z>b.p.z+4,at)
    const [hit,taken]=[a.p.impact!.strength,b.p.impact!.strength]
    assert.ok(hit>6&&Math.abs(hit-taken)<1,`${at}: ${hit} and ${taken}`)

    const front=meet({z:40,speed:15},{z:-40,speed:15,...away},{delay,offset,seconds:6})
    assert.ok(front.gap>-.3,at+' overlap '+-front.gap)
    assert.ok(front.pages[0].p.z>3&&front.pages[1].p.z<-3,at+' nobody came out on the other side')
  }
})

test('a blow from the side turns both cars',()=>{
  const {pages:[a,b]}=meet({z:30,speed:15},{x:-30,yaw:Math.PI/2,speed:15},{seconds:3})
  assert.ok(Math.abs(a.p.yaw)>.1&&Math.abs(b.p.yaw-Math.PI/2)>.1)
})

test('a car is pushed along and a faster one is held behind',()=>{
  for(const delay of links){
    const push=meet({z:9,input:gas},{z:0},{delay,seconds:6})
    assert.ok(push.gap>-.5&&push.pages[1].p.z<-15,`push ${delay}: ${push.gap} ${push.pages[1].p.z}`)
    const chase=meet({z:20,speed:20,input:gas},{z:0,speed:10,input:()=>[.3,0]},{delay,seconds:6})
    assert.ok(chase.gap>-.7,`chase ${delay}: ${chase.gap}`)
  }
})

test('a bus shrugs off a car and a car does not shrug off a bus',()=>{
  // Number 17 on the wire is a coach.
  assert.ok(peerMass(17)===9&&peerMass(3)===1.25&&peerMass(0)===1.05)
})

test('the picture of the other car never leaps',()=>{
  for(const delay of links){
    let last:{x:number;z:number}|undefined,worst=0
    meet({z:30,speed:15},{z:0},{delay},([a]:Pages)=>{
      const s=a.seen
      if(s&&last)worst=Math.max(worst,Math.hypot(s.x-last.x,s.z-last.z))
      last=s
    })
    assert.ok(worst<.35,`${delay}: ${worst} m in a frame`)
  }
})

test('a car that does not answer cannot close the road for long',()=>{
  let through=Infinity,met=0
  const {pages:[a]}=meet({z:9,input:gas},{dumb:true},{seconds:8},([{p}]:Pages,t)=>{
    if(!met&&p.z<4.5)met=t
    if(p.z<-4.2)through=Math.min(through,t)
  })
  assert.ok(through-met>1.2&&through-met<5,`held for ${through-met} s`)
  assert.ok(a.told.includes('unanswered'))
})

test('ghosts stay open, and a car that turns solid around somebody lets them out',()=>{
  const {pages:[a,b]}=meet({z:30,speed:15},{ghost:()=>true},{})
  assert.equal(b.p.speed,0);assert.equal(a.told.length+b.told.length,0)
  // It stops being a ghost while the other one stands inside it.
  const inside=meet({z:1,input:(t:number)=>[t>2?1:0,0]},{ghost:(t:number)=>t<1},{seconds:5})
  assert.ok(inside.pages[0].p.z<-6,'drove out, '+inside.pages[0].p.z)
  assert.ok(Math.abs(inside.pages[1].p.speed)<.5,'and hurt nobody')
})

test('a car catching up after a silence hits nobody',()=>{
  // Silent for a second and a half while it drives past this one.
  const {pages:[a,b]}=meet({x:0},{z:30,speed:20,input:gas},{stall:[.5,2.2],seconds:5})
  assert.equal(a.p.speed,0);assert.equal(a.p.z,0);assert.ok(b.p.z<0)
})

test('somebody on foot stops at a standing car and is not hit by a moving one',()=>{
  const walk=meet({z:6,drive:false,input:gas},{x:-.3},{seconds:3.4})
  assert.ok(walk.pages[0].p.z>2,'walked through the bonnet, '+walk.pages[0].p.z)
  const run=meet({drive:false},{z:20,speed:15,input:gas},{seconds:3})
  assert.equal(run.pages[0].p.z,0)
})
