import {nearbyCar} from '../src/takeCar.ts'
import {takenBus} from '../src/takenBus.ts'
import {bulkOf} from '../src/bulk.ts'
import type {Motorist,Traffic} from '../src/traffic.ts'
import {LooseCars,isReleased,released} from '../src/looseCars.ts'
import type {Parked} from '../src/vehicle.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {Player} from '../src/motion.ts'
import type {World} from '../src/geography.ts'

function street(){
  const p=new Player({crossingAt:()=>undefined,street:()=>({edge:undefined,d:99}),ground:()=>0,height:()=>0,wall:()=>false,wet:()=>false} as unknown as World)
  p.obstacle=(x,z,r)=>p.carSolid(x,z,r)
  p.drive=true;p.x=40;p.z=-12;p.yaw=.7
  return p
}
test('the car waits where the player got out and takes them back there (#225)',()=>{
  const p=street()
  assert.equal(p.waiting,undefined)
  assert.ok(p.toggle())
  assert.ok(!p.drive&&p.byCar)
  assert.deepEqual(p.waiting,{x:40,y:0,z:-12,yaw:.7})
  assert.ok(!p.carSolid(p.x,p.z,.32),'the player stands inside the car')
  assert.ok(p.carSolid(40,-12,.32)&&!p.free(40,-12),'the car lets people through')
  p.yaw=2;p.x+=1
  assert.ok(p.byCar)
  assert.ok(p.toggle())
  assert.deepEqual([p.drive,p.x,p.z,p.yaw],[true,40,-12,.7])
  assert.equal(p.waiting,undefined)
})
test('from afar the key still calls the car, and a car left far behind is gone',()=>{
  const p=street()
  p.toggle();p.x+=60
  assert.ok(!p.byCar&&p.waiting)
  assert.ok(p.toggle())
  assert.ok(p.drive&&p.x>90,'the car did not come')
  p.toggle();p.x+=400
  assert.equal(p.waiting,undefined)
})

function roadside(){
  const p=street()
  p.drive=false;p.x=p.z=0
  const traffic={cars:[]} as unknown as Traffic
  const loose=new LooseCars(p.world,()=>false,()=>undefined)
  const rows:[number,Parked,boolean][]=[]
  p.nearbyCar=()=>nearbyCar(p,traffic,rows,loose)
  const car=(z:number,shape=.95)=>({lane:{road:{}},x:0,z,u:1,v:0,speed:8,paint:.23,shape,metres:5}) as Motorist
  return {p,traffic,loose,rows,car}
}

test('taking the closest private car keeps its body, heading and speed through the handover',()=>{
  const {p,traffic,car}=roadside()
  // A chase car is never for the taking, however close.
  const next=car(-2.2),bus={...car(1.3),dash:{pace:30}} as Motorist
  traffic.cars=[next,bus,car(1.6)]
  assert.ok(p.toggle())
  assert.deepEqual(traffic.cars,[next,bus])
  assert.deepEqual([p.drive,p.x,p.z,p.yaw,p.speed,p.model],[true,0,1.6,Math.PI/2,8,3])
  assert.equal(p.borrowed?.model,6)
  assert.equal(p.borrowed?.paint,.23)
  assert.ok(p.toggle()&&p.byCar&&p.toggle())
  assert.equal(p.borrowed?.model,6)
  assert.equal(p.speed,0)
})
test('other levels, distant cars and explicit garage choices leave traffic alone',()=>{
  const {p,traffic,car}=roadside()
  traffic.cars=[car(1.5)]
  p.y=6
  assert.ok(!p.nearbyCar?.())
  p.y=0;p.x=12
  assert.ok(!p.nearbyCar?.())
  p.x=0
  assert.ok(p.toggle('garage'))
  assert.equal(traffic.cars.length,1)
  assert.ok(!p.borrowed)
})
test('taking a parked or displaced car clears its collision and keeps the original bay empty',()=>{
  for(const pushed of [false,true]){
    const {p,loose,rows}=roadside()
    const car:Parked=[pushed?20:0,0,1.6,0,0,.34,0,.8]
    const live=pushed?loose.release(car):undefined
    if(live)live.x=live.pose[0]=0
    rows.push([2,live?.pose??car,true])
    assert.ok(p.toggle())
    assert.equal(p.borrowed?.model,4)
    assert.ok(isReleased(car[0],car[2]))
    assert.ok(!loose.obstacle(0,1.6,1))
    released.clear()
  }
})

const service=(kind:'shuttle'|'coach'|'trolleybus')=>({coach:kind==='coach',trolleybus:kind==='trolleybus',line:{id:1,ref:'93',stops:[1]},
  atStop:7,entering:3,onboard:[3],door:1,remaining:4,outOfService:false}) as unknown as Motorist['service']
