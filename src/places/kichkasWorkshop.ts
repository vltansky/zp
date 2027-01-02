import {Face} from '../masonry.ts'
import {workshopWall} from '../workshopWall.ts'
import type {Place} from './place.ts'

// August 2016. Only the long southeast wall is visible from the road.
// Keep ordinary workshop bays on the three unobserved elevations.
export const place:Place={name:'kichkas-workshop',buildings:[[311086271,{
  facade({building,ring,b,bottom,top,elevation,lod}){
    if(ring.length!==4||building.height!==8.2||ring[0]!==building.p[3])return false
    for(const [i,a] of ring.entries()){
      const f=new Face(a,ring[(i+1)%4],b),w=f.length
      f.panel(w/2,bottom,w,top-bottom,0,0xdeddd4,b.paint)
      f.panel(w/2,top-.14,w,.14,.05,0x84847b)
      if(i!==0){workshopWall(f,top,1,elevation,lod);continue}
      const bay=w/9
      for(let j=0;j<9;j++){
        const x=(j+.5)*bay
        if(j&&lod!==2)f.panel(j*bay,bottom,.055,top-bottom-.14,.025,0xb4b2a7)
        for(const y of [top-6.05,top-3.25]){
          f.panel(x,y,4.03,1.18,.06,0x595953)
          f.pane(x,y+.07,3.86,1.04,.08,j%8,0x767e80)
          if(!lod)for(let k=-1;k<=1;k++)f.panel(x+k*.97,y,.07,1.18,.1,0x595953)
        }
      }
    }
    return true
  }
}]]}
