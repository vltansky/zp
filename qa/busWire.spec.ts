import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Traffic} from '../src/traffic.ts'
import {Player} from '../src/motion.ts'
import {Trams} from '../src/trams.ts'
import {driveRoute,routeChoices} from '../src/routeChoice.ts'
import {takenBus} from '../src/takenBus.ts'
import {recoverySpeed} from '../src/trolleyContact.ts'
import {axis,midline} from '../src/damba.ts'
import {surveyWith} from './surveyWith.ts'

const {world}=surveyWith('details','signals')
const flow=new Traffic(world),trams=new Trams(world)
const choices=routeChoices(flow,trams,{x:0,z:0})

function drive(route:ReturnType<typeof choices>[number][number],frames:number){
  const p=new Player(world),frame=takenBus()
  const c=route.vehicle as {x:number;z:number;u:number;v:number}
  p.place({...world.city.places[0],p:[c.x,c.z],target:[c.x+c.u,c.z+c.v]})
  driveRoute(p,trams,route)
  frame(p,flow,.04)
  const s=p.borrowed!.bus!.service!
  let lost=0,top=0
  for(let i=0;i<frames;i++){
    p.tick(.04,1,0,false,false,false);frame(p,flow,.04)
    if((s.unwired??0)>=1)lost++
    top=Math.max(top,p.speed)
  }
  return {p,s,lost,top}
}

// #976: buses and marshrutkas said «Немає контакту з дротами» and crawled at
// walking pace wherever no trolleybus wire hangs over the street.
test('a diesel bus or marshrutka keeps its speed away from trolleybus wires',()=>{
  const diesel=[...choices[2],...choices[3]]
  assert.ok(diesel.length>10)
  for(const route of diesel){
    const s=(route.vehicle as {service?:{trolley?:boolean;trolleybus?:boolean}}).service!
    assert.ok(!s.trolley&&!s.trolleybus,route.ref)
    const {lost,top}=drive(route,1500)
    assert.equal(lost,0,route.ref+' '+route.model+' lost contact')
    // A straight run may end against a wall; the top speed shows it was not held back.
    assert.ok(top>recoverySpeed*3,route.ref+' '+route.model+' crawled at '+top.toFixed(1))
  }
})

test('a trolleybus driven off its wires still slows to walking pace',()=>{
  const p=new Player(world),frame=takenBus()
  driveRoute(p,trams,choices[1][0])
  const bus=p.borrowed!.bus!,s=bus.service!
  assert.ok(s.trolley||s.trolleybus)
  // Forty metres beside the dam wires, where no pair is within reach.
  ;[p.x,p.z]=axis(350,midline(350)+40)
  p.yaw=Math.atan2(.804,-.595)
  for(let i=0;i<80;i++){p.tick(.04,1,0,false,false,false);frame(p,flow,.04)}
  assert.ok((s.unwired??0)>=1)
  assert.ok(Math.abs(p.speed)<=recoverySpeed+.01,'trolleybus speed '+p.speed.toFixed(2))
})
