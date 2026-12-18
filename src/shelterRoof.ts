import {Euler,Quaternion} from 'three'
import {enamel,stopSheet} from './canopySheet.ts'
import {detailFrame} from './detailPlay.ts'
import {shelterPostOffsets,shelterPostWidth,type MapDetail} from './mapDetail.ts'
import type {Batch} from './street.ts'
import type {Elevation} from './types.ts'

const frameSteel=0x435153
const fascia=0x889391
const slope=.066
const eave=2.35

export function drawShelterRoof(batch:Batch,record:MapDetail,roof:NonNullable<MapDetail['shelterRoof']>,height:Elevation,lod:number){
  const {length,depth}=roof
  const [u,v]=shelterPostOffsets(roof)
  const [x,z]=record.p[0],angle=record.angle??0
  const {block,ground,rod,shadow}=detailFrame(batch,record.p[0],angle,height)
  const y=height(x,z)
  const roofY=(offset:number)=>eave+slope*offset
  const tilt=new Quaternion().setFromEuler(new Euler(-Math.atan(slope),-angle,0,'YXZ'))
  batch.stamp(stopSheet,enamel,x,y+eave,z,length,.045,Math.hypot(depth,depth*slope),tilt,fascia)
  for(const p of [-u,u])for(const q of [-v,v]){
    const foot=ground(p,q),head=roofY(q)-.034
    block([p,(head+foot)/2,q],shelterPostWidth,head-foot,shelterPostWidth,frameSteel)
    if(lod===0){
      block([p,foot+.023,q],.145,.046,.145,0x59605d)
      shadow(p,q,.34)
    }
  }
  for(const q of [-depth/2,depth/2])block([0,roofY(q)-.026,q],length,.102,.075,frameSteel)
  if(lod===2)return
  for(const p of [-u,0,u])rod([p,roofY(-depth/2)-.044,-depth/2],[p,roofY(depth/2)-.044,depth/2],.056,frameSteel)
  if(lod===0)shadow(0,0,length*1.05,depth*1.12)
}
