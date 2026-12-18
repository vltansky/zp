import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {World} from '../src/geography.ts'
import {Traffic} from '../src/traffic.ts'
import {Player} from '../src/motion.ts'
import {boardable,boardPlayer,followService,leaveService} from '../src/passenger.ts'
import {polyakWalk} from '../src/polyakWalk.ts'
import {opening} from '../src/boarding.ts'

const read=(name:string)=>JSON.parse(readFileSync('data/'+name+'.json','utf8'))
const world=new World({...read('city'),details:read('details'),signals:read('signals')})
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
