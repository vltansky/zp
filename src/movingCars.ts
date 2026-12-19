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
import {recolor,uploadFrom0} from './instanceTint.ts'

const colors=[0xb8b5af,0xeee8dd,0x314857,0x8c3732,0x36373b,0x939ba5,0x253936,0xc6cfd7,0x504942].map(n=>new T.Color(n))
const lampsAt=[[2.026,2.048,.68,.54],[1.94,1.94,.62,.46],[1.83,1.83,.66,.55],
  [2.04,2.04,.62,.59],[2,2.02,.68,.58],[1.96,2,.63,.56],[2.15,2.16,.75,.68],[1.865,1.84,.61,.612]] as const
const red=new T.Color(.95,.012,.003),warm=new T.Color(1,.81,.47)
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
      batch=new T.InstancedMesh(g,m,capacity*parts)
      batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
      // Pre-allocate instanceColor so shader warm-up compiles USE_INSTANCING_COLOR upfront.
      batch.setColorAt(0,white)
      batch.count=0;batch.castShadow=shadow;batch.receiveShadow=receive
      // The local pool follows the player. A sphere computed at the
      // previous teleport would hide vehicles on the other side of town.
      batch.frustumCulled=false
      pools.set(g,batch);group.add(batch)
    }
    return batch
  }
  const shade=pool(new T.PlaneGeometry(6.45,3.46).rotateX(-Math.PI/2),contact(),5,false)
  const lamps=pool(new T.BoxGeometry(),new T.MeshBasicMaterial(),4,false)
  // Two overlapping soft footprints approximate low beams. Depth testing
  // keeps the light behind bodies and raised kerbs, without point lights.
  const beamMaterial=contact()
  beamMaterial.setValues({...lightBlend,opacity:.68})
  const beams=pool(new T.PlaneGeometry(14,4.7).rotateX(-Math.PI/2),beamMaterial,2,false)
  // A car has about thirty parts and all but the paint stay white. Only
  // changed colours go to the GPU, which halves the uploads per frame.
  const tinted=new Set<T.InstancedMesh>()
  const stage=(batch:T.InstancedMesh,m:T.Matrix4,color:T.Color)=>{
    const i=batch.count++
    batch.setMatrixAt(i,m)
    if(recolor(batch.instanceColor!,i,color))tinted.add(batch)
  }
  const glass=new T.MeshStandardMaterial({color:0x303f45,side:T.DoubleSide,transparent:true,depthWrite:false,roughness:.29,metalness:.1})
  const drawBus=busFleet(pool,stage,riders,glass,buses)
  const fleet=[source,...models].map(car=>trafficModel(car,pool,stage,riders.driver))
  const bounds=new T.Sphere()
  const tiers=new TierMemory<Motorist>()
  const direction=new T.Vector3(),view=new T.Frustum(),projection=new T.Matrix4()
  function update(camera:T.PerspectiveCamera){
    camera.getWorldDirection(direction)
    view.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    const cosine=Math.cos(Math.atan(Math.tan(camera.fov*Math.PI/360)*Math.hypot(camera.aspect,1))+.12)
    for(const batch of pools.values())batch.count=0
    const night=nightPower.value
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
      const [nose,tail,y,width]=lampsAt[model]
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
      for(const sign of [-1,1]){
        if(night>.03){
          stage(lamps,transform.makeScale(.065,.125,model===7?.155:.337).setPosition(nose,y,width*sign).premultiply(pose),tint.copy(warm).multiplyScalar(5*night))
          stage(beams,transform.makeTranslation(7.49,.058,sign*.768).premultiply(pose),tint.copy(warm).multiplyScalar(night*3.8))
        }
        if(night>.03||car.braking)stage(lamps,transform.makeScale(.034,.123,.325).setPosition(-tail,model===7?.598:y,(model===7?.489:width)*sign).premultiply(pose),tint.copy(red).multiplyScalar(car.braking?3.6:night*.78))
      }
    }
    for(const m of pools.values()){
      m.visible=m.count>0
      if(m.count){
        m.instanceMatrix.clearUpdateRanges()
        m.instanceMatrix.addUpdateRange(0,m.count*16)
        m.instanceMatrix.needsUpdate=true
        if(tinted.has(m))uploadFrom0(m.instanceColor!,m.count*3)
      }
    }
    tinted.clear()
    group.visible=traffic.cars.length>0
  }
  return {group,update,glass}
}
