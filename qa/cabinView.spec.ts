import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {cockpits,gutted} from '../src/cabinDash.ts'
import {cabins,furnish} from '../src/cabinCars.ts'
import {dialAngle} from '../src/cabinDials.ts'
import {leaves,shadeCabin} from '../src/cabinLight.ts'
import {armAngle,pivots,reachOf,wiperBeat} from '../src/cabinGlass.ts'
import {cabin,driverHead,inCabin} from '../src/cabinView.ts'
import {garageFleet} from '../src/vehiclePose.ts'

// The VIP cars bring their own cabins, see vipCabins.spec.ts.
const garage=garageFleet.filter(model=>model<14)

test('every player car has a cockpit with the eye behind and between its glass edges',()=>{
  assert.equal(cockpits.length,garage.length)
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
  for(const c of cabins){
    const {speed}=furnish(c).face
    assert.ok(dialAngle(speed,0)<dialAngle(speed,60)&&dialAngle(speed,60)<dialAngle(speed,120))
    assert.equal(dialAngle(speed,900),dialAngle(speed,9000))
    assert.equal(dialAngle(speed,0),dialAngle(speed,-5))
  }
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

test('every car has its own dashboard and nothing but the wheel hides its dials',()=>{
  assert.equal(new Set(cabins.map(c=>c.style)).size,garage.length)
  for(const [i,c] of cabins.entries()){
    const made=furnish(c),eye=new T.Vector3(...cockpits[i].eye),mesh=new T.Mesh(made.solid,new T.MeshBasicMaterial({side:T.DoubleSide}))
    const {at,w,h,tilt}=c.face
    for(const dial of [made.face.speed,made.face.rev])if(dial)for(const dy of [-.6,0,.6]){
      const on=new T.Vector3((dial.x/1024-.5)*w,(.5-(dial.y+dy*dial.r)/384)*h,.004).applyAxisAngle(new T.Vector3(1,0,0),tilt).add(new T.Vector3(...at))
      const way=on.clone().sub(eye),far=way.length()
      const [hit]=new T.Raycaster(eye,way.normalize(),0,far-.002).intersectObject(mesh)
      assert.ok(!hit,`${c.style}: ${hit?.point.toArray().map(v=>v.toFixed(3))} stands before the dial at ${dy}`)
    }
  }
})

test('a cabin stays light enough to draw and its daylight is traced to the end',()=>{
  for(const c of cabins){
    const {solid,wheel}=furnish(c),position=solid.attributes.position
    const triangles=(position.count+wheel.attributes.position.count)/3
    assert.ok(triangles<80000,`${c.style}: ${triangles}`)
    assert.ok(!Array.from(position.array).some(Number.isNaN))
  }
  const g=furnish(cabins[2]).solid,out=g.attributes.shade.array as Uint8Array
  // Every fortieth triangle is enough to see that light and shade differ.
  const pick=(a:ArrayLike<number>)=>Float32Array.from({length:Math.floor(a.length/360)*9},(_,i)=>a[Math.floor(i/9)*360+i%9])
  const few=new Uint8Array(out.length)
  const step=shadeCabin(cabins[2].tub.openings,[{position:pick(g.attributes.position.array),normal:pick(g.attributes.normal.array),out:few,stride:4,solid:true}])
  let slices=0
  while(!step(20))assert.ok(++slices<3000)
  const seen=few.filter((_,i)=>i%4===1)
  assert.ok(seen.some(v=>v>110)&&seen.some(v=>v>0&&v<60))
})

test('daylight enters a cabin through glass and nowhere else',()=>{
  for(const [i,{tub:{openings:o}}] of cabins.entries()){
    const [x,y,z]=cockpits[i].eye
    assert.ok(leaves(o,[x,y,z],[0,0,-1]),'ahead through the windscreen')
    assert.ok(leaves(o,[x,y-.03,z-.1],[-1,0,0]),'through the door glass')
    assert.ok(!leaves(o,[x,y,z],[0,1,0]),'the roof is shut')
    assert.ok(!leaves(o,[x,.6,z],[-1,0,0]),'the door is shut')
    assert.ok(!leaves(o,[x,.6,z],[0,0,-1]),'the firewall is shut')
  }
})

test('the Nexia loses its old cabin and keeps its doors and roof',()=>{
  const source=new T.BufferGeometry(),tri=(x:number,y:number,z:number)=>[x-.01,y,z,x+.01,y,z,x,y,z-.01]
  source.setAttribute('position',new T.Float32BufferAttribute([...tri(0,.6,0),...tri(-.33,1,-.4),...tri(.82,.7,0),...tri(0,1.36,.3),0,1.3,.3,.02,1.3,.3,0,1.3,.32],3))
  const cut=gutted(source)!,kept=[...cut.inside.getIndex()!.array]
  assert.deepEqual(kept,[6,7,8,9,10,11])
  assert.equal(cut.lining.attributes.position.count,3)
  assert.equal(source.getIndex(),null)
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

test('body roll tips the cabin more than the horizon, wherever the driver looks',()=>{
  const roll=.048,tilt=(q:T.Quaternion)=>new T.Vector3(0,1,0).applyQuaternion(q).angleTo(new T.Vector3(0,1,0))
  for(const yaw of [0,1.2,-2])for(const view of [0,1.35]){
    const body=new T.Quaternion().setFromEuler(new T.Euler(0,-yaw,roll,'YXZ'))
    const look=new T.Quaternion().setFromEuler(new T.Euler(0,-view,0,'YXZ'))
    const head=driverHead(new T.Quaternion(),body,roll,look)
    assert.ok(tilt(head)>.005&&tilt(head)<.015)
    // The road's own slope stays, and the look direction does not turn.
    const slope=driverHead(new T.Quaternion(),body,0,look)
    assert.ok(Math.abs(tilt(slope)-roll)<1e-6)
  }
})
