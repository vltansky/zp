import {markDoor} from '../doorways.ts'
import {Face} from '../masonry.ts'
import type {Place} from './place.ts'
import {coveredWalk,domakha} from './scenery/domakha.ts'

const white=0xe1e3db,green=0x639432,frame=0x434f4c

export const place:Place={name:'domakha',buildings:[[domakha,{facade({building,b,ring,bottom,top,lod,elevation}){
  if(ring.length!==4||building.levels!==1)return false
  for(const [i,a] of ring.entries()){
    const f=new Face(a,ring[(i+1)%ring.length],b),w=f.length,x=w/2
    const y=elevation(f.x+f.u*x,f.z+f.v*x)
    f.panel(x,bottom,w,top-bottom,0,white)
    f.panel(x,bottom,w,y+.22-bottom,.02,frame)
    if(a!==building.p[2]&&a!==building.p[3])continue
    f.box(x,top-.23,w+.3,.23,.24,.27,white)
    f.box(x,top-.89,w+.26,.66,.2,.23,green)
    f.panel(x,y,w-.64,top-y-.89,.05,frame)
    const count=a===building.p[2]?14:8,step=(w-.72)/count
    for(let j=0;j<count;j++){
      const u=x+(j+.5-count/2)*step
      f.pane(u,y+.14,step-.065,top-y-1.11,.09,5,0x425758)
      if(!lod)f.box(u-step/2,y,.06,top-y-.89,.12,.08,frame)
    }
    f.panel(x,y+2.28,w-.7,.09,.14,frame)
    if(a!==building.p[2])continue
    if(!lod){
      for(const side of [-1,1])f.box(x+side*.16,y+.87,.045,.6,.19,.09,white)
      markDoor(f,'shop',x,y,{name:building.name,span:[-step,step]})
    }
    // The narrow covered path ends at the canopy, leaving the drive open.
    f.box(x,top-.09,4.65,.52,coveredWalk+.28,coveredWalk+.43,frame,true)
  }
  return true
}}]]}
