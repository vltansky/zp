import {markLift,WheelSupport,type Surface,tracks,trafficCarPose,vehiclePose} from './vehiclePose.ts'
import type {Riders} from './seated.ts'
import {busFleet} from './busFleet.ts'
import {contact} from './contact.ts'
import * as T from 'three'
import {trafficModel} from './streetFleet.ts'
import {capacity,type Motorist,type Traffic} from './traffic.ts'
import type {World} from './geography.ts'
import {lightBlend,nightPower} from './lampGlow.ts'
import {TierMemory,screenRange} from './vehicleLod.ts'
import {eachParked,parkedModel,parkedPose,type Parked} from './vehicle.ts'
import {flashing,indicator,lampFits,trafficLamps} from './trafficLamps.ts'

// Zaporizhzhia street mix around 2015: white and silver dominate, then dark
// and faded Soviet enamels. Repeats weight the common shades.
// Parked cars drawn at once and their reach; pages farther out keep only
// their contact shadows.
const parkedLimit=120,parkedRange=220
const colors=[0xe9e7df,0xe9e7df,0xa9adb0,0xa9adb0,0x4a4d52,0x1d1e21,0x3b2437,0x6e1a22,
  0x8a2a28,0x1f2f4a,0x2b5a63,0xc9b991,0x3d4a32,0x5d84a3,0xb2451f,0xd8c88a].map(n=>new T.Color(n))
