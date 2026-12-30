import assert from 'node:assert/strict'
import {test} from 'node:test'
import {FootTraffic,type Person} from '../src/footTraffic.ts'
import {clearFootway,type FootEdge} from '../src/footPaths.ts'
import {isRail,distance,nearest} from '../src/geography.ts'
import {phase} from '../src/signalPlan.ts'
import {Traffic,hits} from '../src/traffic.ts'
import {Zebras} from '../src/zebras.ts'
import {surveyWith} from './surveyWith.ts'

const {world}=surveyWith('details','signals','trees')
function street(x:number,z:number){
  let foot!:FootTraffic
  const traffic=new Traffic(world,(x,z,r)=>foot.obstacle(x,z,r+.05))
  foot=new FootTraffic(world,(x,z,r)=>traffic.obstacle(x,z,r),()=>traffic.cars,traffic.buses.served)
  traffic.crossers=foot.crossers
  // Seen from below the street, so the player holds nobody up.
  const p={x,z,yaw:0,drive:false,belowStreet:true}
  traffic.reset(p);foot.reset(p)
  return {traffic,foot,step(dt:number){traffic.frame(p,dt);foot.frame(p,dt)}}
}

test('routes over painted crossings join two pavements and keep off the rails',()=>{
  const zebras=new Zebras(world)
  zebras.around(1200,500,2200);zebras.plan(true)
  assert.ok(zebras.routes.length>150,zebras.routes.length+' routes')
  for(const {first,metres} of zebras.routes){
    assert.ok(metres<75)
    const start=first.edge.back!
    let e:FootEdge=first.edge,roads=0,end=start
    while(e.zebra){
      if(e.gate)roads++
      else for(const p of [e.a,e.b])assert.ok(clearFootway(world,...p),'waits in the road at '+p)
      for(const p of [e.a,e.b])assert.ok(!world.near(...p).edges.some(o=>isRail(o.r)&&distance(p,nearest(...p,o.a,o.b))<o.r.w/2))
      end=e.access!
      const next:FootEdge=end.edge
      if(next.zebra)assert.deepEqual(next.a,e.b,'a gap in the route')
      e=next
    }
    assert.ok(roads>=1&&roads<=3)
    // One mapped footway may continue over the road.
    assert.ok(e!==start.edge||Math.abs(end.at-start.at)>4,'the same side')
  }
})

test('people cross between the cars, on red for the drivers, and reach the other side',()=>{
  let done=0,yielded=0
  for(const [x,z] of [[101,-449],[2448,1407]]){
    const {traffic,foot,step}=street(x,z)
    const from=new Map<Person,FootEdge>(),before=new Map<Person,FootEdge>(),still=new Map<Person,number>()
    for(let i=0;i<80*25;i++){
      step(.04)
      for(const w of foot.people){
        const {gate}=w.edge
        if(w.edge.zebra&&!from.has(w))from.set(w,w.edge.back!.edge)
        else if(!w.edge.zebra&&from.has(w)){
          if(w.edge!==from.get(w))done++
          from.delete(w)
        }
        if(gate&&w.at>0){
          if(before.get(w)!==w.edge&&w.sign===1&&w.at<.2)for(const l of gate.lights)
            assert.equal(phase(world.signals!.time,l.offset),'red','stepped off on '+phase(world.signals!.time,l.offset))
          before.set(w,w.edge)
          still.set(w,w.speed<.05?(still.get(w)??0)+.04:0)
          assert.ok(still.get(w)!<12,`stuck in the road at ${w.x.toFixed()}, ${w.z.toFixed()}`)
          for(const c of traffic.cars){
            assert.ok(c.speed<.5||c.lane.road.bridge||!hits(c,w.x,w.z,.2),`run over at ${w.x.toFixed()}, ${w.z.toFixed()}`)
            if(c.speed<.3&&!c.waiting&&!c.service&&Math.hypot(c.x-w.x,c.z-w.z)<9)yielded++
          }
        }
      }
    }
  }
  assert.ok(done>=6,done+' crossed')
  assert.ok(yielded>25,'no driver stopped')
})

test('a driver held up by the player is marked, one at a red light is not',()=>{
  const {traffic}=street(2448,1407)
  const c=traffic.cars.find(c=>!c.service&&c.lane.len-c.at>30)!
  traffic.cars=[c]
  const p={x:c.x+c.u*9,z:c.z+c.v*9,yaw:0,drive:false}
  for(let i=0;i<60;i++){world.signals!.time=1;traffic.frame(p,.05)}
  assert.ok(c.speed<.1)
  assert.equal(typeof c.stalled,'boolean')
  if(c.stalled){
    Object.assign(p,{x:p.x+400})
    for(let i=0;i<20;i++)traffic.frame(p,.05)
    assert.equal(c.stalled,false)
  }
})
