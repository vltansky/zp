import {test} from 'node:test'
import assert from 'node:assert/strict'
import {aim,burnTrail,returnTime} from '../src/poplarBurn.ts'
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
  fire.step(returnTime-4,false)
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

test('a long kerb spreads progressively in both directions past 24 mats',()=>{
  const fire=burnTrail(),list=Array.from({length:35},(_,i)=>bank((i-17)*2.2))
  assert.ok(fire.ignite(list[17],list,0,0))
  assert.ok(!fire.spent(list[0])&&!fire.spent(list[34]))
  for(let i=0;i<110;i++)fire.step(.1,false)
  assert.ok(list.every(fire.spent))
  assert.equal(fire.marks.get(list[0])!.start,fire.marks.get(list[34])!.start)
  fire.step(3,false)
  assert.equal(fire.active.size,0)
})

test('fire passes through the middle of a crossing and into a short overlapping mat',()=>{
  const fire=burnTrail(),a=bank(0),cross={...bank(.5),dx:0,dz:2.5}
  const short={...bank(-.3),dx:.5}
  assert.ok(fire.ignite(a,[a,cross,short],-1,0))
  assert.equal(fire.active.size,3)
  assert.equal(fire.marks.get(cross)!.offset,0)
  assert.ok(fire.marks.get(short)!.start<fire.marks.get(cross)!.start)
})

test('yard fire follows a bend, stops at bare ground and loses pending fronts in rain',()=>{
  const fire=burnTrail(),first={...bank(0),road:false,dx:1.8}
  const cover=(x:number,z:number)=>z===0&&x>=0&&x<=2||x===2&&z>0&&z<=4&&z!==2.5
  assert.ok(fire.ignite(first,[],0,0,cover))
  fire.step(.41,false)
  const path=[...fire.active]
  assert.deepEqual(path.map(b=>[b.x,b.z]),[[0,0],[1,0],[2,0],[2,1],[2,2]])
  fire.step(.01,true)
  assert.equal(fire.active.size,0)
  assert.deepEqual(path.map(fire.spent),[true,true,false,false,false])
})

test('a kerb lights the yard and continues across touching ground to another kerb',()=>{
  const fire=burnTrail(),a=bank(0),b=bank(6),c=bank(10)
  const cover=(x:number,z:number)=>z===0&&x>=1&&x<=6
  assert.ok(fire.ignite(a,[a,b,c],0,0,cover))
  fire.step(2,false)
  assert.ok(fire.cleared(3,0)&&fire.spent(b)&&!fire.spent(c))
  fire.step(returnTime,false)
  assert.equal(fire.yard.size,0)
})
