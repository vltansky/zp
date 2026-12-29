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

test('every driver gets a distinct binnacle and the complete dial face clears the dash',()=>{
  assert.equal(new Set(cockpits.map(c=>c.cluster.style)).size,playerFleet.length)
  for(const c of cockpits){
    const {faceZ,lip}=c.cluster
    // The face tilts back 0.3 radians. Even its upper edge must clear the lip.
    assert.ok(faceZ-.075*Math.sin(.3)>lip)
  }
})

test('the Nexia exterior cover drops below the pedals without moving nearby door panels',async()=>{
  const {footwell}=await import('../src/cabinDash.ts')
  const {BufferGeometry,Float32BufferAttribute}=await import('three')
  const source=new BufferGeometry()
  source.setAttribute('position',new Float32BufferAttribute([-.7644,.7014,-.8494,.7645,.7014,-.8494,-.7644,.7014,1.5732,.7645,.7014,1.5732,-.806,.701,.16],3))
  const inside=footwell(source)!
  assert.ok(inside.attributes.position.getY(0)<.45)
  assert.equal(inside.attributes.position.getY(4),source.attributes.position.getY(4))
  assert.ok(source.attributes.position.getY(0)>.7)
})

test('airborne seeds and precipitation share the occupied vehicle envelope',async()=>{
  const {vehicleShell}=await import('../src/cabinMode.ts')
  const shell={x:0,y:0,z:0,yaw:0,half:0,length:0}
  const player={drive:true,rear:false,x:1,z:2,y:3,yaw:2.1}
  cabin.on=true
  try{
    assert.equal(vehicleShell(player,shell),shell)
    assert.deepEqual(shell,{x:1,z:2,y:4.2,yaw:2.1,half:.86,length:1.75})
    assert.equal(vehicleShell({...player,rear:true},shell),undefined)
    const car={x:5,z:7,u:1,v:0,service:{coach:true}}
    assert.equal(vehicleShell({...player,drive:false,trip:{car}},shell),shell)
    assert.deepEqual(shell,{x:5,z:7,y:4.2,yaw:Math.PI/2,half:1.32,length:6.2})
    assert.equal(vehicleShell({...player,drive:false},shell),undefined)
  }finally{cabin.on=false}
})

test('early cockpit glass survives driver loading without retinting or changing traffic',async()=>{
  const {Group,Mesh,MeshStandardMaterial,BoxGeometry}=await import('three')
  const {playerGlass,fitDriver}=await import('../src/driverSeat.ts')
  const car=new Group(),glass=new MeshStandardMaterial(),shape=new BoxGeometry(1,.3,.02).translate(0,1,0)
  glass.name='Glass'
  shape.computeBoundingBox()
  const pane=new Mesh(shape,glass)
  car.add(pane)
  const panes=playerGlass(car)
  assert.equal(panes.length,1)
  assert.notEqual(pane.material,glass)
  pane.material.opacity=.1
  fitDriver([car],{driver:shape,forward:shape})
  assert.equal(playerGlass(car),panes)
  assert.equal(pane.material.opacity,.1)
  assert.equal(glass.opacity,1)
})
