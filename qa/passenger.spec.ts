import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Traffic} from '../src/traffic.ts'
import {Player} from '../src/motion.ts'
import {boardable,boardPlayer,followService,leaveService} from '../src/passenger.ts'
import {polyakWalk} from '../src/polyakWalk.ts'
import {opening} from '../src/boarding.ts'
import {trolleyDoors} from '../src/busDoors.ts'
import {surveyWith} from './surveyWith.ts'

const world=surveyWith('details','signals').world
function atStop(){
  const p=new Player(world),t=new Traffic(world)
  const [x,z]=polyakWalk.at(-1)!
  Object.assign(p,{x,z,y:world.ground(x,z)})
  t.reset(p)
  const bus=t.cars.find(c=>c.service?.atStop===1738581416)!
  t.cars=[bus]
  p.obstacle=t.obstacle
  return {p,t,bus}
}
test('route 17 departs with the player inside and never lets them walk out in motion',()=>{
  const {p,t,bus}=atStop()
  assert.equal(boardable(p,t.cars),bus)
  assert.ok(boardPlayer(p,bus))
  for(let i=0;i<300;i++){t.frame(p,.04);followService(p)}
  assert.ok(bus.metres>8)
  assert.ok(Math.hypot(bus.x-p.x,bus.z-p.z)<2)
  assert.equal(leaveService(p),false)
  assert.ok(p.trip)
  bus.speed=0
  Object.assign(bus.service!,{atStop:1738581416,door:1})
  p.obstacle=()=>true
  assert.equal(leaveService(p),false)
  p.obstacle=t.obstacle
  assert.ok(leaveService(p))
  assert.ok(!p.trip&&p.free(p.x,p.z))
})
test('boarding requires an open, stationary scheduled door on the kerb side',()=>{
  const {p,t,bus}=atStop()
  for(const coach of [false,true]){
    const s=bus.service!
    s.coach=coach
    const put=(d:number)=>{
      p.x=bus.x+bus.u*opening(coach)-bus.v*d;p.z=bus.z+bus.v*opening(coach)+bus.u*d
      p.y=world.ground(p.x,p.z)
    }
    put(2)
    assert.equal(boardable(p,t.cars),bus)
    s.door=.7;assert.equal(boardable(p,t.cars),undefined);s.door=1
    bus.speed=1;assert.equal(boardable(p,t.cars),undefined);bus.speed=0
    s.outOfService=true;assert.equal(boardable(p,t.cars),undefined);s.outOfService=false
    put(-2);assert.equal(boardable(p,t.cars),undefined)
    put(12);assert.equal(boardable(p,t.cars),undefined)
  }
})

test('route 17 carries the player to the next mapped platform with background traffic',()=>{
  const {p,t}=atStop()
  t.reset(p)
  const bus=boardable(p,t.cars)!
  assert.ok(boardPlayer(p,bus))
  for(let i=0;i<4000;i++){
    t.frame(p,.04)
    followService(p)
    if(bus.service!.last!==undefined&&leaveService(p))break
  }
  assert.equal(bus.service!.atStop,1738581397)
  assert.ok(bus.metres>450)
  assert.ok(!p.trip&&!bus.service!.passenger&&p.free(p.x,p.z))
})

// The long trolleybus uses three doorways and a separate row of single seats.
test('line 13 accepts a player by every right door and carries them to the next stop',()=>{
  const p=new Player(world),t=new Traffic(world)
  const stop=t.buses.starts.find(b=>b.id===7447218143)!
  const {lane:l,at}=stop
  p.x=l.a[0]+l.u*at+30;p.z=l.a[1]+l.v*at+30;p.y=world.ground(p.x,p.z)
  t.reset(p)
  const c=t.cars.find(c=>c.service?.trolleybus&&c.service.atStop===stop.id)!
  const s=c.service!
  assert.equal(s.line.ref,'13')
  p.obstacle=t.obstacle
  const stand=(a:number,d:number)=>{
    p.x=c.x+c.u*a-c.v*d;p.z=c.z+c.v*a+c.u*d
    p.y=world.ground(p.x,p.z)
  }
  for(const [a] of trolleyDoors){
    stand(a,-2);assert.equal(boardable(p,[c]),undefined)
    stand(a,2)
    // Screen off the other doors. The walk to this one must remain clear.
    p.obstacle=(x,z,r)=>Math.abs((x-c.x)*c.u+(z-c.z)*c.v-a)>.5||t.obstacle(x,z,r)
    assert.equal(boardable(p,[c]),c)
  }
  p.obstacle=t.obstacle
  s.outOfService=true;assert.ok(!boardPlayer(p,c));s.outOfService=false
  s.door=.8;assert.ok(!boardPlayer(p,c));s.door=1
  assert.ok(boardPlayer(p,c))
  const other=new Player(world)
  Object.assign(other,{x:p.trip!.origin[0],z:p.trip!.origin[1],y:p.y})
  assert.ok(!boardPlayer(other,c),'seat already occupied')
  assert.ok(Math.abs((p.z-c.z)*c.u-(p.x-c.x)*c.v-.98)<.05)
  for(let i=0;i<3400;i++){
    t.cars=[c]
    t.frame(p,.05)
    followService(p)
    if(c.speed>0)assert.ok(!leaveService(p))
    if(s.last!==undefined&&leaveService(p))break
  }
  assert.equal(s.last,stop.id)
  assert.ok(s.atStop!==undefined&&s.atStop!==stop.id&&c.metres>180)
  assert.ok(!p.trip&&!s.passenger&&p.free(p.x,p.z))
})
