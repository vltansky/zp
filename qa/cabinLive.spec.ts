import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {cockpits} from '../src/cabinDash.ts'
import {cabins,furnish} from '../src/cabinCars.ts'
import {faces} from '../src/cabinDials.ts'
import {clockAngles,radioText} from '../src/cabinLive.ts'
import {gateOf,gearStick} from '../src/gearStick.ts'

const stickOf=(i=0)=>{
  const made=furnish(cabins[i]).stick!,pose=new T.Matrix4()
  return {made,pose,stick:gearStick(made,new T.MeshBasicMaterial(),pose)}
}

test('every garage car has a gear lever of its own within reach of the right hand',()=>{
  for(const [i,c] of cabins.entries()){
    const {stick}=stickOf(i),[x,y,z]=cockpits[i].eye
    const shoulder=new T.Vector3(x+.17,y-.27,z+.06),far=shoulder.distanceTo(stick.knob)
    assert.ok(far<.62,`${c.style}: the knob is ${far.toFixed(2)} m from the shoulder`)
    assert.ok(stick.mesh.geometry.attributes.position.count>300)
  }
})
test('a change of gear sends the hand out and back, and the lever into the new slot',()=>{
  const {stick}=stickOf()
  let top=0,moved=0
  for(let t=0;t<1.2;t+=1/60){
    const moving=stick.frame(2,1/60,true)
    // The lever stands still until the hand is on it.
    if(moving&&stick.mesh.rotation.x!==-gateOf(1)[1]){moved++;assert.ok(stick.reach>.95||moved>10)}
    top=Math.max(top,stick.reach)
  }
  assert.ok(top>.99&&moved>5)
  assert.equal(stick.reach,0)
  assert.ok(Math.abs(stick.mesh.rotation.x+gateOf(2)[1])<1e-9&&Math.abs(stick.mesh.rotation.z+gateOf(2)[0])<1e-9)
  assert.equal(stick.frame(2,1/60,true),false,'a resting lever asks for no new shadow')
})
test('a bend keeps both hands on the wheel',()=>{
  const {stick}=stickOf()
  for(let t=0;t<1.2;t+=1/60){stick.frame(3,1/60,false);assert.equal(stick.reach,0)}
  // It lets go of the lever at once, without a jump.
  stick.frame(4,.3,true)
  const before=stick.reach
  stick.frame(4,1/60,false)
  assert.ok(before>.9&&stick.reach<before&&stick.reach>before-.15)
})
test('the seven slots of the gate differ and a long frame never leaves it',()=>{
  assert.equal(new Set([0,1,2,3,4,5,6].map(g=>gateOf(g).join())).size,7)
  assert.deepEqual(gateOf(9),gateOf(6))
  const {stick}=stickOf()
  stick.frame(5,9,true)
  assert.ok(stick.reach===0&&Math.abs(stick.mesh.rotation.z+gateOf(5)[0])<1e-9)
})
test('the clock follows the hour and the radio shows the time once it is off',()=>{
  assert.deepEqual(clockAngles(15),[Math.PI/2,0])
  assert.ok(Math.abs(clockAngles(6.5)[1]-Math.PI)<1e-9)
  assert.equal(radioText('',9+5/60),'09:05')
  assert.equal(radioText('',23+59/60),'23:59')
  assert.equal(radioText('KISS FM',12),'KISS FM')
})
test('warning lamps lie on the face, clear of the dials',()=>{
  for(const [name,{lamps,speed,rev}] of Object.entries(faces)){
    assert.equal(lamps?.length,2,name)
    for(const [x,y,w,h] of lamps!){
      assert.ok(x-w/2>0&&x+w/2<1024&&y-h/2>0&&y+h/2<384,name)
      for(const d of [speed,rev])if(d)assert.ok(Math.hypot(x-d.x,y-d.y)>d.r*.9,`${name}: a lamp covers a dial`)
    }
  }
})
