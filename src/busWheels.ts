import * as T from 'three'
import {fittingMaterial} from './carFittings.ts'
import {wheelGeometry} from './carWheels.ts'
import type {Pool,Stage} from './busFleet.ts'
import {lodPools} from './vehicleLod.ts'

// Vehicles that face +X carry their axles along Z.
export const crosswise=(g:T.BufferGeometry)=>g.clone().rotateY(-Math.PI/2)
const white=new T.Color(),tread=new T.Color(0x212124)

export function busWheels(pool:Pool,stage:Stage){
  const wheels=(style:'van'|'coach')=>lodPools(crosswise(wheelGeometry(style)),g=>pool(g,fittingMaterial(),4))
  const shuttle=wheels('van'),coachWheel=wheels('coach')
  const distant=pool(new T.CylinderGeometry(1,1,2,14).rotateX(Math.PI/2),new T.MeshStandardMaterial({roughness:.91}),4)
  const local=new T.Matrix4(),roll=new T.Matrix4()
  return (pose:T.Matrix4,x:number,side:number,coach:boolean,near:boolean,metres:number,tier=0)=>{
    const r=coach?.43:.355,z=coach?.963:.879,half=coach?.147:.116
    if(near)local.identity()
    else local.makeScale(r,r,half)
    if(side<0)local.premultiply(roll.makeRotationY(Math.PI))
    local.premultiply(roll.makeRotationZ(-metres/r)).setPosition(x,r,z*side).premultiply(pose)
    stage(near?(coach?coachWheel:shuttle)[tier]:distant,local,near?white:tread)
  }
}
