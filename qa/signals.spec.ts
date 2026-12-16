import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import type {City} from '../src/types.ts'
import {World} from '../src/geography.ts'
import {phase,period} from '../src/signalPlan.ts'
import {Traffic} from '../src/traffic.ts'

const load=(name:string)=>JSON.parse(readFileSync('data/'+name+'.json','utf8'))
const city:City={...load('city'),details:load('details'),signals:load('signals'),trees:load('trees')}
const world=new World(city)
const network=world.signals!

test('the tower junction controls both sides of the avenue and its cross street',()=>{
  const entries=network.entries.filter(r=>r.node===425678345||r.node===940535219)
  const main=entries.find(s=>s.lane.road.id===29498247)!
  const opposite=entries.find(s=>s.lane.road.id===213514945)!
  const turn=entries.find(s=>s.lane.road.id===488555843)!
  assert.ok(main&&opposite&&turn)
  assert.equal(main.offset,opposite.offset)
  for(let t=0;t<period;t+=.125){
    if(phase(t,main.offset)==='green')assert.equal(phase(t,turn.offset),'red')
  }
  assert.ok(entries.every(s=>s.pole))
})
test('controlled approaches are backed by exact source ways, never tram priority',()=>{
  assert.equal(city.signals!.length,305)
  assert.ok(network.entries.length>170)
  for(const a of network.entries){
    const record=city.signals!.find(r=>r.id===a.node)!
    assert.notEqual(record.kind,'tram_priority')
    assert.ok(record.ways.some(([id,dir])=>id===a.lane.road.id&&(!dir||dir===a.lane.sign)))
  }
})
test('a red light holds the car behind the stop line and green releases it',()=>{
  const t=new Traffic(world)
  const entry=network.entries.find(s=>s.lane.road.id===29498247)!
  const lane=entry.lane,at=entry.at-29
  const x=lane.a[0]+at*lane.u,z=lane.a[1]+at*lane.v
  const lead={x,z,at,u:lane.u,v:lane.v,seed:5,speed:10,cruise:.91,paint:.3,shape:.3,lane,exit:lane.next[0],braking:false,metres:0}
  t.cars=[lead]
  const person={x:x-45,z:z+55,yaw:0,drive:false}
  network.time=period-entry.offset+32
  for(let i=0;i<240;i++)t.frame(person,.04)
  assert.ok(lead.braking&&lead.speed<.06)
  assert.ok(entry.at-lead.at>=2.2&&entry.at-lead.at<5)
  network.time=period-entry.offset+1
  for(let i=0;i<60;i++)t.frame(person,.04)
  assert.ok(lead.speed>2&&lead.at>entry.at)
})

test('stop lines precede marked crossings by the towers and on 12 April',()=>{
  for(const [node,way,id] of [
    [425678345,29498247,13432089272],[425678345,488555843,13235004856],
    [425824281,36577543,13201058916],[427052254,873413978,13227454688],
  ]){
    const e=network.entries.find(s=>s.node===node&&s.lane.road.id===way)!
    const c=world.near(...e.center).crossings.find(c=>c.id===id)!
    const distance=(c.center[0]-e.center[0])*e.lane.u+(c.center[1]-e.center[1])*e.lane.v
    assert.ok(distance>3,`crossing ${id}, clearance ${distance} m`)
  }
})
