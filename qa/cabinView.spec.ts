import test from 'node:test'
import assert from 'node:assert/strict'
import {cockpits,dialAngle} from '../src/cabinDash.ts'
import {armAngle,pivots,reachOf,wiperBeat} from '../src/cabinGlass.ts'
import {cabin,inCabin} from '../src/cabinView.ts'
import {playerFleet} from '../src/vehiclePose.ts'

test('every player car has a cockpit with the eye behind and between its glass edges',()=>{
  assert.equal(cockpits.length,playerFleet.length)
  for(const c of cockpits){
    const [x,y,z]=c.eye
    assert.ok(y>c.sill[0]&&y<c.brow[0]&&y<c.roof)
    assert.ok(z>c.brow[1]&&c.brow[1]>c.sill[1])
    assert.ok(x<0&&-x<c.side)
  }
})
test('blades stay on the glass through the whole stroke',()=>{
  for(const c of cockpits)for(const storm of [false,true]){
    const {stroke,cycle}=wiperBeat(storm),reach=reachOf(c)
    const slant=Math.hypot(c.brow[0]-c.sill[0],c.brow[1]-c.sill[1])
    assert.ok(cycle>=stroke)
    for(let t=0;t<cycle;t+=.01)for(const pivot of pivots){
      const a=armAngle(t,stroke),x=pivot+Math.cos(a)*reach,y=-.02+Math.sin(a)*reach
      const half=c.half[0]+(c.half[1]-c.half[0])*Math.max(0,y)/slant
      assert.ok(Math.abs(x)<half+.03,`${x} ${half}`)
      assert.ok(y<slant)
    }
    assert.equal(armAngle(0,stroke),armAngle(stroke,stroke))
  }
})
test('needles run clockwise and stay on the dial',()=>{
  assert.ok(dialAngle(0)<0&&dialAngle(.5)===0&&dialAngle(1)>0)
  assert.equal(dialAngle(7),dialAngle(1))
})
test('looking back, walking and fixed frames keep the outside camera',()=>{
  cabin.on=true
  try{
    assert.equal(inCabin({drive:true,rear:false},false),true)
    assert.equal(inCabin({drive:true,rear:true},false),false)
    assert.equal(inCabin({drive:false,rear:false},false),false)
    assert.equal(inCabin({drive:true,rear:false},true),false)
  }finally{cabin.on=false}
  assert.equal(inCabin({drive:true,rear:false},false),false)
})
