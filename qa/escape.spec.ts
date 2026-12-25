import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Player} from '../src/motion.ts'
import type {World} from '../src/geography.ts'

const hill=(slope:number)=>new Player({crossingAt:()=>undefined,street:()=>({d:0}),ground:(x:number)=>-x*slope,
  height:(x:number)=>-x*slope,wall:()=>false,wet:()=>false} as unknown as World)

test('feet stay on a hillside at any pace, a kerb and a cliff are still a drop',()=>{
  for(const slope of [.1,.4,1,1.5]){
    const p=hill(slope)
    p.yaw=Math.PI/2
    for(let i=0;i<120;i++){
      p.tick(1/60,1,0,true,false,false)
      assert.equal(p.vertical,0,'in the air on a slope of '+slope)
      assert.ok(Math.abs(p.y+p.x*slope)<1e-9)
    }
    assert.ok(p.x>7)
  }
  const cliff=hill(4)
  cliff.yaw=Math.PI/2
  for(let i=0;i<30;i++)cliff.tick(1/60,1,0,true,false,false)
  assert.ok(cliff.vertical<-2)
})

test('a jump downhill still leaves the ground',()=>{
  const p=hill(.4)
  p.yaw=Math.PI/2
  p.tick(1/60,1,0,true,true,false)
  assert.ok(p.vertical>3&&p.y>-p.x*.4)
})

test('a player covered by an obstacle steps aside, on foot and in a car',()=>{
  for(const drive of [false,true]){
    const p=hill(0)
    p.drive=drive
    // Something pushed onto the player: every small step would stay inside.
    p.obstacle=(x,z,r)=>Math.hypot(x,z)<.8+r
    for(let i=0;i<30;i++)p.tick(1/60,1,0,false,false,false)
    assert.ok(p.free(p.x,p.z),'still covered')
    assert.ok(Math.hypot(p.x,p.z)<4)
  }
})

test('the driver leaves through the door that is not against a fence',()=>{
  const p=hill(0)
  p.drive=true
  // Fences to the right of the car leave a narrow pen with no way out.
  p.obstacle=(x,z,r)=>Math.abs(x-2)<r||Math.abs(x-1)<r||x>1&&x<2&&Math.abs(z)>1.5
  assert.ok(p.toggle())
  assert.ok(p.x<0,'got out at '+p.x)
})
