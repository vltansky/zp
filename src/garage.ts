import {tuningOf} from './carTuning.ts'
import {district} from './districtBadge.ts'
import {launchHeight} from './games/launch.ts'
import {resumeLater} from './startupWork.ts'
import {WheelSupport,playerFleet,type Surface} from './vehiclePose.ts'
import {coachwork} from './coachwork.ts'
import {smoothBody} from './smoothBody.ts'
import {zaporozhets} from './zaporozhets.ts'
import buses from '../assets/minibuses.glb'
import tram from '../assets/tram.glb'
import {streetFleet} from './streetFleet.ts'
import {bodyDust,dustLoad} from './roadDust.ts'
import {damp,rainfall} from './wetness.ts'
import {driveLights} from './driveLights.ts'
import {nitroFlame} from './nitroFlame.ts'
import {coat,contactPatch,fitFinish} from './carFinish.ts'
import {refit} from './carFittings.ts'
import {fitWheel} from './carWheels.ts'
import {occludeCars} from './carOcclusion.ts'
import {fittings,driverLamps} from './carTrim.ts'
import * as T from 'three'
import {loadModel} from './models.ts'
import {tavriaCar} from './tavria.ts'
import samara from '../assets/samara.glb'
import tavria from '../assets/tavria.glb'
import hunchback from '../assets/zaz965.glb'
import lanos from '../assets/lanos.glb'
import {lanosCar} from './lanos.ts'
import aveo from '../assets/aveo.glb'
import {aveoCar} from './aveo.ts'
import {zaz965Car} from './zaz965.ts'
import nexia from '../assets/nexia.glb'
import {lada2107} from './lada2107.ts'
import {restOf} from './restPose.ts'
import {playerDiscs,spinSpeed} from './wheelBlur.ts'
import type {Player} from './motion.ts'
import {plateDigits} from './personalPlate.ts'
import {coatOf,hexOf,paintCar} from './carPaint.ts'

export async function importCar(name:string,url:string,length:number,reversed:boolean){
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
    let g=part.geometry
    g.applyMatrix4(part.matrixWorld).translate(-shift.x,-shift.y,-shift.z).scale(scale,scale,scale)
    // Every face of the Samara shell is exported flat. Panes stay flat.
    if(url===samara&&part.material.name==='material_12')g=smoothBody(g,{cuts:2})
    g.computeBoundingBox()
    const bounds=g.boundingBox!,center=bounds.getCenter(new T.Vector3())
    const size=bounds.getSize(new T.Vector3())
    const wheel=url===samara?Math.abs(center.x)>.49&&center.y<.4&&size.z<.7:
      part.material.name==='Wheel'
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
      else if(m.name==='material_22'){m.opacity=.3;m.color.setHex(0xaaa799)}
      else if(m.name==='HazardGlass'){m.color.setHex(0xc04b0d);m.opacity=.92}
      else if(m.name==='material')m.color.setHex(0x242427)
      // The near-black, quarter-opaque nose strip is exported as fully
      // transmissive. Any visible 2109 then made Three re-render every opaque
      // object into a refraction buffer each frame. Plain blending keeps its tint.
      else if(m.name==='Chrome'&&m instanceof T.MeshPhysicalMaterial){
        m.transmission=0
      }
      else if(m.name.startsWith('White'))m.color.setHex(0x696660)
      else if(m.color.getHex()===0)m.color.setHex(wheel?0x272526:0x242326)
      // Collapse untextured opaque Samara trim/lens meshes into the shared
      // Fittings material with identical color/roughness so traffic merges
      // them into one draw call instead of 6+ tiny 4-to-56-tri pools.
      if(!wheel&&!m.map&&!m.transparent&&['material','material_13','material_14','Backlight','Hazard','Stoplight'].includes(m.name)){
        refit(mesh,[m.color.getHex(),m.roughness,m.metalness,0,0])
      }
    }else if(m.name==='Glass')coat(m,'glass')
    else if(m.name==='Body')coat(m,'paint',[.041,.056,.1])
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
  let sharedWheel:{geometry:T.BufferGeometry;material:T.Material;side:number}|undefined
  for(const pivot of wheels.values()){
    const b=new T.Box3().setFromObject(pivot,true)
    const c=b.getCenter(new T.Vector3())
    radius+=(b.max.y-b.min.y)/8
    pivot.position.copy(c)
    if(url===nexia){
      for(const child of pivot.children as T.Mesh[]){
        if(!sharedWheel){
          child.geometry.translate(-c.x,-c.y,-c.z)
          child.geometry.computeBoundingBox()
          child.geometry.computeBoundingSphere()
          sharedWheel={geometry:child.geometry,material:child.material as T.Material,side:Math.sign(c.x)}
        }else{
          const oldGeom=child.geometry,oldMat=child.material as T.Material
          child.geometry=sharedWheel.geometry
          child.material=sharedWheel.material
          if(Math.sign(c.x)!==sharedWheel.side)child.rotation.z=Math.PI
          oldGeom.dispose();oldMat.dispose()
        }
        child.position.set(0,0,0)
      }
      continue
    }
    for(const child of pivot.children)child.position.copy(c).negate()
    fitWheel(pivot,'samara',b)
  }
  if(url!==nexia)fittings(car)
  return {car,radius}
}

