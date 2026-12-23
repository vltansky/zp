import {resumeLater} from './startupWork.ts'
import {WheelSupport,playerFleet,type Surface} from './vehiclePose.ts'
import {coachwork} from './coachwork.ts'
import {zaporozhets} from './zaporozhets.ts'
import buses from '../assets/minibuses.glb'
import tram from '../assets/tram.glb'
import {streetFleet} from './streetFleet.ts'
import {driveLights} from './driveLights.ts'
import {nitroFlame} from './nitroFlame.ts'
import {coat,contactPatch,fitFinish,steelWheel} from './carFinish.ts'
import {occludeCars} from './carOcclusion.ts'
import {fittings,driverLamps} from './carTrim.ts'
import * as T from 'three'
import {loadModel} from './models.ts'
import samara from '../assets/samara.glb'
import tavria from '../assets/tavria.glb'
import nexia from '../assets/nexia.glb'
import {lada2107} from './lada2107.ts'
import {playerDiscs,spinSpeed} from './wheelBlur.ts'
import type {Player} from './motion.ts'

async function importCar(name:string,url:string,length:number,reversed:boolean){
  const {scene}=await loadModel(url)
  const car=new T.Group()
  car.name=name
  scene.rotation.y+=reversed?Math.PI:0
  const box=new T.Box3().setFromObject(scene,true)
  const scale=length/(box.max.z-box.min.z)
  const shift=box.getCenter(new T.Vector3())
  shift.y=box.min.y
  const parts:T.Mesh[]=[]
  scene.traverse(o=>{if(o instanceof T.Mesh)parts.push(o)})
  const wheels=new Map<string,T.Group>()
  // Bake the three exporters' transforms into metres with forward along -Z.
  // The Samara's hub, rim and tyre are separate meshes without named pivots.
  for(const part of parts){
    if(!(part.material instanceof T.MeshStandardMaterial))throw new Error("Unexpected material in "+name)
    const g=part.geometry
    g.applyMatrix4(part.matrixWorld).translate(-shift.x,-shift.y,-shift.z).scale(scale,scale,scale)
    // The Tavria export rests on one wheel. Level the axles before
    // extracting their pivots, otherwise the right tyres float.
    if(url===tavria)g.rotateZ(-.032).rotateY(-.023).rotateX(.007).translate(0,-.032,0)
    g.computeBoundingBox()
    const bounds=g.boundingBox!,center=bounds.getCenter(new T.Vector3())
    const size=bounds.getSize(new T.Vector3())
    const wheel=url===samara?Math.abs(center.x)>.49&&center.y<.4&&size.z<.7:
      url===tavria?part.material.name==='Material.002':part.material.name==='Wheel'
    const mesh=new T.Mesh(g,part.material.clone())
    mesh.castShadow=!mesh.material.transparent
    mesh.receiveShadow=true
    const m=mesh.material
    if(url===samara){
      if(m.name==='material_12'){
        m.color.setHex(0x852124)
        coat(m,'paint')
      }else if(m.name==='material_23')coat(m,'glass')
      else if(m.name==='StoplightGlass'||m.name==='Light')continue
      else if(m.name==='material_22'){m.opacity=.68;m.color.setHex(0xaaa799)}
      else if(m.name==='HazardGlass'){m.color.setHex(0xc04b0d);m.opacity=.92}
      else if(m.name==='material')m.color.setHex(0x242427)
      // The near-black, quarter-opaque nose strip is exported as fully
      // transmissive. Any visible 2109 then made Three re-render every opaque
      // object into a refraction buffer each frame. Plain blending keeps its tint.
      else if(m.name==='Chrome'&&m instanceof T.MeshPhysicalMaterial)m.transmission=0
      else if(m.name.startsWith('White'))m.color.setHex(0x696660)
      else if(m.color.getHex()===0)m.color.setHex(wheel?0x272526:0x242326)
    }else if(url===tavria){
      if(wheel)m.color.setHex(0x282729)
      else coat(m,'tavria')
    }else if(m.name==='Glass'&&bounds.max.y>1)coat(m,'glass')
    else if(m.name==='Body')coat(m,'aged')
    if(!wheel){car.add(mesh);continue}
    const key='Wheel'+(center.z<0?'Front':'Rear')+(center.x<0?'Left':'Right')
    let pivot=wheels.get(key)
    if(!pivot){
      pivot=new T.Group();pivot.name=key
      wheels.set(key,pivot);car.add(pivot)
    }
    pivot.add(mesh)
  }
  if(wheels.size!==4)throw new Error('Incomplete wheel set for '+name)
  let radius=0
  for(const pivot of wheels.values()){
    const b=new T.Box3().setFromObject(pivot,true)
    const c=b.getCenter(new T.Vector3())
    radius+=(b.max.y-b.min.y)/8
    pivot.position.copy(c)
    for(const child of pivot.children)child.position.copy(c).negate()
    if(url!==nexia)steelWheel(pivot,url===tavria)
  }
  if(url!==nexia)fittings(car,url===tavria)
  return {car,radius}
}

