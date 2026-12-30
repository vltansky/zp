import * as T from 'three'
import {nightPower} from './lampGlow.ts'
import {lampSlots,trafficLamps} from './trafficLamps.ts'
import {playerFleet,tracks} from './vehiclePose.ts'
import {spinSpeed} from './wheelBlur.ts'
import type {Motion} from './sampleMotion.ts'
import type {Pose} from './cityWire.ts'

// One dynamic batch for the room's 100 seats. Only active slots change each frame.
export function peerLamps(scene:T.Scene){
  let mesh!:T.InstancedMesh
  const lamps=trafficLamps((geometry,material)=>{
    mesh=new T.InstancedMesh(geometry,material,100*lampSlots)
    mesh.boundingSphere=new T.Sphere()
    mesh.count=0
    scene.add(mesh)
    return mesh
  },(batch,m,color)=>{batch.setMatrixAt(batch.count,m);batch.setColorAt(batch.count++,color)})
  const pose=new T.Matrix4()
  return {
    reset(){mesh.visible=false;mesh.count=0;mesh.boundingSphere!.makeEmpty()},
    add(position:T.Vector3,yaw:number,model:number,braking:boolean){
      if(mesh.count+lampSlots>mesh.instanceMatrix.count)return
      mesh.boundingSphere!.expandByPoint(position)
      lamps(pose.makeRotationY(Math.PI/2-yaw).setPosition(position),playerFleet[model],nightPower.value,braking,0,false)
    },
    flush(){
      mesh.visible=mesh.count>0
      if(!mesh.visible)return
      // Matrices pack shader flags. Bound the car centres plus bumpers and halos.
      mesh.boundingSphere!.radius+=3.5
      for(const a of [mesh.instanceMatrix,mesh.instanceColor!]){
        a.clearUpdateRanges()
        a.addUpdateRange(0,mesh.count*a.itemSize)
        a.needsUpdate=true
      }
    }
  }
}

export function peerWheels(car:T.Object3D,model:number){
  const wheels:T.Object3D[]=[]
  const classic=model===0
  let radius=0
  car.traverse(o=>{
    if(!/^Wheel(Front|Rear)(Left|Right)$/.test(o.name))return
    // A garage clone may inherit the observer's suspension compression.
    if(o.userData.rest)o.position.copy(o.userData.rest)
    radius+=classic?.3114:o.position.y
    wheels.push(o)
  })
  radius=radius/wheels.length||.3
  const [front,rear]=tracks[playerFleet[model]]
  let roll=0,steer=0
  return (metres:number,dt:number,p:Pose,m:Motion)=>{
    const speed=m.vx*Math.sin(p.yaw)-m.vz*Math.cos(p.yaw)
    const lock=Math.abs(speed)>.6?T.MathUtils.clamp(Math.atan(m.spin*(front+rear)/speed),-.62,.62):0
    steer+=((p.steer??lock)-steer)*(1-Math.exp(-dt*18))
    if(dt>0)roll=(roll+spinSpeed(metres/dt)*dt/radius)%(2*Math.PI)
    for(const wheel of wheels){
      const turn=wheel.name.startsWith('WheelFront')?-steer:0
      // The classic's source pivots are Z-up, the other five are Y-up.
      if(classic)wheel.rotation.set(roll,0,turn,'ZXY')
      else wheel.rotation.set(-roll,turn,0,'ZYX')
    }
  }
}
