import {vehiclePose} from './vehiclePose.ts'
import type {Riders} from './seated.ts'
import {busFleet} from './busFleet.ts'
import {contact} from './contact.ts'
import * as T from 'three'
import {cars} from './vehicle.ts'
import {capacity,type Traffic} from './traffic.ts'
import type {World} from './geography.ts'
import {nightPower} from './lampGlow.ts'

const ivory=0xb8b5af
const colors=[0xb8b5af,0xeee8dd,0x314857,0x8c3732,0x36373b,0x939ba5,0x253936,0xc6cfd7,0x504942].map(n=>new T.Color(n))
const vans=[0xe7e6de,0x1f4a9b,0xc5c6c0,0xe2ae29,0xf0eee6].map(n=>new T.Color(n))
const red=new T.Color(.95,.012,.003),warm=new T.Color(1,.81,.47)
const transform=new T.Matrix4(),pose=new T.Matrix4()
const white=new T.Color(0xffffff),tint=new T.Color()
// Geometry and textures belong to the loaded player's GLB. The two close
// traffic slots must own only their paint and wheel pivots, so parked
// instances and the driven car cannot change colour or spin in sympathy.
function classic(source:T.Group){
  const car=source.clone()
  const wheels=['WheelFrontLeft','WheelFrontRight','WheelRearLeft','WheelRearRight'].map(name=>car.getObjectByName(name)!)
  const body=car.getObjectByName('Car_CarBody_0') as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>
  body.material=body.material.clone()
  const align=new T.Matrix4().makeRotationY(-Math.PI/2)
  car.matrixAutoUpdate=false
  function drive(pose:T.Matrix4,color:T.Color,distance:number){
    car.matrix.multiplyMatrices(pose,align)
    car.matrixWorldNeedsUpdate=true
    body.material.color.copy(color)
    for(const wheel of wheels)wheel.rotation.set(distance/.3114,0,0,'ZXY')
    car.visible=true
  }
  return {car,drive}
}

