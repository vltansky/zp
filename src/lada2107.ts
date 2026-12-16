import {registerLada} from './parkedLada.ts'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import source from '../assets/lada2107.glb'
import type {Player} from './motion.ts'

export async function lada2107(){
  const {scene:car}=await new GLTFLoader().loadAsync(source)
  car.name='VAZ-2107'
  const wheels=['WheelFrontLeft','WheelFrontRight','WheelRearLeft','WheelRearRight'].map(name=>{
    const wheel=car.getObjectByName(name)
    if(!wheel)throw new Error('Missing Lada wheel: '+name)
    return wheel
  })
  car.traverse(object=>{
    if(!(object instanceof T.Mesh))return
    const materials=Array.isArray(object.material)?object.material:[object.material]
    object.castShadow=materials.every(material=>!material.transparent)
    object.receiveShadow=true
  })
  registerLada(car)
  let roll=0
  return {
    car,
    frame(p:Player,visible:boolean,dt:number,tilt:number){
      car.visible=visible&&p.drive
      if(!p.drive){roll=0;return}
      car.position.set(p.x,p.y,p.z)
      car.rotation.set(tilt,-p.yaw,-p.steer*p.speed*.002,'YXZ')
      roll=(roll+p.speed*dt/.3114)%(Math.PI*2)
      // Wheel pivots are expressed in the source model's Z-up frame.
      for(const [index,wheel] of wheels.entries())wheel.rotation.set(roll,0,index<2?-p.steer:0,'ZXY')
    }
  }
}
