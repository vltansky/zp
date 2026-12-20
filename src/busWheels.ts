import * as T from 'three'
import {steelRim} from './carFinish.ts'
import type {Pool,Stage} from './busFleet.ts'

// Radius and half-width are scaled independently. The outside lip is at
// z=1 on both sides so the rim never floats beyond the tyre profile.
function profile(points:[number,number][],segments:number){
  return new T.LatheGeometry(points.map(([r,z])=>new T.Vector2(r,z)),segments).rotateX(Math.PI/2)
}

export function busWheels(pool:Pool,stage:Stage){
  const rubber=new T.MeshStandardMaterial({roughness:.91})
  const tyre=pool(profile([[0,-1],[.82,-1],[.96,-.85],[1,-.59],[1,.59],[.97,.84],
    [.88,.97],[.76,1],[.64,.95],[.58,.9],[0,.9]],32),rubber,4)
  const distant=pool(new T.CylinderGeometry(1,1,2,14).rotateX(Math.PI/2),rubber,4)
  const dish=profile([[.61,.92],[.6,1.03],[.55,1.03],[.51,.97],[.42,.95],
    [.29,1.01],[.16,1.03],[.13,1.14],[0,1.14]],32)
  const {position,uv}=dish.attributes
  for(let i=0;i<position.count;i++)uv.setXY(i,.5+position.getX(i)/1.22,.5+position.getY(i)/1.22)
  const hubs=pool(dish,steelRim,4,false)
  const tread=new T.Color(0x212124),alloy=new T.Color(0xeeeae1)
  const local=new T.Matrix4(),roll=new T.Matrix4()
  return (pose:T.Matrix4,x:number,side:number,coach:boolean,near:boolean,metres:number)=>{
    const r=coach?.43:.355,z=coach?.963:.879,half=coach?.147:.116
    local.makeScale(r,r,half)
    if(side<0)local.premultiply(roll.makeRotationY(Math.PI))
    local.premultiply(roll.makeRotationZ(-metres/r)).setPosition(x,r,z*side).premultiply(pose)
    stage(near?tyre:distant,local,tread)
    if(near)stage(hubs,local,alloy)
  }
}
