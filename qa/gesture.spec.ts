import test from 'node:test'
import assert from 'node:assert/strict'
import {decode} from '../src/cityWire.ts'
import {Gesture,gestureFields,readGesture,waving} from '../src/gesture.ts'
import {festSeat,partyFields} from '../src/newYear/gifts.ts'
import type {Player} from '../src/motion.ts'

const walker=(more:object={})=>({speed:0,side:0,vertical:0,dancing:false,...more}) as unknown as Player

test('a wave and a dance reach the other player together with the hat and the sparkler',()=>{
  for(const spark of [0,1,3])for(const hat of [false,true])for(const move of [undefined,'wave','dance'] as const){
    const fields=gestureFields(move,partyFields(spark,hat))
    if(!fields){assert.ok(!spark&&!hat&&!move);continue}
    const pose=decode(JSON.stringify({type:'pose',seq:1,x:0,y:0,z:0,yaw:0,model:-1,jump:false,...fields})) as any
    assert.deepEqual({move:undefined,...readGesture(pose)},{move,spark})
    assert.equal(pose.seat,festSeat);assert.equal(pose.cheer,Number(hat))
    // What the previous release does with the same message.
    if(move)assert.ok(!(pose.sip&&pose.sip<=3))
  }
  for(const p of [{},{seat:3,sip:12},{seat:2501,sip:21},{seat:festSeat,sip:999}])assert.equal(readGesture(p).move,undefined)
})
test('a wave ends by itself, a dance ends with a step, a car or a cigarette',()=>{
  const g=new Gesture(),p=walker()
  assert.ok(g.start('wave',walker({speed:3}),0));g.frame(p,waving-1,true);assert.equal(g.move,'wave')
  g.frame(p,waving,false);assert.equal(g.move,undefined)
  assert.ok(!g.start('dance',walker({speed:3}),0)&&!g.start('wave',walker({drive:true}),0)&&!g.start('dance',walker({swim:{}}),0))
  for(const [next,busy] of [[{speed:1},false],[{drive:true},false],[{vertical:3},false],[{},true]] as const){
    assert.ok(g.start('dance',p,0));g.frame(p,1e6,false);assert.ok(p.dancing)
    const later=walker(next)
    g.frame(later,1e6,busy);assert.equal(g.move,undefined);assert.equal(later.dancing,false)
  }
})
