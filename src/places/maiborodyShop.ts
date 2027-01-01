import {storefront} from '../facades.ts'
import {Face} from '../masonry.ts'
import type {Place} from './place.ts'

// Single tall room at the Vrotslavska corner. The only visible shop entrance
// is near the east end of the south wall. No legible tenant on the 2016 view.
export const place:Place={name:'maiborody-shop',buildings:[[311086772,{
  facade({building,b,ring,bottom,top,tint,elevation,lod}){
    const p=building.p
    if(p.length!==8||ring[0]!==p[7])return false
    for(const [i,a] of ring.entries()){
      const f=new Face(a,ring[(i+1)%ring.length],b),w=f.length,x=w/2
      f.panel(x,bottom,w,top-bottom,0,tint,b.brick)
      f.panel(x,top-.15,w,.15,.014,0x746c63)
      if(a===p[7]){
        const center=w*.77,width=4.3
        const ground=elevation(f.x+center*f.u,f.z+center*f.v)
        storefront(f,{center,width,name:'',source:building,unsigned:true},ground,building.id,3.38,lod===0)
        f.box(center,ground+2.98,width+.28,.32,1.04,1.08,0xefe9dc,true)
      }else if(a===p[0]){
        const h=elevation(f.x+x*f.u,f.z+x*f.v)
        f.panel(2.2,h,1.6,2.3,.03,0x8d9190)
        for(const at of [w-6,w-4,w-2])f.pane(at,h+.83,1.12,1.88,.044,4,0x747872)
      }
    }
    return true
  }
}]]}
