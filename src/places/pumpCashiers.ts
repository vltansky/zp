import {Face} from '../masonry.ts'
import {peremohy74a} from './scenery/peremohy74a.ts'
import type {BuildingHooks,Place} from './place.ts'

// Low cashier at the closed end of the canopy. The width of the dark
// window strip is estimated. The photographs do not fix a public door.
function kiosk(edge:number,stripe?:number):BuildingHooks{
  return {facade({building,b,ring,bottom,top,lod,elevation}){
    if(ring.length!==4||building.levels!==1)return false
    for(const [i,a] of ring.entries()){
      const f=new Face(a,ring[(i+1)%4],b),w=f.length,x=w/2
      f.panel(x,bottom,w,top-bottom,0,0xd6d6cc)
      f.box(x,top-.18,w+.04,.18,.08,.1,0x858f96,true)
      if(stripe)f.panel(x,top-.86,w,.48,.02,stripe)
      const grade=elevation(f.x+x*f.u,f.z+x*f.v)
      f.panel(x,bottom,w,grade+.36-bottom,.01,0x8a9190)
      if(a!==building.p[edge])continue
      const span=Math.min(1.18,w/6)
      f.panel(x,grade+.76,4*span,1.6,.04,0x41474b)
      if(lod<2)for(let k=0;k<4;k++)f.pane(x+span*(k-1.5),grade+.84,span-.065,1.45,.06,4,0x6d828d)
    }
    return true
  }}
}

export const place:Place={name:'pump-cashiers',buildings:[
  [354356649,kiosk(1)],[-1747386750,kiosk(1)],[224768807,kiosk(0)],[109373803,kiosk(3)],
  [peremohy74a,kiosk(3,0xb62e28)],[355160902,kiosk(2,0xb62e28)],[113418402,kiosk(3)],[113418405,kiosk(1,0x204582)]
]}
