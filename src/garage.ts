import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import samara from '../assets/samara.glb'
import tavria from '../assets/tavria.glb'
import nexia from '../assets/nexia.glb'
import {lada2107} from './lada2107.ts'
import type {Player} from './motion.ts'

async function importCar(name:string,url:string,length:number,reversed:boolean){
  const {scene}=await new GLTFLoader().loadAsync(url)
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
    g.computeBoundingBox()
    const bounds=g.boundingBox!,center=bounds.getCenter(new T.Vector3())
    const size=bounds.getSize(new T.Vector3())
    const wheel=url===samara?Math.abs(center.x)>.49&&center.y<.4&&size.z<.7:
      url===tavria?part.material.name==='Material.002':part.material.name==='Wheel'
    const mesh=new T.Mesh(g,part.material)
    mesh.castShadow=!mesh.material.transparent
    mesh.receiveShadow=true
    if(url===samara){
      if(mesh.material.name==='material_12'){
        mesh.material.color.setHex(0xa52b32)
        mesh.material.metalness=.32;mesh.material.roughness=.31
      }else if(mesh.material.color.getHex()===0)mesh.material.color.setHex(wheel?0x242326:0x202731)
    }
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
  }
  return {car,radius}
}

export async function garage(){
  const [classic,nine,zaz,daewoo]=await Promise.all([
    lada2107(),importCar('ВАЗ-2109',samara,4.01,true),
    importCar('ЗАЗ-1102 Таврія',tavria,3.71,false),
    importCar('Daewoo Nexia',nexia,4.24,true)
  ])
  const models=[nine,zaz,daewoo]
  const car=new T.Group()
  let active=0,roll=0
  const choices=[classic.car,...models.map(m=>m.car)]
  car.add(classic.car)
  return {car,classic:classic.car,models,choices,
    frame(p:Player,visible:boolean,dt:number,tilt:number){
      if(active!==p.model){
        // Keep inactive models out of the reflection and shadow passes.
        car.remove(choices[active]);active=p.model;car.add(choices[active]);roll=0
      }
      car.visible=visible&&p.drive
      if(!active){classic.frame(p,visible,dt,tilt);return}
      const {car:body,radius}=models[active-1]
      body.position.set(p.x,p.y,p.z)
      body.rotation.set(tilt,-p.yaw,-p.steer*p.speed*.002,'YXZ')
      roll=(roll-p.speed*dt/radius)%(2*Math.PI)
      for(const wheel of body.children)if(wheel instanceof T.Group){
        wheel.rotation.set(roll,wheel.name.startsWith('WheelFront')?-p.steer:0,0,'YXZ')
      }
    }}
}
