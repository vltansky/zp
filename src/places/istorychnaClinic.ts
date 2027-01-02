import {markDoor} from '../doorways.ts'
import {fascia,institutions} from '../institutionPlan.ts'
import {Face} from '../masonry.ts'
import type {Place} from './place.ts'
import {clinic4,clinicDoor} from './scenery/istorychnaClinic.ts'

const blue=0x9fc1d0,trim=0xe9e5da,base=0x556876,steel=0x48586b

function entrance(f:Face,x:number,h:number,label:string,lod:number){
  markDoor(f,'door',x,h)
  f.panel(x,h,6.28,3.23,.023,steel)
  f.pane(x,h+.08,2.14,2.47,.054,5,0x678493)
  for(const side of [-1,1]){
    f.pane(x+2.09*side,h+.61,1.88,1.92,.051,4,0x83a0ac)
    if(!lod){
      for(let k=1;k<7;k++){
        f.panel(x+side*(1.15+k*1.88/7),h+.61,.025,1.92,.064,trim)
        f.panel(x+2.09*side,h+.61+k*1.92/7,1.88,.025,.065,trim)
      }
      f.box(x+side*.14,h+.68,.039,.65,.148,.058,steel)
    }
    f.panel(x+side*1.095,h,.106,2.58,.085,trim)
  }
  f.panel(x,h,.086,2.56,.086,trim)
  f.box(x,h+2.53,6.59,.17,1.62,1.66,steel,true)
  f.panel(x,h+2.69,6.37,.79,.076,base)
  if(lod<2)f.text(label,x,h+2.79,.54,.105,trim,true)
}

export const place:Place={name:'istorychna-clinic',buildings:[[clinic4,{facade({building,b,y,bottom,top,lod,elevation}){
  const i=institutions.get(building),p=building.p
  if(!i||i.kind!=='clinic'||!clinicDoor(building,3)||!clinicDoor(building,4))return false
  for(const [edge,end] of p.entries()){
    const f=new Face(p[(edge+1)%p.length],end,b),w=f.length,x=w/2
    const door=clinicDoor(building,edge)
    f.panel(x,bottom,w,y+.48-bottom,0,base,b.basement)
    f.panel(x,y+.48,w,top-y-.48,0,blue,b.stucco)
    f.box(x,top-.27,w+.23,.29,.22,.23,trim)
    for(let row=0;row<2;row++){
      const n=Math.max(2,Math.round(w/3.05)),sill=y+1.03+row*(top-y)/2
      for(let k=0;k<n;k++){
        const a=w*(k+.5)/n
        if(!row&&door&&Math.abs(a-door.at)<4.24)continue
        f.roomWindow(a,sill,1.88,1.83,.041,(k+row+edge)%12,trim)
        f.box(a,sill-.07,2.04,.076,.14,.15,trim)
      }
    }
    if(door)entrance(f,door.at,elevation(...door.point(0,0)),fascia(i),lod)
  }
  return true
}}]]}
