import {nearbyCar} from '../src/takeCar.ts'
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
  const next=car(-2.2),bus={...car(1.3),service:{}} as Motorist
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
