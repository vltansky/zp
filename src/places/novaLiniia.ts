import {Face} from '../masonry.ts'
import {markDoor} from '../doorways.ts'
import type {Place} from './place.ts'

const green=0x327343,grey=0xcaccbe,steel=0x6e7a77
// The green fascia turns the corner next to FitHaus. The canopy faces
// the eastern parking area. Its depth and the door positions are estimates.
export const place:Place={name:'nova-liniia',buildings:[[380134493,{
  facade({building,ring,b,top,bottom,lod,elevation}){
    if(ring.length!==13||ring[5]!==building.p[5])return false
    for(const [i,a] of ring.entries()){
      const f=new Face(a,ring[(i+1)%ring.length],b),w=f.length,m=w/2
      f.panel(m,bottom,w,top-bottom,0,grey)
      f.panel(m,top-1.32,w,1.32,.04,green)
      f.panel(m,bottom,w,1.6,.03,steel)
      if(i!==5){
        if(lod<2)for(let x=4;x<w;x+=4)f.panel(x,bottom,.08,top-bottom-1.32,.038,0x9b9e96)
        continue
      }
      const grade=(x:number)=>elevation(f.x+x*f.u,f.z+x*f.v)
      f.panel(m,top-4.4,w,3.14,.06,green)
      f.text('НОВА ЛІНІЯ',m,top-4.02,3.26,.115)
      f.box(m,top-5.04,w,.46,4.6,4.65,green,true)
      for(let j=0;j<6;j++){
        const x=w*(j+.5)/6,y=grade(x)
        f.box(x,y,.24,top-5.01-y,4.28,.24,steel)
        if(j===0||j===5)continue
        for(const side of [-1,1])f.pane(x+side*w/24,y+.17,w/12-.15,top-5.3-y,.09,5,0x455b60)
      }
      for(const x of [m-w/6,m+w/6]){
        const y=grade(x)
        f.panel(x,y,3.4,3.45,.16,green)
        for(const side of [-1,1])f.pane(x+side*.79,y+.07,1.45,3.18,.22,5,0x253d45)
        if(!lod)markDoor(f,'door',x,y,{name:building.name})
      }
    }
    return true
  }
}]]}
