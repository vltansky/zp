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
