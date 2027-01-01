import * as T from 'three'
import {nightPower} from './lampGlow.ts'
import {lampSlots,reversing,trafficLamps} from './trafficLamps.ts'
import {contact,contactStrength} from './contact.ts'
import {markLift,playerFleet,tracks,WheelSupport,type Surface} from './vehiclePose.ts'
import {restOf} from './restPose.ts'
import {spinSpeed} from './wheelBlur.ts'
import type {Motion} from './sampleMotion.ts'
import type {Pose} from './cityWire.ts'

// One dynamic batch for the room's 300 seats. Only active slots change each frame.
export function peerLamps(scene:T.Scene){
  let mesh!:T.InstancedMesh
  const lamps=trafficLamps((geometry,material)=>{
    mesh=new T.InstancedMesh(geometry,material,300*lampSlots)
    mesh.boundingSphere=new T.Sphere()
    mesh.count=0
    scene.add(mesh)
    return mesh
  },(batch,m,color)=>{batch.setMatrixAt(batch.count,m);batch.setColorAt(batch.count++,color)})
  const pose=new T.Matrix4(),axis=new T.Matrix4().makeRotationY(Math.PI/2)
  return {
    reset(){mesh.visible=false;mesh.count=0;mesh.boundingSphere!.makeEmpty()},
    add(body:T.Object3D,model:number,braking:boolean,speed:number){
      if(mesh.count+lampSlots>mesh.instanceMatrix.count)return
      mesh.boundingSphere!.expandByPoint(body.position)
      lamps(pose.makeRotationFromQuaternion(body.quaternion).multiply(axis).setPosition(body.position),playerFleet[model],nightPower.value,braking,0,false,false,reversing(speed))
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
  return (metres:number,dt:number,p:Pose,m:Motion,body?:{dive:number,lean:number})=>{
    const speed=m.vx*Math.sin(p.yaw)-m.vz*Math.cos(p.yaw)
    const lock=Math.abs(speed)>.6?T.MathUtils.clamp(Math.atan(m.spin*(front+rear)/speed),-.62,.62):0
    steer+=((p.steer??lock)-steer)*(1-Math.exp(-dt*18))
    if(dt>0)roll=(roll+spinSpeed(metres/dt)*dt/radius)%(2*Math.PI)
    for(const wheel of wheels){
      const turn=wheel.name.startsWith('WheelFront')?-steer:0
      // The classic's source pivots are Z-up, the other five are Y-up.
      if(classic)wheel.rotation.set(roll,0,turn,'ZXY')
      else{
        wheel.rotation.set(-roll,turn,body?-body.lean:0,'ZYX')
        // The tyres stay on the road while the body dives and leans.
        const rest=restOf(wheel)
        if(body)wheel.position.y=rest.y+body.dive*rest.z-body.lean*rest.x
      }
    }
  }
}

// Ground only the visual clone. The network position must remain independent
// of the local road so curves and bridge transitions do not feed back into motion.
export function groundPeer(floor:WheelSupport,body:T.Object3D,point:T.Vector3,yaw:number,model:number,road:Surface){
  floor.fit(road,point.x,point.y,point.z,Math.sin(yaw),-Math.cos(yaw),playerFleet[model])
  const limit=Math.atan(.21)
  body.position.copy(point)
  if(Math.abs(floor.height-point.y)>.21||Math.abs(floor.pitch)>limit||Math.abs(floor.bank)>limit){
    body.rotation.set(0,-yaw,0)
    return false
  }
  body.position.y=floor.height
  body.rotation.set(floor.pitch,-yaw,floor.bank,'YXZ')
  return true
}

// Use the traffic contact material and a single draw across the 100 nearest-drawn cars.
// Each car uses one soft patch and four tyre cores at the actual axle heights.
export function peerContact(scene:T.Scene){
  const batch=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),contact(true),500)
  batch.name='Peer tyre contact'
  batch.count=0
  batch.boundingSphere=new T.Sphere()
  scene.add(batch)
  const sides=[-1,1] as const
  const pose=new T.Matrix4(),stamp=new T.Matrix4(),alpha=new T.Color(),floor=new WheelSupport()
  const mark=(side:number,axle:number,width:number,length:number,h:number,strength:number)=>{
    stamp.makeScale(width,1,length).setPosition(side,0,-axle).premultiply(pose)
    stamp.elements[13]=h
    batch.setMatrixAt(batch.count,stamp)
    batch.setColorAt(batch.count++,alpha.setScalar(strength))
  }
  return {
    reset(){batch.visible=false;batch.count=0;batch.boundingSphere!.makeEmpty()},
    add(body:T.Object3D,point:T.Vector3,yaw:number,model:number,road:Surface,ghost:boolean){
      if(!groundPeer(floor,body,point,yaw,model,road)||batch.count+5>batch.instanceMatrix.count)return
      const [front,rear,half]=tracks[playerFleet[model]],opacity=ghost?.45:1
      batch.boundingSphere!.expandByPoint(body.position)
      pose.makeRotationFromQuaternion(body.quaternion).setPosition(body.position)
      mark(0,0,half*2+.7,front+rear+2.6,floor.height+markLift,contactStrength(nightPower.value)*opacity)
      for(const side of sides){
        mark(side*half,front,.38,.66,floor.contact(front,side),opacity)
        mark(side*half,-rear,.38,.66,floor.contact(-rear,side),opacity)
      }
    },
    flush(){
      batch.visible=batch.count>0
      if(!batch.visible)return
      batch.boundingSphere!.radius+=3
      for(const attr of [batch.instanceMatrix,batch.instanceColor!]){
        attr.clearUpdateRanges()
        attr.addUpdateRange(0,batch.count*attr.itemSize)
        attr.needsUpdate=true
      }
    }
  }
}