// coachwork() places opaque lampFace lenses 1.5mm ahead of lower Glass meshes
// on Daewoo Nexia and VAZ-2104; drop the occluded backing meshes so they add
// zero extra draws or z-fighting risk at far LODs.
export function dropLampBacking(car:T.Group){
  if(car.name!=='Daewoo Nexia'&&car.name!=='VAZ-2104')return
  if(!car.getObjectByName('Fittings'))return
  for(const o of [...car.children]){
    if(!(o instanceof T.Mesh)||Array.isArray(o.material)||o.material.name!=='Glass')continue
    o.geometry.computeBoundingBox()
    if(o.geometry.boundingBox!.max.y>=.85)continue
    car.remove(o)
    o.geometry.dispose()
    o.material.dispose()
  }
}

type LoadedCar={car:T.Group;radius:number}
type GarageRest={classic:T.Group;models:T.Group[];aveo:T.Group;buses:T.Group;tram:T.Group}

function createGarageController(
  choices:T.Group[],
  slots:(LoadedCar|undefined)[],
  initialActive:number,
  getClassic:()=>Awaited<ReturnType<typeof lada2107>>|undefined,
  getNine:()=>LoadedCar|undefined
){
  const car=new T.Group()
  let active=initialActive,roll=0,rearRoll=0
  const lights=driveLights(),flame=nitroFlame()
  const deposits=choices.map(()=>1)
  const support=new WheelSupport()
  const {mesh:shade,update:placeShade}=contactPatch()
  const discs=playerDiscs()
  car.add(choices[active],shade,lights.group,flame.group,discs.mesh)
  let lamps:ReturnType<typeof driverLamps>|undefined
  // The parked car reads everything but its own standing pose from the player.
  let place:Player['waiting'],still:Player|undefined
  const parked=(p:Player)=>{
    const at=p.waiting
    if(!at)return
    if(at!==place||!still)still=Object.assign(Object.create(p) as object,{...at,drive:true,speed:0,side:0,steer:0,dive:0,lean:0,braking:false,handbrake:true}) as Player
    place=at
    return still
  }
  const show=(seat:boolean)=>{
    lights.group.visible=seat
    const driver=choices[active].children.find(o=>o.name==='Seated driver')
    if(driver)driver.visible=seat
  }
  let driven:boolean|undefined
  return {car,
    frame(player:Player,visible:boolean,dt:number,road:Surface,dynamic=false){
      const p=player.drive?player:parked(player)??player
      const classic=getClassic()
      const target=p.model===0?(classic?0:active):(slots[p.model-1]?p.model:active)
      if(active!==target){
        // Keep inactive models out of the reflection and shadow passes.
        car.remove(choices[active],shade,lights.group,flame.group);active=target;car.add(choices[active],shade,lights.group,flame.group);roll=rearRoll=0;driven=undefined
      }
      if(p.drive){
        const contact=p.roadContact
        const metres=player.drive?Math.abs(p.speed)*dt:0
        bodyDust.value=deposits[active]=dustLoad(deposits[active]??1,metres,contact.surface,dt,rainfall.value,damp.value)
      }
      car.visible=visible&&p.drive
      if(!car.visible)return
      paintCar(choices[active],hexOf(coatOf(player)),plateDigits(),district(),tuningOf(active))
      if(driven!==player.drive){driven=player.drive;show(driven)}
      // Blurred rims cover the capped spin at speed (wheelBlur.ts).
      const spin=spinSpeed(p.speed)
      const nine=getNine()
      if(nine){lamps??=driverLamps(nine.car);lamps(p)}
      const {x,y,z,yaw}=p
      support.fit(road,x,y,z,Math.sin(yaw),-Math.cos(yaw),playerFleet[active])
      // Keep the existing grade limit at deck edges. A wheel on another
      // level must not pull the player model away from its collision floor.
      const limit=Math.atan(.21)
      const ride=p.roadContact.suspension
      const pitch=T.MathUtils.clamp(support.pitch,-limit,limit)+ride.pitch
      const hit=driven?p.rollHit:undefined
      const bank=T.MathUtils.clamp(support.bank,-limit,limit)+ride.roll+(hit?.angle??0)
      const height=T.MathUtils.clamp(support.height,y-.21,y+.21)+ride.height-(p.compression??0)+(launchHeight.get(p)??0)+(hit?.lift??0)
      const {twist}=support
      lights.group.visible=!!driven&&!hit?.air
      if(lights.group.visible)lights.frame(p,pitch,bank)
      lights.group.position.y=height
      flame.group.position.copy(lights.group.position);flame.group.rotation.copy(lights.group.rotation)
      flame.frame(p,dt,dynamic)
      shade.material.opacity=hit?.air?.22:1
      placeShade(x,y,z,yaw,playerFleet[active],support,road)
      if(!active&&classic){classic.frame(p,visible,dt,pitch,bank,height,twist);discs.update(classic.car,p.speed);return}
      const {car:body,radius}=slots[active-1]!
      body.position.set(p.x,height,p.z)
      body.rotation.set(pitch+p.dive,-p.yaw,bank+p.lean,'YXZ')
      roll=(roll-spin*dt/radius)%(2*Math.PI)
      if(!p.handbrake)rearRoll=(rearRoll-spin*dt/radius)%(2*Math.PI)
      // Keep tyre contact while the sprung body pitches and rolls.
      for(const wheel of body.children)if(wheel instanceof T.Group){
        const {x,y,z}=restOf(wheel)
        wheel.position.y=y+ride.hub(x,z)+(p.compression??0)+p.dive*z-p.lean*x+Math.sign(x*z)*twist
        const front=wheel.name.startsWith('WheelFront')
        wheel.rotation.set(front?roll:rearRoll,front?-p.steer:0,-p.lean-ride.roll,'ZYX')
      }
      discs.update(body,p.speed)
    }}
}