test('a bus, a minibus and a trolleybus can be taken, driven and left standing (#255)',()=>{
  for(const kind of ['shuttle','coach','trolleybus'] as const){
    const {p,traffic,car}=roadside(),frame=takenBus()
    const bus={...car(2.1),speed:0,service:service(kind)} as Motorist,left=p.model
    traffic.cars=[bus]
    assert.ok(p.toggle(),kind)
    assert.deepEqual(traffic.cars,[])
    assert.equal(p.model,left,'the garage car changed')
    const bulk=bulkOf(bus.service!)
    assert.equal(p.bulk,bulk)
    assert.equal(p.wheelbase,bulk.wheelbase)
    frame(p,traffic,.1)
    const worn=traffic.worn!
    assert.ok(worn!==bus&&worn.service!.line.ref==='93'&&worn.service!.atStop===undefined)
    assert.equal(bus.service!.atStop,7,'the shared original was changed')
    // It pulls away, slower than a car, and the picture follows.
    for(let i=0;i<4000;i++)p.tick(.01,1,0,false,false,false)
    assert.ok(p.speed>6&&p.speed<=bulk.top+.01,kind+' '+p.speed)
    assert.equal(p.tank.active,false)
    const cruise=p.speed
    for(let i=0;i<300;i++)p.tick(.01,1,0,true,false,false)
    assert.ok(p.tank.active&&p.speed>cruise+2&&p.speed<=bulk.top*1.3+.01,kind+' '+p.speed)
    const peak=p.speed
    p.tick(.01,1,0,false,false,false)
    assert.ok(!p.tank.active&&p.speed<peak&&p.speed>peak-.5)
    p.tick(.01,1,0,true,true,false)
    assert.equal(p.tank.active,false)
    for(let i=0;i<300;i++)p.tick(.01,1,0,false,false,false)
    assert.ok(p.speed<=bulk.top+.01)
    frame(p,traffic,.01)
    assert.deepEqual([worn.x,worn.z],[p.x,p.z])
    assert.equal(worn.service!.door<1,true)
    p.speed=0
    assert.ok(p.toggle()&&!p.drive)
    assert.ok(!p.carSolid(p.x,p.z,.32),'the driver stands inside the '+kind)
    const at=p.waiting!
    // Solid to its very ends, and it waits there with the doors open.
    assert.ok(p.carSolid(at.x+Math.sin(at.yaw)*(bulk.half+.8),at.z-Math.cos(at.yaw)*(bulk.half+.8),.32))
    for(let i=0;i<20;i++)frame(p,traffic,.1)
    assert.ok(traffic.worn===worn&&worn.speed===0&&worn.service!.door===1)
    assert.ok(p.byCar&&p.toggle()&&p.bulk===bulk)
    // Any other car, or a jump on the map, takes it out of the picture.
    p.toggle();p.x+=400
    frame(p,traffic,.1)
    assert.equal(traffic.worn,undefined)
  }
})
test('a game keeps its own minibus when the player has none',()=>{
  const {p,traffic,car}=roadside(),own=car(9)
  traffic.worn=own
  takenBus()(p,traffic,.1)
  assert.equal(traffic.worn,own)
})
test('with no room beside the walker the car takes the nearest lane',()=>{
  const p=street(),edge={a:[70,-60],b:[70,60],len:120,r:{w:7,k:'residential'}}
  p.world.near=()=>({edges:[edge]}) as never
  p.drive=false;p.x=40;p.z=0
  const free=p.free.bind(p)
  p.free=((x:number,z:number,...rest:[])=>x>60&&free(x,z,...rest)) as typeof p.free
  assert.ok(p.toggle('garage'))
  assert.ok(p.drive&&Math.abs(p.x-70)<3.5,'x '+p.x)
})

test('the Aveo can be taken from traffic, left on the kerb and driven again',()=>{
  const {p,traffic,car}=roadside()
  traffic.cars=[car(1.45,.77)]
  assert.ok(p.toggle())
  assert.equal(traffic.cars.length,0)
  assert.equal(p.model,3)
  assert.equal(p.borrowed?.model,10)
  assert.equal(p.speed,8)
  p.speed=0
  assert.ok(p.toggle())
  assert.ok(p.byCar)
  assert.ok(p.toggle())
  assert.equal(p.borrowed?.model,10)
})

test('a passing rider cannot be taken as the car selected by its underlying shape',()=>{
  const {p,traffic,car}=roadside()
  traffic.cars=[{...car(.8),bike:true}]
  assert.equal(p.nearbyCar!(),undefined)
})

test('F takes the ambulance, keeps its body after parking and leaves patrol cars alone',()=>{
  const {p,traffic,car}=roadside()
  const patrol={...car(.8),seed:63290576},van={...car(1.8),seed:40137071}
  traffic.cars=[patrol]
  assert.equal(p.nearbyCar!(),undefined)
  traffic.cars.push(van)
  assert.ok(p.toggle())
  assert.deepEqual(traffic.cars,[patrol])
  assert.equal(p.borrowed?.model,12)
  assert.equal(p.speed,van.speed)
  p.tick(.01,1,0,false,false,false)
  assert.ok(p.speed>van.speed)
  p.speed=0
  assert.ok(p.toggle()&&p.byCar&&p.toggle())
  assert.equal(p.borrowed?.model,12)
})
