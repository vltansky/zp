import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Color,Matrix4,Vector3} from 'three'
import {drawSignal,lensMaterial} from '../src/signalHeads.ts'
import type {Batch} from '../src/street.ts'
import {phase,period} from '../src/signalPlan.ts'
import {Traffic} from '../src/traffic.ts'
import {surveyWith} from './surveyWith.ts'

const {city,world}=surveyWith('details','signals','trees')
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

test('the wet signal streak shares the lens phase and follows the graded approach',()=>{
  const grade=(x:number,z:number)=>.05*x-.025*z
  const streaks:Matrix4[]=[]
  const e=network.entries.find(r=>r.pole&&r.width>=6.5)!
  const batch={
    block(){},rod(){},shadow(){},
    stamp(...[,material,x,y,z,w,h,d,q,color]:Parameters<Batch['stamp']>){
      const matrix=new Matrix4().compose(new Vector3(x,y,z),q,new Vector3(w,h,d))
      if(material===lensMaterial){
        assert.ok(color instanceof Color)
        assert.equal(color.r,e.offset)
        if(color.b===1)streaks.push(matrix)
      }
      return matrix
    }
  } as unknown as Batch
  drawSignal(batch,e.pole!,grade,1,e)
  assert.equal(streaks.length,0)
  drawSignal(batch,e.pole!,grade,0,e)
  assert.equal(streaks.length,1)
  for(const u of [-.5,.5])for(const v of [-.5,.5]){
    const {x,y,z}=new Vector3(u,v,0).applyMatrix4(streaks[0])
    assert.ok(Math.abs(y-grade(x,z)-.045)<1e-6)
    const dx=x-e.center[0],dz=z-e.center[1]
    assert.ok(dx*e.lane.u+dz*e.lane.v<1e-6)
    assert.ok(Math.abs(dx*e.lane.v-dz*e.lane.u)<e.width*.5)
  }
})
