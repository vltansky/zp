import assert from 'node:assert/strict'
import {test} from 'node:test'
import {axis,damContact,midline,roadLevel} from '../src/damba.ts'
import {Traffic} from '../src/traffic.ts'
import {Player} from '../src/motion.ts'
import {Trams} from '../src/trams.ts'
import {driveRoute,routeChoices} from '../src/routeChoice.ts'
import {takenBus,trolleyDoors} from '../src/takenBus.ts'
import {lostContact,recoverySpeed,wireLateral} from '../src/trolleyContact.ts'
import {pickup} from '../src/trolleyBus.ts'
import {surveyWith} from './surveyWith.ts'

const {world}=surveyWith('details','signals')
const flow=new Traffic(world),trams=new Trams(world)
const choices=routeChoices(flow,trams,{x:0,z:0})
test('both trolleybus bodies collect current from both sets of crossbars over the ravine',()=>{
  for(const sign of [-1,1])for(let s=damContact.first+1;s<damContact.last;s+=12){
    const [x,z]=axis(s,midline(s)+sign*damContact.offset)
    const u=.804*sign,v=.595*sign
    assert.ok(Math.abs(wireLateral(world,x,z,u,v,0)??Infinity)<.2)
    assert.equal(pickup(world,x,z,u,v,roadLevel(s))?.length,2)
    assert.equal(pickup(world,x,z,u,v,roadLevel(s)-12),undefined)
  }
})
test('all selectable trolleybuses start on their own platform, serve it once and release the brakes',()=>{
  for(const route of choices[1]){
    const p=new Player(world),frame=takenBus()
    driveRoute(p,trams,route)
    frame(p,flow,.04)
    const s=p.borrowed!.bus!.service!,d=s.destination!
    assert.ok(d.at,route.ref+' '+route.model)
    trolleyDoors(s)
    for(let i=0;i<36;i++){p.tick(.04,1,0,false,false,false);frame(p,flow,.04)}
    assert.equal(p.speed,0)
    assert.equal(s.door,1)
    trolleyDoors(s)
    for(let i=0;i<36;i++){p.tick(.04,1,0,false,false,false);frame(p,flow,.04)}
    assert.ok(p.speed>0)
    assert.equal(s.door,0)
    assert.equal(d.served,1)
    assert.notEqual(d.id,s.last)
  }
})
test('short gaps are tolerated, sustained loss limits both directions and reconnection restores power',()=>{
  const p=new Player(world)
  driveRoute(p,trams,choices[1][0])
  const s=p.borrowed!.bus!.service!
  const c={x:0,z:0,u:.804,v:.595}
  ;[c.x,c.z]=axis(350,midline(350)+40)
  assert.equal(lostContact(world,c,s,.6),false)
  assert.equal(lostContact(world,c,s,.6),true)
  for(const direction of [1,-1]){
    p.speed=direction*7
    for(let i=0;i<60;i++)p.tick(.04,direction,0,false,false,false)
    assert.ok(direction*p.speed>0&&Math.abs(p.speed)<=recoverySpeed+.01)
  }
  ;[c.x,c.z]=axis(350,midline(350)+damContact.offset)
  assert.equal(lostContact(world,c,s,.1),false)
  assert.equal(s.unwired,0)
})
