import {coat} from './carFinish.ts'
import {fitWheel,tyreBox} from './carWheels.ts'
import * as T from 'three'
import {loadModel} from './models.ts'
import source from '../assets/lada2107.glb'
import type {Player} from './motion.ts'
import {restOf} from './restPose.ts'
import {spinSpeed} from './wheelBlur.ts'

export async function lada2107(){
  const {scene:car}=await loadModel(source)
  car.name='VAZ-2107'
  const wheels=['WheelFrontLeft','WheelFrontRight','WheelRearLeft','WheelRearRight'].map(name=>{
    const wheel=car.getObjectByName(name)
    if(!wheel)throw new Error('Missing Lada wheel: '+name)
    return wheel
  })
  car.traverse(object=>{
    if(!(object instanceof T.Mesh))return
    const materials=Array.isArray(object.material)?object.material:[object.material]
    for(const m of materials)if(m.name==='CarBody')coat(m,'paint',[.539,.413,.254])
    object.castShadow=materials.every(material=>!material.transparent)
    object.receiveShadow=true
  })
  car.updateMatrixWorld(true)
  for(const wheel of wheels){
    const box=new T.Box3()
    wheel.traverse(o=>{if(o instanceof T.Mesh)tyreBox(o.geometry,o.matrixWorld,box)})
    fitWheel(wheel,'classic',box)
  }
  const axles=wheels.map(wheel=>wheel.getWorldPosition(new T.Vector3()))
  let roll=0,rearRoll=0
  return {
    car,
    frame(p:Player,visible:boolean,dt:number,tilt:number,bank:number,height:number,twist:number){
      car.visible=visible&&p.drive
      if(!p.drive){roll=rearRoll=0;return}
      car.position.set(p.x,height,p.z)
      car.rotation.set(tilt+p.dive,-p.yaw,bank+p.lean,'YXZ')
      // Capped above the blur speed against the wagon-wheel strobe.
      const spin=spinSpeed(p.speed)
      roll=(roll+spin*dt/.3114)%(Math.PI*2)
      if(!p.handbrake)rearRoll=(rearRoll+spin*dt/.3114)%(Math.PI*2)
      // Wheel pivots are expressed in the source model's Z-up frame.
      for(const [index,wheel] of wheels.entries()){
        const {x,y,z}=axles[index]
        restOf(wheel)
        wheel.position.z=y+p.roadContact.suspension.hub(x,z)+(p.compression??0)+p.dive*z-p.lean*x+Math.sign(x*z)*twist
        wheel.rotation.set(index<2?roll:rearRoll,0,index<2?-p.steer:0,'ZXY')
      }
    }
  }
}
