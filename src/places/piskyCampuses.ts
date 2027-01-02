import {markDoor} from '../doorways.ts'
import {institutions} from '../institutionPlan.ts'
import {Face} from '../masonry.ts'
import type {BuildingHooks,Place} from './place.ts'
import {hospital7,school110} from './scenery/piskyCampuses.ts'

const trim=0xe1ded3,base=0x833c32,glass=0x526570
const block:BuildingHooks={facade({building,b,top,bottom,y,elevation,lod}){
  const front=institutions.get(building)?.front
  const p=building.p,school=building.id===school110
  if(!front||p.length!==(school?29:4))return false
  const rows=school?4:3,rise=(top-y-(school?.28:1.2))/rows
  for(const [edge,a] of p.entries()){
    const f=new Face(p[(edge+1)%p.length],a,b),w=f.length,m=w/2
    const entry=edge===(school?17:3)
    const stair=school&&edge===15
    f.panel(m,bottom,w,top-bottom,0,school?0xd6cbb0:0xd5c8b1,b.paint)
    f.panel(m,bottom,w,y+.58-bottom,.016,base,b.basement)
    f.panel(m,top-.23,w,.23,.03,trim)
    if(!school){
      f.panel(m,top-1.37,w,1.36,.04,0xc0c3bf)
      for(let j=1;j<3;j++)f.panel(m,y+rise*j-.12,w,.93,.03,0xa25039)
    }
    const n=school&&edge===19?6:Math.floor(w/2.78)
    for(let k=0;k<n;k++){
      const x=(k+.5)*w/n
      for(let j=0;j<rows;j++){
        if(!j&&entry&&Math.abs(x-front.at)<front.width/2+1)continue
        f.roomWindow(x,y+.86+j*rise,Math.min(2.13,w/n-.58),1.79,.062,(k+j)%12,trim)
      }
    }
    if(stair)for(let j=0;j<4;j++)f.pane(.58,y+1.03+j*rise,.43,.81,.05,5,glass)
    if(!entry)continue
    if(!school)for(let k=0;k<=n;k+=2){
      const x=w*k/n
      if(x<.2||x>w-.2)continue
      f.box(x,bottom,.42,top-bottom,.28,.3,trim)
    }
    const h=elevation(...front.door),x=front.at
    if(!lod)markDoor(f,'door',x,h)
    f.panel(x,h,front.width,2.87,.31,trim)
    for(const side of [-1,1]){
      f.pane(x+side*.51,h+.06,.96,2.36,.36,5,school?glass:0x324d70)
      f.pane(x+side*(front.width/4+.5),h+.81,front.width/2-1.35,1.48,.36,6,glass)
      if(!lod)f.panel(x+side*.11,h+.91,.045,.43,.38,trim)
    }
    f.box(x,h+2.73,front.width+.28,.24,front.out,front.out+.04,school?base:0xa6abae,true)
  }
  return true
}}

export const place:Place={name:'pisky-campuses',buildings:[[school110,block],[hospital7,block]]}
