import {test} from 'node:test'
import assert from 'node:assert/strict'
import {aim,burnTrail} from '../src/poplarBurn.ts'
import type {Player} from '../src/motion.ts'

const bank=(x:number)=>({x,z:0,dx:2.5,dz:0,width:1,road:true,seed:.3})
const p={x:0,z:1.7,pitch:-.7,yaw:0,vertical:0} as Player
test('look down on foot to light the mat in reach',()=>{
  const b=bank(0),list=[bank(4),bank(-4),b]
  assert.equal(aim(p,list,()=>false),b)
  for(const override of [{drive:true},{pitch:0},{yaw:Math.PI},{trip:{}},{vertical:1},{roof:{}}])
    assert.equal(aim({...p,...override} as Player,list,()=>false),undefined)
  assert.equal(aim(p,list,()=>true),undefined)
})
test('a flash follows connected clumps, stops at gaps and never jumps to a bench',()=>{
  const fire=burnTrail(),a=bank(0),b=bank(2.2),c=bank(-2.1),list=[a,b,c,bank(5),{...bank(4.3),road:false}]
  assert.ok(fire.ignite(a,list,0,0))
  assert.deepEqual(new Set([a,b,c]),fire.active)
  assert.ok(fire.marks.get(b)!.start>0)
  fire.step(5,false)
  assert.equal(fire.active.size,0)
  assert.equal(fire.ignite(a,list,0,0),false)
  fire.step(71,false)
  assert.ok(fire.ignite(a,list,0,0))
  fire.step(.01,true)
  assert.equal(fire.active.size,0)
  assert.ok(fire.spent(a)&&!fire.spent(b))
})

test('a shallow downward glance reaches fluff at the feet but not behind or beyond reach',()=>{
  const close=bank(0),player={...p,z:.3,pitch:-.24} as Player
  assert.equal(aim(player,[close],()=>false),close)
  assert.equal(aim(player,[{...close,z:.6},{...close,z:-2.4}],()=>false),undefined)
  assert.equal(aim(p,[close],()=>true,()=>true),undefined)
  const yard=aim(player,[],()=>false,(x,z)=>Math.abs(x)<.1&&Math.abs(z)<.2)
  assert.ok(yard&&Math.abs(yard.z)<.2)
  assert.equal(aim({...player,drive:true} as Player,[],()=>false,()=>true),undefined)
})