const warm=new T.Color(1,.81,.47)
const transform=new T.Matrix4(),pose=new T.Matrix4()
const white=new T.Color(0xffffff),tint=new T.Color()
export function movingCars(w:World,traffic:Traffic,source:T.Group,riders:Riders,models:T.Group[],buses:T.Group,road:Surface){
  const support=new WheelSupport()
  const group=new T.Group()
  const pools=new Map<T.BufferGeometry,T.InstancedMesh>()
  // Render meshes that keep receiving shadows may hand casting to a proxy.
  function pool(g:T.BufferGeometry,m:T.Material,parts:number,shadow=true,receive=shadow){
    let batch=pools.get(g)
    if(!batch){
      batch=new T.InstancedMesh(g,m,(capacity+parkedLimit)*parts)
      batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
      batch.count=0;batch.castShadow=shadow;batch.receiveShadow=receive
      // The local pool follows the player. A sphere computed at the
      // previous teleport would hide vehicles on the other side of town.
      batch.frustumCulled=false
      pools.set(g,batch);group.add(batch)
    }
    return batch
  }
  const shade=pool(new T.PlaneGeometry(6.45,3.46).rotateX(-Math.PI/2),contact(),5,false)
  // Two overlapping soft footprints approximate low beams. Depth testing
  // keeps the light behind bodies and raised kerbs, without point lights.
  const beamMaterial=contact()
  beamMaterial.setValues({...lightBlend,opacity:.68})
  const beams=pool(new T.PlaneGeometry(14,4.7).rotateX(-Math.PI/2),beamMaterial,2,false)
  const stage=(batch:T.InstancedMesh,m:T.Matrix4,color:T.Color)=>{
    batch.setMatrixAt(batch.count,m);batch.setColorAt(batch.count++,color)
  }
  const lamps=trafficLamps(pool,stage)
  const glass=new T.MeshStandardMaterial({color:0x303f45,side:T.DoubleSide,transparent:true,depthWrite:false,roughness:.29,metalness:.1})
  const drawBus=busFleet(pool,stage,riders,glass,buses)
  const fleet=[source,...models].map(car=>trafficModel(car,pool,stage,riders.driver))
  const bounds=new T.Sphere()
  const tiers=new TierMemory<Motorist>(),parkedTiers=new TierMemory<Parked>()
  const nearby:[range:number,car:Parked][]=[]
  const direction=new T.Vector3(),view=new T.Frustum(),projection=new T.Matrix4()
  function update(camera:T.PerspectiveCamera){
    camera.getWorldDirection(direction)
    view.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    const cosine=Math.cos(Math.atan(Math.tan(camera.fov*Math.PI/360)*Math.hypot(camera.aspect,1))+.12)
    for(const batch of pools.values())batch.count=0
    const night=nightPower.value,clock=performance.now()/1000
    for(const car of traffic.cars){
      const {x,z}=car
      const dx=x-camera.position.x,dz=z-camera.position.z,range=Math.hypot(dx,dz)
      // Cull distant traffic while retaining nearby off-camera shadows.
      if(range>55&&dx*direction.x+dz*direction.z<range*cosine)continue
      // Identity follows the seeded car, independent of distance and rank.
      const k=car.shape
      const model=k<.22?0:k<.47?1:k<.61?2:k<.78?3:k<.87?4:k<.93?5:k<.975?6:7
      if(car.service)vehiclePose(pose,w,car)
      else trafficCarPose(pose,w,car,model,road,support)
      if(range>18){
        bounds.center.set(x,pose.elements[13]+1,z);bounds.radius=car.service?5:3
        if(!view.intersectsSphere(bounds))continue
      }
      // Off-screen cars keep their tier, so only on-screen ranges switch it.
      const tier=tiers.pick(car,screenRange(range,camera.fov))
      if(car.service){
        drawBus(car,pose,range,night,view,tier)
        const {coach}=car.service
        stage(shade,transform.makeScale(coach?1.57:1.34,1,coach?1.21:1.11).setPosition(0,.039,0).premultiply(pose),white)
        // The chassis contact alone fades before the outside tires. Share
        // the shadow batch instead of adding four draws per nearby bus.
        if(range<58)for(const side of [-1,1])for(const axle of coach?[2.17,-1.35]:[1.78,-1.78]){
          stage(shade,transform.makeScale(.19,1,.22).setPosition(axle,.043,side*(coach?.98:.88)).premultiply(pose),white)
        }
        if(night>.03)for(const side of [-1,1])stage(beams,transform.makeTranslation(coach?8.7:8.05,.058,side*(coach?.705:.76)).premultiply(pose),tint.copy(warm).multiplyScalar(night*3.8))
        continue
      }
      fleet[model](pose,colors[Math.floor(car.paint*colors.length)],car.metres,tier,car.curvature,car.sweep,support.twist)
      const {head}=lampFits[model],nose=head[0],tail=-lampFits[model].tail[0][0]
      transform.makeScale((nose+tail)/4.2,1,tracks[model][2]/.72).premultiply(pose)
      transform.setPosition(x,road(x,z,support.height)+markLift,z)
      stage(shade,transform,white)
      if(range<55){
        const [front,rear,half]=tracks[model]
        for(const side of [-1,1])for(const axle of [front,-rear]){
          transform.makeScale(.125,1,.148).premultiply(pose)
          transform.setPosition(x+car.u*axle-car.v*side*half,support.contact(axle,side),z+car.v*axle+car.u*side*half)
          stage(shade,transform,white)
        }
      }
      // The footprint starts just ahead of the bumper, centred a little
      // outside each lamp as dipped beams spread toward the kerb.
      if(night>.03)for(const sign of [-1,1])stage(beams,transform.makeTranslation(nose+5.45,.058,sign*(head[2]+.2)).premultiply(pose),tint.copy(warm).multiplyScalar(night*3.8))
      const turn=indicator(car,pose)
      lamps(pose,model,night,car.braking,turn,turn!==0&&flashing(car,clock))
    }
    // Parked rows share the traffic pools. Draw the nearest ones in view;
    // their pages keep the contact shadows and collision blocks. Static cars
    // step down to the simplified meshes a little sooner than moving ones.
    nearby.length=0
    eachParked(car=>{
      const dx=car[0]-camera.position.x,dz=car[2]-camera.position.z,range=Math.hypot(dx,dz)
      if(range>parkedRange||range>55&&dx*direction.x+dz*direction.z<range*cosine)return
      if(range>18){
        bounds.center.set(car[0],car[1]+1,car[2]);bounds.radius=3
        if(!view.intersectsSphere(bounds))return
      }
      nearby.push([range,car])
    })
    if(nearby.length>parkedLimit)nearby.sort((a,b)=>a[0]-b[0]).length=parkedLimit
    for(const [range,car] of nearby){
      const tier=parkedTiers.pick(car,screenRange(range*1.4,camera.fov))
      fleet[parkedModel(car)](parkedPose(pose,car),colors[Math.floor(car[5]*colors.length)%colors.length],0,tier)
    }
    for(const m of pools.values()){
      m.visible=m.count>0
      if(m.count){
        m.instanceMatrix.needsUpdate=true
        m.instanceColor!.needsUpdate=true
      }
    }
    group.visible=traffic.cars.length+nearby.length>0
  }
  return {group,update,glass}
}
