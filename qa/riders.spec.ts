import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Riders,busStand,collectStands,ridersIn,tramStand,type Crowd,type Stand} from '../src/riders.ts'
import {FootTraffic} from '../src/footTraffic.ts'
import {Traffic} from '../src/traffic.ts'
import {Player} from '../src/motion.ts'
import {Trams} from '../src/trams.ts'
import {driveRoute,routeChoices} from '../src/routeChoice.ts'
import {takeBus,takenBus,trolleyDoors} from '../src/takenBus.ts'
import {boardRef} from '../src/busNetwork.ts'
import {surveyWith} from './surveyWith.ts'

const {world}=surveyWith('details','signals')
const flow=new Traffic(world),trams=new Trams(world),choices=routeChoices(flow,trams,{x:0,z:0})
const street=(following=false)=>{
  const hidden=new Set<unknown>()
  const crowd:Crowd={people:[],riders:[],following,hide:(w,on)=>{if(on)hidden.add(w);else hidden.delete(w)}}
  return {crowd,hidden}
}

test('people get off and on a tram of every line at its stop, and nobody is lost on the way',()=>{
  let off=0,on=0
  for(const following of [false,true])for(const {vehicle} of choices[0]){
    if(!('tram' in vehicle))continue
    const t={...vehicle,speed:0,dwell:20,door:1},{crowd,hidden}=street(following)
    const foot=new FootTraffic(world)
    const p={x:t.x+t.v*30,z:t.z-t.u*30,yaw:0,drive:false}
    foot.reset(p)
    crowd.people=foot.people
    const before=crowd.people.length,inside=ridersIn(t,t.seed),riders=new Riders(world,(x,z,r)=>trams.obstacle(x,z,r))
    let seen=0,top=0
    for(let i=0;i<500;i++){
      riders.frame(p,[tramStand(t)],crowd,.04)
      for(const w of crowd.riders){
        assert.ok([w.x,w.y,w.z,w.heading,w.phase].every(Number.isFinite))
        top=Math.max(top,w.y-world.ground(w.x,w.z))
      }
      seen=Math.max(seen,crowd.riders.length)
    }
    if(seen)assert.ok(top>.5,'climbs the steps')
    t.door=0
    for(let i=0;i<400;i++)riders.frame(p,[tramStand(t)],crowd,.04)
    const change=ridersIn(t)-inside
    if(!following)assert.equal(before-crowd.people.length,change,'everybody is either inside or in the street')
    else assert.equal(crowd.people.length,before,'the street of the host stays as it is')
    off+=seen?1:0;on+=following?hidden.size:0
  }
  assert.ok(off>choices[0].length,'boarding was seen at '+off+' of '+2*choices[0].length+' stops')
  assert.ok(on>0,'passers-by board too')
})

test('every bus, minibus and trolleybus the player takes shows its number, its stops and works its doors',()=>{
  for(const group of choices.slice(1))for(const route of group){
    const p=new Player(world),frame=takenBus()
    driveRoute(p,trams,route)
    frame(p,flow,.04)
    const bus=p.borrowed!.bus!,s=bus.service!
    assert.equal(boardRef(s),route.ref)
    assert.equal(s.outOfService,false)
    assert.ok(s.destination?.at,route.ref+' '+route.model)
    trolleyDoors(s)
    for(let i=0;i<36;i++)frame(p,flow,.04)
    const {crowd}=street(),riders=new Riders(world,()=>false)
    assert.ok(busStand(bus,true))
    for(let i=0;i<60;i++)riders.frame(p,[busStand(bus,true)],crowd,.04)
    trolleyDoors(s)
    for(let i=0;i<36;i++)frame(p,flow,.04)
    assert.equal(s.door,0)
    assert.equal(s.destination!.served,1)
  }
})

test('a bus past its terminus is back in service with its number for the player who takes it',()=>{
  const c=choices.slice(1).flat().map(r=>r.vehicle).find(v=>!('tram' in v)&&v.service?.line.id===-38)
  assert.ok(c&&!('tram' in c))
  const taken=takeBus({...c,service:{...c.service!,terminal:true,noMoreStops:true,outOfService:true}}).service!
  assert.equal(taken.outOfService,false)
  assert.equal(taken.terminal,false)
  assert.equal(boardRef(taken),'38')
})

test('collectStands reuses its buffer and skips closed vehicles cleanly',()=>{
  const buf:Stand[]=[]
  const closedTram=choices[0].find(r=>'tram' in r.vehicle)!.vehicle
  assert.ok('tram' in closedTram)
  const out=collectStands(buf,undefined,flow.cars,[{...closedTram,door:0}])
  assert.equal(out,buf)
  assert.equal(out.length,0)
  const openTram={...closedTram,speed:0,dwell:20,door:1}
  collectStands(buf,undefined,[],[openTram])
  assert.equal(buf.length,1)
  assert.equal(buf[0].on,openTram)
})
