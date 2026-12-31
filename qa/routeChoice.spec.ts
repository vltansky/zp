import {isT6} from '../src/tramModel.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {surveyWith} from './surveyWith.ts'
import {Traffic} from '../src/traffic.ts'
import {trolleyModel} from '../src/trolleyModel.ts'
import {Trams} from '../src/trams.ts'
import {tramLines} from '../src/tramTrack.ts'
import {Player} from '../src/motion.ts'
import {driveRoute,routeChoices} from '../src/routeChoice.ts'
import {activeTransport,transports} from '../src/transport.ts'

const {world}=surveyWith('details','signals')
const flow=new Traffic(world),trams=new Trams(world)
const groups=routeChoices(flow,trams,{x:0,z:0})
test('driver chooser offers distinct dispatchable services in each category',()=>{
  const [rail,electric,buses,vans]=groups
  assert.deepEqual(new Set(rail.map(r=>r.ref)),new Set(tramLines.map(l=>l.ref)))
  assert.ok(electric.some(r=>r.ref==='17'))
  assert.ok(buses.length&&vans.length)
  assert.equal(vans.filter(r=>r.ref==='93').length,2)
  assert.ok(!buses.concat(vans).some(r=>['17','18','29'].includes(r.ref)))
  for(const group of groups)assert.equal(new Set(group.map(r=>r.ref+' '+r.model)).size,group.length)
})
test('every offered vehicle starts stopped, faces its route and can take the controls',()=>{
  const p=new Player(world)
  const list=transports(['car'])
  for(const route of groups.flat()){
    const {vehicle:c,ref}=route
    p.trip=undefined;trams.trams=[]
    p.place({...world.city.places[0],p:[c.x,c.z],target:[c.x+c.u,c.z+c.v]})
    driveRoute(p,trams,route)
    assert.equal(p.speed,0)
    assert.equal(list[activeTransport(list,p)].kind,'bus')
    assert.ok(Math.sin(p.yaw)*c.u-Math.cos(p.yaw)*c.v>.99)
    if('tram' in c){
      assert.equal(c.line?.ref,ref)
      assert.ok(c.driver)
      trams.reset(p)
      assert.ok(trams.trams.includes(c))
    }else{
      assert.ok(p.drive)
      assert.equal(p.borrowed?.bus?.service?.line.ref,ref)
      assert.ok(p.free(p.x,p.z),ref+' '+route.model)
    }
  }
})

test('both three-door models on line 3 keep the chosen body when taken over',()=>{
  const options=groups[1].filter(r=>r.ref==='3'&&'service' in r.vehicle&&r.vehicle.service?.trolleybus)
  assert.equal(options.length,2)
  for(const route of options){
    const p=new Player(world)
    driveRoute(p,trams,route)
    const c=p.borrowed!.bus!
    assert.equal(trolleyModel(c.service!,c.seed)==='dnipro',route.model.endsWith('103'))
  }
})

test('tram chooser pins the requested model without changing lines or stops',()=>{
  for(const ref of ['3','16']){
    const choices=groups[0].filter(r=>r.ref===ref)
    assert.deepEqual(choices.map(r=>r.model),['Tatra T3','Tatra T6B5'])
    for(const {vehicle,model} of choices){
      assert.ok('tram' in vehicle)
      assert.equal(isT6(vehicle),model==='Tatra T6B5')
      assert.equal(vehicle.x,choices[0].vehicle.x)
      assert.equal(vehicle.z,choices[0].vehicle.z)
    }
  }
})

test('the diesel 103.062 starts on the documented section and only appears as a bus',()=>{
  const options=groups.flat().filter(r=>r.model==='103.062')
  assert.equal(options.length,1)
  assert.ok(groups[2].includes(options[0]))
  const p=new Player(world)
  driveRoute(p,trams,options[0])
  const s=p.borrowed!.bus!.service!
  assert.equal(s.line.id,-38)
  assert.ok(s.coach&&!s.trolley&&!s.trolleybus)
  assert.equal(p.bulk?.discs.length,9)
})

test('both sampled rotations of 80 and 89 remain selectable under their actual vehicle classes',()=>{
  for(const [ref,original] of [['80','LT35'],['89','Bogdan A091']]){
    const options=groups.flat().filter(r=>r.ref===ref)
    assert.deepEqual(options.map(r=>r.model),[original,'W903'])
    for(const option of options){
      const p=new Player(world)
      driveRoute(p,trams,option)
      const s=p.borrowed!.bus!.service!
      assert.equal(s.vehicle?.name,option.model)
      assert.equal(s.coach,option.model==='Bogdan A091')
      assert.equal(s.shuttle,s.coach?undefined:'Sprinter')
    }
  }
})

for(const [ref,label,body] of [['14','E183D1','laz'],['8','T2','t2']]){
  test(label+' can be selected on line '+ref+' without replacing the original high-floor car',()=>{
    const options=groups[1].filter(r=>r.ref===ref&&'service' in r.vehicle&&r.vehicle.service?.trolleybus)
    assert.equal(options.length,2)
    assert.ok(options.some(r=>r.model===label))
    for(const route of options){
      const p=new Player(world)
      driveRoute(p,trams,route)
      const c=p.borrowed!.bus!
      assert.equal(trolleyModel(c.service!,c.seed),route.model===label?body:'high')
    }
  })
}
