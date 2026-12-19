import {steps} from './facades.ts'
import {riser,tread} from './entrances.ts'
import type {Face} from './masonry.ts'
import {sonechkoBuilding,sonechkoRail,sonechkoStair} from './sonechkoPlan.ts'

const slate=0x4b5660,rail=0x898b81
export function sonechkoEntrance(f:Face,x:number,mean:number,top:number,lod:number){
  const stair=sonechkoStair,y=mean+stair.rise
  steps(f,sonechkoBuilding,mean,0xa29280)
  f.box(x,y,1.83,2.35,.1,.13,0x625348)
  f.box(x,y+.065,1.62,2.19,.149,.08,slate)
  f.pane(x,y+1.25,1.36,.82,.155,3,0xb7b6a5)
  f.box(x,y+2.45,2.69,.16,1.12,1.18,0x8c8780,true)
  f.roomWindow(x,top-2.91,1.8,1.6,.06,3,0xffffff)
  for(const side of [-1,1]){
    const u=x+side*sonechkoRail
    const last=stair.count-1,d=stair.landing+tread*last
    for(const step of [0,1,last]){
      const out=step?stair.landing+tread*step:.24
      f.box(u,y-step*riser,.05,.88,out+.024,.048,rail,true)
    }
    f.box(u,y+.83,.054,.05,stair.landing,stair.landing-.24,rail,true)
    for(const h of [.83,.88])
      f.poly([u-.027,y+h,stair.landing],[u+.027,y+h,stair.landing],
        [u+.027,y+h-riser*last,d],[u-.027,y+h-riser*last,d],rail)
    for(const at of [-.027,.027]){
      const a=u+at
      f.poly([a,y+.83,stair.landing],[a,y+.83-riser*last,d],[a,y+.88-riser*last,d],[a,y+.88,stair.landing],rail)
    }
  }
  if(lod<2){
    f.box(x-1.37,y+1.51,.74,.36,.11,.08,0x254873)
    f.text('№42',x-1.37,y+1.58,.145,.116,0xf4e9cc)
  }
  return {x,half:1.65}
}