export async function garage(background=false,onAsset?:()=>void){
  const done=<T>(task:Promise<T>)=>task.then(v=>{onAsset?.();return v})
  const [classic,nine,zaz,daewoo,street,transit,tramcar]=await Promise.all([
    done(lada2107()),done(importCar('ВАЗ-2109',samara,4.01,true)),
    done(importCar('ЗАЗ-1102 Таврія',tavria,3.71,false)),
    done(importCar('Daewoo Nexia',nexia,4.24,true)),streetFleet(onAsset),done(loadModel(buses)),done(loadModel(tram))
  ])
  classic.car.traverse(o=>{
    if(o instanceof T.Mesh&&o.material.name==='Windows')coat(o.material,'glass')
  })
  if(background)await resumeLater()
  const compact=zaporozhets()
  const models=[nine,zaz,daewoo,compact]
  const car=new T.Group()
  let active=0,roll=0,rearRoll=0
  const choices=[classic.car,...models.map(model=>model.car)]
  for(const model of [...choices,...street]){coachwork(model);fitFinish(model)}
  if(background)await resumeLater()
  occludeCars([...choices,...street])
  const lights=driveLights(),flame=nitroFlame()
  const support=new WheelSupport()
  const {mesh:shade,update:placeShade}=contactPatch()
  const discs=playerDiscs()
  car.add(classic.car,shade,lights.group,flame.group,discs.mesh)
  let lamps:ReturnType<typeof driverLamps>|undefined
  return {car,buses:transit.scene,tram:tramcar.scene,classic:classic.car,models:[nine.car,zaz.car,daewoo.car,...street,compact.car],choices,
    frame(p:Player,visible:boolean,dt:number,road:Surface){
      if(active!==p.model){
        // Keep inactive models out of the reflection and shadow passes.
        car.remove(choices[active],shade,lights.group,flame.group);active=p.model;car.add(choices[active],shade,lights.group,flame.group);roll=rearRoll=0
      }
      car.visible=visible&&p.drive
      if(!car.visible)return
      // Blurred rims cover the capped spin at speed (wheelBlur.ts).
      const spin=spinSpeed(p.speed)
      lamps??=driverLamps(nine.car)
      lamps(p)
      const {x,y,z,yaw}=p
      support.fit(road,x,y,z,Math.sin(yaw),-Math.cos(yaw),playerFleet[active])
      // Keep the existing grade limit at deck edges. A wheel on another
      // level must not pull the player model away from its collision floor.
      const limit=Math.atan(.21)
      const ride=p.roadContact.suspension
      const pitch=T.MathUtils.clamp(support.pitch,-limit,limit)+ride.pitch
      const bank=T.MathUtils.clamp(support.bank,-limit,limit)+ride.roll
      const height=T.MathUtils.clamp(support.height,y-.21,y+.21)+ride.height
      const {twist}=support
      lights.frame(p,pitch,bank)
      lights.group.position.y=height
      flame.group.position.copy(lights.group.position);flame.group.rotation.copy(lights.group.rotation)
      flame.frame(p,dt)
      placeShade(x,y,z,yaw,playerFleet[active],support,road)
      if(!active){classic.frame(p,visible,dt,pitch,bank,height,twist);discs.update(classic.car,p.speed);return}
      const {car:body,radius}=models[active-1]
      body.position.set(p.x,height,p.z)
      body.rotation.set(pitch+p.dive,-p.yaw,bank+p.lean,'YXZ')
      roll=(roll-spin*dt/radius)%(2*Math.PI)
      if(!p.handbrake)rearRoll=(rearRoll-spin*dt/radius)%(2*Math.PI)
      // Keep tyre contact while the sprung body pitches and rolls.
      for(const wheel of body.children)if(wheel instanceof T.Group){
        wheel.userData.restY??=wheel.position.y
        const {x,z}=wheel.position
        wheel.position.y=wheel.userData.restY+ride.hub(x,z)+p.dive*z-p.lean*x+Math.sign(x*z)*twist
        const front=wheel.name.startsWith('WheelFront')
        wheel.rotation.set(front?roll:rearRoll,front?-p.steer:0,-p.lean-ride.roll,'ZYX')
      }
      discs.update(body,p.speed)
    }}
}
