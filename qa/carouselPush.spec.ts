import assert from 'node:assert/strict'
import test from 'node:test'
import {BoxGeometry,InstancedMesh,Matrix4,MeshBasicMaterial,Scene} from 'three'
import {Carousels} from '../src/carousel.ts'
import {decode,type Pose} from '../src/cityWire.ts'
import {readRide} from '../src/sharedRide.ts'
import {coastSwings,Swing} from '../src/swing.ts'

const relayed=(p:Partial<Pose>)=>readRide(decode(JSON.stringify({
  type:'pose',seq:1,x:2,y:0,z:0,yaw:0,jump:false,model:-1,...p
})) as Pose)

test('a nearby push reaches only its passenger, once, and preserves direction',()=>{
  const rider=new Carousels(),friend=new Carousels()
  const rig=new Swing(0,0,0,0,'disc').place(.3,1,.5)
  const seat=rig.seats[0]
  rig.step(.2,-1)
  const name='Гість 1234',other='Гість 456'
  friend.push(name)
  const push=relayed(friend.fields()),initial=rig.velocity
  rider.receive(other,push,name,seat)
  const faster=rig.velocity
  assert.ok(faster<initial-1)
  rider.receive(other,push,name,seat)
  assert.equal(rig.velocity,faster)
  friend.push(name)
  rider.receive(other,relayed({...friend.fields(),x:6}),name,seat)
  friend.push(other)
  rider.receive(other,relayed(friend.fields()),name,seat)
  assert.equal(rig.velocity,faster)
  for(let i=0;i<10;i++){
    friend.push(name)
    rider.receive(other,relayed(friend.fields()),name,seat)
  }
  assert.equal(rig.velocity,-4)
})

test('nearby discs stay independent and the rider leaving frees the prompt',()=>{
  const scene=new Scene(),rider=new Carousels(),friend=new Carousels()
  function disc(x:number){
    const rig=new Swing(x,0,0,0,'disc').place(0,1,.5).place(Math.PI,1,.5)
    const mesh=new InstancedMesh(new BoxGeometry(),new MeshBasicMaterial(),1)
    scene.add(mesh)
    rig.bind(mesh,0,new Matrix4())
    return rig
  }
  const first=disc(0),next=disc(3.4)
  const source=new Swing(0,0,0,0,'disc').place(0,1,.5).place(Math.PI,1,.5)
  source.step(.3,-1)
  const seat=source.seats[1],name='Гість 7'
  const pose=relayed({...rider.fields(seat),x:seat.x,z:seat.z})
  friend.receive(name,pose,'Гість 8')
  assert.equal(first.guest,name)
  assert.equal(next.guest,undefined)
  assert.equal(pose.carousel,first.seats[1])
  assert.ok(Math.abs(first.seats[1].z-seat.z)<.01)
  const before=first.angle
  coastSwings(.1)
  assert.ok(first.angle<before)
  friend.receive(name,relayed({}),'Гість 8')
  assert.equal(first.guest,undefined)
  friend.receive(name,pose,'Гість 8')
  friend.clear()
  assert.equal(first.guest,undefined)
  scene.clear()
  coastSwings(.1)
})