export function movingCars(w:World,traffic:Traffic,source:T.Group,riders:Riders,models:{car:T.Group;radius:number}[]){
  const group=new T.Group()
  const align=new T.Matrix4().makeRotationY(-Math.PI/2)
  // Two nearby slots share geometry with the garage. Choose by stable
  // vehicle seed so overtaking never exchanges the two cars' bodies.
  const slots=Array.from({length:2},()=>[classic(source),...models.map(model=>{
    const car=model.car.clone()
    car.matrixAutoUpdate=false
    return {car,drive(pose:T.Matrix4,_color:T.Color,distance:number){
      car.matrix.multiplyMatrices(pose,align);car.matrixWorldNeedsUpdate=true
      for(const wheel of car.children)if(wheel instanceof T.Group)wheel.rotation.x=-distance/model.radius
      car.visible=true
    }}
  })])
  const classics=slots.flat()
  for(const c of classics)group.add(c.car)
  const pools=new Map<T.BufferGeometry,T.InstancedMesh>()
  function pool(g:T.BufferGeometry,m:T.Material,parts:number,shadow=true){
    let batch=pools.get(g)
    if(!batch){
      batch=new T.InstancedMesh(g,m,capacity*parts)
      batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
      batch.count=0;batch.castShadow=shadow;batch.receiveShadow=shadow
      // The local pool follows the player. A sphere computed at the
      // previous teleport would hide vehicles on the other side of town.
      batch.frustumCulled=false
      pools.set(g,batch);group.add(batch)
    }
    return batch
  }
  // Read local component pivots once from the same models used on kerbs.
  // Body, windows and wheels retain shared geometry across both variants.
  function model(estate:boolean,near:boolean,minibus=false){
    const template=cars([[0,0,0,0,0,0,0,estate?.2:.5]],false,near,minibus)
    const parts:{batch:T.InstancedMesh;matrix:T.Matrix4;paint:boolean;color:T.Color;hubX?:number}[]=[]
    for(const source of template.children)if(source instanceof T.InstancedMesh){
      const batch=pool(source.geometry,source.material,138)
      for(let i=0;i<source.count;i++){
        const matrix=new T.Matrix4(),color=new T.Color()
        source.getMatrixAt(i,matrix);source.getColorAt(i,color)
        const hubX=color.getHex()===0x353636?(matrix.elements[12]>0?1.34:-1.4):undefined
        parts.push({batch,matrix,paint:color.getHex()===ivory,color,hubX})
      }
      source.dispose()
    }
    return parts
  }
  const variants=[false,true].map(near=>[model(false,near),model(true,near),model(false,near,true)])
  const shade=pool(new T.PlaneGeometry(6.45,3.46).rotateX(-Math.PI/2),contact(),5,false)
  const lamps=pool(new T.BoxGeometry(),new T.MeshBasicMaterial(),4,false)
  // Two overlapping soft footprints approximate low beams. Depth testing
  // keeps the light behind bodies and raised kerbs, without point lights.
  const beamMaterial=contact()
  beamMaterial.blending=T.AdditiveBlending;beamMaterial.opacity=.68
  const beams=pool(new T.PlaneGeometry(14,4.7).rotateX(-Math.PI/2),beamMaterial,2,false)
  const stage=(batch:T.InstancedMesh,m:T.Matrix4,color:T.Color)=>{
    batch.setMatrixAt(batch.count,m);batch.setColorAt(batch.count++,color)
  }
  const glass=new T.MeshStandardMaterial({color:0x303f45,side:T.DoubleSide,transparent:true,depthWrite:false,roughness:.29,metalness:.1})
  const drawBus=busFleet(pool,stage,riders,glass)
  const turn=new T.Matrix4(),shift=new T.Matrix4()
  const direction=new T.Vector3(),view=new T.Frustum(),projection=new T.Matrix4()
  function update(camera:T.PerspectiveCamera){
    camera.getWorldDirection(direction)
    view.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    const cosine=Math.cos(Math.atan(Math.tan(camera.fov*Math.PI/360)*Math.hypot(camera.aspect,1))+.12)
    for(const batch of pools.values())batch.count=0
    const night=nightPower.value
    for(const c of classics)c.car.visible=false
    const near=traffic.cars.filter(c=>{
      const x=c.x-camera.position.x,z=c.z-camera.position.z,d=Math.hypot(x,z)
      return c.shape>.685&&c.shape<.906&&d<52&&(d<8||x*direction.x+z*direction.z>d*cosine)
    })
    const rangeSq=(c:typeof near[number])=>(c.x-camera.position.x)**2+(c.z-camera.position.z)**2
    near.sort((a,b)=>rangeSq(a)-rangeSq(b))
    for(const car of traffic.cars){
      const {x,z}=car
      const dx=x-camera.position.x,dz=z-camera.position.z,range=Math.hypot(dx,dz)
      // Keep off-camera shadow casters within the local shadow volume.
      if(range>55&&dx*direction.x+dz*direction.z<range*cosine)continue
      vehiclePose(pose,w,car)
      if(car.service){
        drawBus(car,pose,range,night,view)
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
      stage(shade,transform.makeTranslation(0,.039,0).premultiply(pose),white)
      const variant=car.shape<.144?2:car.shape<.42?1:0
      const palette=variant===2?vans:colors
      const color=palette[Math.floor(car.paint*palette.length)]
      const rotation=-car.metres/.315
      const detailed=slots[near.indexOf(car)]?.[Math.floor(car.paint*(models.length+1))]
      if(detailed)detailed.drive(pose,color,car.metres)
      else for(const part of variants[range<39?1:0][variant]){
        if(part.hubX!==undefined){
          const dx=part.hubX
          turn.makeRotationZ(rotation).premultiply(shift.makeTranslation(dx,.32,0)).multiply(shift.makeTranslation(-dx,-.32,0))
          transform.multiplyMatrices(turn,part.matrix).premultiply(pose)
        }else transform.multiplyMatrices(pose,part.matrix)
        stage(part.batch,transform,part.paint?color:part.color)
      }
      for(const sign of [-1,1]){
        if(night>.03){
          stage(lamps,transform.makeScale(.065,.125,.337).setPosition(detailed?2.026:variant===2?2.237:2.198,detailed?.68:.564,.541*sign).premultiply(pose),tint.copy(warm).multiplyScalar(5*night))
          stage(beams,transform.makeTranslation(7.49,.058,sign*.768).premultiply(pose),tint.copy(warm).multiplyScalar(night*3.8))
        }
        if(night>.03||car.braking)stage(lamps,transform.makeScale(.034,.123,.325).setPosition(detailed?-2.048:-2.27,detailed?.704:.64,.56*sign).premultiply(pose),tint.copy(red).multiplyScalar(car.braking?3.6:night*.78))
      }
    }
    for(const m of pools.values()){
      m.visible=m.count>0
      if(m.count){
        m.instanceMatrix.needsUpdate=true
        m.instanceColor!.needsUpdate=true
      }
    }
    group.visible=traffic.cars.length>0
  }
  return {group,update,glass}
}
