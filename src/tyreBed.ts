import * as T from 'three'
import {annualPatch} from './flowerbeds.ts'
import type {Batch} from './street.ts'

// A shared revolved casing keeps the planting hole open. The bands are
// separate rings so the finish can vary without making one mesh per yard.
const casing=new T.LatheGeometry([[.181,.134],[.185,.159],[.248,.173],[.303,.158],[.327,.124],[.327,.009],[.301,-.031],[.181,-.031],[.181,.134]]
  .map(([r,h])=>new T.Vector2(r,h)).reverse(),24)
const lip=new T.TorusGeometry(.198,.012,5,24).rotateX(-Math.PI/2)
const band=new T.CylinderGeometry(.329,.329,.042,24,1,true)
const soil=new T.CylinderGeometry(.185,.185,.116,20)
const rubber=new T.MeshLambertMaterial({side:T.DoubleSide})
casing.name='garden-tyre'
const q=new T.Quaternion()
export function surveyedTyreRim(batch:Batch,x:number,y:number,z:number,r:number,paint:number){
  const scale=r/.327
  batch.stamp(casing,rubber,x,y,z,scale,1.13,scale,q,paint)
  batch.stamp(soil,rubber,x,y+.094,z,scale,1,scale,q,0x594131)
  batch.stamp(band,rubber,x,y+.048,z,scale,1,scale,q,0x77756a)
}
export function tyreBed(batch:Batch,x:number,y:number,z:number,axis:number,tint:number,near:boolean){
  const green=axis<1.6,paint=green?0x478974:0xc9a653
  batch.stamp(casing,rubber,x,y,z,1,1,1,q,paint)
  batch.stamp(soil,rubber,x,y+.079,z,1,1,1,q,0x594131)
  batch.stamp(band,rubber,x,y+.043,z,1,1,1,q,green?0xc7b65a:0x393835)
  if(near){
    batch.stamp(lip,rubber,x,y+.161,z,1,1,1,q,0x393738)
    for(let j=0;j<24;j++){
      const a=axis+j*Math.PI/12,u=Math.sin(a),v=Math.cos(a)
      batch.rod(x+.325*u-.014*v,y+.072,z+.325*v+.014*u,
        x+.325*u+.014*v,y+.13,z+.325*v-.014*u,.013,j%7?0x484937:0x7d744d)
    }
    batch.shadow(x,y,z,1.03)
  }
  annualPatch(batch,x,y+.146,z,axis,.51,tint,near)
}
