import assert from 'node:assert/strict'
import {test} from 'node:test'
import {packedCity} from './packedCity.ts'
import {World,distance} from '../src/geography.ts'
import {Player} from '../src/motion.ts'
import {calls,start,TaxiShift} from '../src/games/taxi.ts'
import {length,route} from '../src/games/route.ts'
import {roadPilot} from './gamePilots.ts'

test('boarding requires one uninterrupted second parked in the circle',()=>{
  const t=new TaxiShift([1000,800,1200])
  t.stop(1,0,0,false)
  t.stop(.8,0,0,true)
  t.stop(.2,0,1,true)
  t.stop(.5,0,0,true)
  t.stop(1,10,0,true)
  assert.equal(t.riding,false)
  assert.equal(t.stop(1,0,0,true),'pickup')
  assert.equal(t.fare,39)
  const tip=t.tip
  t.passenger.ride(20,0,0,0,1/60)
  assert.ok(t.tip<tip)
  const paid=39+t.tip
  assert.equal(t.stop(1,0,0,true),'paid')
  assert.equal(t.total,paid)
  t.stop(1,0,0,true)
  assert.equal(t.passenger.condition,1)
  assert.equal(t.total,paid)
})

test('a driver can serve the entire shift on mapped roads',()=>{
  const world=new World(packedCity()),p=new Player(world),dt=1/60
  const t=new TaxiShift(calls.map(c=>length(route(world,c.from,c.to)!)))
  p.place({id:'game',name:'',current:'',note:'',p:start,target:calls[0].from})
  assert.ok(p.toggle('opening'))
  p.sport=true
  for(let i=0;i<6;i++){
    const target=t.target,drive=roadPilot(world,route(world,[p.x,p.z],target)!,4)
    let event
    for(let j=0;j<180/dt&&!event;j++){
      const {f,s}=drive(p,dt)
      p.tick(dt,f,s,false,false,false)
      event=t.stop(dt,distance([p.x,p.z],target),Math.hypot(p.speed,p.side),p.drive)
    }
    assert.equal(event,i%2?'paid':'pickup','leg '+i+' stopped at '+[p.x,p.z]+' for '+target)
  }
  assert.ok(t.done&&t.total>t.fares)
})