// Fast startup path: load only the starting Tavria (346 KB) and the procedural
// ZAZ-968 before the first frame, then preload the remaining garage and traffic
// models in the background once the city is playable.
export async function starterGarage(background=false){
  const zaz=await tavriaCar(tavria)
  if(background)await resumeLater()
  const compact=zaporozhets()
  for(const model of [zaz.car,compact.car]){coachwork(model);fitFinish(model)}
  if(background)await resumeLater()
  occludeCars([zaz.car,compact.car])
  const placeholder=(name:string)=>{const g=new T.Group();g.name=name;return g}
  const choices=[placeholder('VAZ-2107'),placeholder('ВАЗ-2109'),zaz.car,placeholder('Daewoo Nexia'),compact.car,placeholder('ЗАЗ-965 Запорожець'),placeholder('Daewoo Lanos')]
  const slots:(LoadedCar|undefined)[]=[undefined,zaz,undefined,compact,undefined,undefined]
  let classic:Awaited<ReturnType<typeof lada2107>>|undefined
  let nine:LoadedCar|undefined
  const ctrl=createGarageController(choices,slots,2,()=>classic,()=>nine)
  let rest:Promise<GarageRest>|undefined
  function loadRest(gentle=true){
    return rest??=(async()=>{
      const [c,n,d,old,gold,street,sedan,transit,tramcar]=await Promise.all([
        lada2107(),importCar('ВАЗ-2109',samara,4.01,true),
        importCar('Daewoo Nexia',nexia,4.24,true),zaz965Car(hunchback),lanosCar(lanos),streetFleet(),aveoCar(aveo),loadModel(buses),loadModel(tram)
      ])
      c.car.traverse(o=>{
        if(o instanceof T.Mesh&&o.material.name==='Windows')coat(o.material,'glass')
      })
      if(gentle)await resumeLater()
      const loaded=[c.car,n.car,d.car,...street,old.car,gold.car,sedan]
      for(const model of loaded){
        coachwork(model);dropLampBacking(model);fitFinish(model)
        if(gentle)await resumeLater()
      }
      occludeCars(loaded)
      classic=c;nine=n
      choices[0]=c.car;choices[1]=n.car;choices[3]=d.car;choices[5]=old.car;choices[6]=gold.car
      slots[0]=n;slots[2]=d;slots[4]=old;slots[5]=gold
      return {classic:c.car,models:[n.car,zaz.car,d.car,...street,compact.car],aveo:sedan,buses:transit.scene,tram:tramcar.scene}
    })()
  }
  return {...ctrl,choices,loadRest}
}

export async function garage(background=false,onAsset?:()=>void){
  const done=<T>(task:Promise<T>)=>task.then(v=>{onAsset?.();return v})
  const [classic,nine,zaz,daewoo,old,gold,street,sedan,transit,tramcar]=await Promise.all([
    done(lada2107()),done(importCar('ВАЗ-2109',samara,4.01,true)),
    done(tavriaCar(tavria)),
    done(importCar('Daewoo Nexia',nexia,4.24,true)),done(zaz965Car(hunchback)),done(lanosCar(lanos)),streetFleet(onAsset),done(aveoCar(aveo)),done(loadModel(buses)),done(loadModel(tram))
  ])
  classic.car.traverse(o=>{
    if(o instanceof T.Mesh&&o.material.name==='Windows')coat(o.material,'glass')
  })
  if(background)await resumeLater()
  const compact=zaporozhets()
  const models=[nine,zaz,daewoo,compact,old,gold]
  const choices=[classic.car,...models.map(model=>model.car)]
  for(const model of [...choices,...street,sedan]){coachwork(model);dropLampBacking(model);fitFinish(model)}
  if(background)await resumeLater()
  occludeCars([...choices,...street,sedan])
  const ctrl=createGarageController(choices,models,0,()=>classic,()=>nine)
  return {...ctrl,buses:transit.scene,tram:tramcar.scene,classic:classic.car,models:[nine.car,zaz.car,daewoo.car,...street,compact.car],aveo:sedan,choices}
}
