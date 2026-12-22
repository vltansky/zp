import {test} from 'node:test'
import assert from 'node:assert/strict'
import type {World} from '../src/geography.ts'
import type {Service} from '../src/busNetwork.ts'
import {shot,shotStride} from '../src/soundField.ts'
import {busOpen,busClose,tramOpen,tramClose,doorWarning,doorCaution,terminus,cityClips,chatter} from '../src/streetClips.ts'
import {transitSchedule} from '../src/transitSound.ts'

const p={x:0,z:0}
const bare={near:()=>({edges:[]})} as unknown as World
const wired={near:()=>({edges:[{wires:[{a:[[-50,0],[-50,1]],b:[[50,0],[50,1]]}]}]})} as unknown as World
const schedule=(world=bare)=>transitSchedule(()=>0,world)
function clips(events:Float32Array|undefined){
  const result:number[]=[]
  if(events){
    assert.ok(events.every(Number.isFinite))
    assert.equal(events.length%shotStride,0)
    for(let o=0;o<events.length;o+=shotStride){
      assert.ok(events[o+shot.street])
      if(events[o+shot.kind]===4)result.push(events[o+shot.clip])
    }
  }
  return result
}
function vehicle(extra:Partial<Service>={}){
  return {x:2,z:0,u:1,v:0,seed:1,metres:0,speed:0,service:{door:0,remaining:0,...extra} as Service}
}

test('all transit recordings are present, short and audible',()=>{
  const bank=cityClips()
  for(const i of [busOpen,busClose,tramOpen,tramClose,doorWarning,doorCaution,terminus]){
    assert.ok(bank[i].length>16000&&bank[i].length<48000)
    assert.ok(bank[i].some(x=>x>.25))
  }
})

test('door edges, passengers, PA and brakes follow actual service on every road vehicle',()=>{
  for(const model of [{coach:true},{shuttle:'Ruta'},{shuttle:'Sprinter'},{trolleybus:true},{trolley:true,coach:true}] as const){
    const s=schedule(),c=vehicle(model),d=c.service
    const step=(t:number)=>s.tick(t,p,[c])
    c.speed=3
    assert.equal(step(0),undefined)
    c.speed=0
    assert.equal(step(.2)![shot.kind],2)
    assert.equal(step(.3),undefined)
    d.door=.17;d.remaining=6
    assert.deepEqual(clips(step(.5)),[busOpen,chatter[0]])
    d.door=1
    assert.equal(step(.7),undefined)
    for(let i=1;i<=4;i++){
      d.remaining=6-i
      assert.deepEqual(clips(step(.7+i)),i===3&&!('shuttle' in model)?[doorWarning]:[])
    }
    d.door=.85
    assert.deepEqual(clips(step(5)),[busClose])
    d.door=.1
    assert.equal(step(5.4),undefined)
    s.reset()
    assert.equal(step(5.5),undefined)
    d.door=1
    assert.equal(step(8),undefined)
  }
})

test('terminal announcements compete across platforms and late observation stays silent',()=>{
  const s=schedule(),a=vehicle({terminal:true}),b=vehicle({terminal:true})
  s.tick(0,p,[a,b])
  a.service.door=b.service.door=1
  const calls=clips(s.tick(.2,p,[a,b]))
  assert.equal(calls.filter(x=>x===terminus).length,1)
  assert.equal(calls.filter(x=>x===busOpen).length,2)
  assert.equal(s.tick(.3,p,[vehicle({door:1})]),undefined)
})

test('both trolleybus fleets require a wire for collector crackle, diesel stays quiet',()=>{
  for(const world of [bare,wired])for(const model of [{coach:true},{trolleybus:true},{trolley:true}]){
    const c=vehicle(model),s=schedule(world)
    c.speed=9
    s.tick(0,p,[c])
    c.metres=5
    const sound=s.tick(.55,p,[c])
    assert.equal(!!sound,world===wired&&!model.coach)
    if(sound)assert.equal(sound[shot.x],-5)
  }
})

test('tram wheels follow bogies, wear and curve angle, bell only once per obstruction',()=>{
  const s=schedule()
  const front={x:3.75,z:0,u:1,v:0},rear={x:-3.75,z:0,u:1,v:0}
  const c={...p,u:1,v:0,tram:true,seed:2,front,rear,speed:10,metres:24,dwell:0,blocked:false}
  const step=(t:number)=>s.tick(t,p,[c] as never)
  assert.equal(step(0),undefined)
  c.metres=25
  assert.equal(step(.1)![shot.x],front.x)
  c.metres=27
  assert.equal(step(.3)![shot.x],front.x)
  c.metres=33
  assert.equal(step(.9)![shot.x],rear.x)
  c.metres=35
  assert.equal(step(1.1)![shot.x],rear.x)
  c.metres=36
  assert.equal(step(1.2),undefined)
  front.v=.3
  assert.equal(step(1.3)![shot.q],14)
  c.speed=0;c.blocked=true
  assert.equal(step(1.5),undefined)
  assert.equal(step(2)![shot.kind],1)
  for(let t=3;t<17;t++)assert.equal(step(t),undefined)
  c.blocked=false;c.dwell=6
  assert.deepEqual(clips(step(17)),[tramOpen,chatter[0]])
  c.dwell=5
  assert.equal(step(18),undefined)
  c.dwell=4
  assert.deepEqual(clips(step(19)),[doorCaution])
  c.dwell=1.3
  assert.deepEqual(clips(step(20)),[tramClose])
  c.dwell=0;c.speed=6;c.seed=13;c.metres=36;front.v=0
  s.reset();step(21)
  c.metres=38
  assert.equal(step(21.3)![shot.x],rear.x)
})

test('even many simultaneous arrivals leave most of the shot bank for other sounds',()=>{
  const s=schedule(),fleet=Array.from({length:48},()=>vehicle())
  s.tick(0,p,fleet)
  for(const c of fleet)c.service.door=1
  assert.ok(s.tick(.1,p,fleet)!.length<=8*shotStride)
})
