import {Face} from '../masonry.ts'
import {storefront} from '../facades.ts'
import {displayGlass} from '../shopGlass.ts'
import {surveyBase} from '../surveyedHome.ts'
import type {Place} from './place.ts'

// Overture supplied this roof without a use. The kiosk faces the street
// at the mouth of the market. Leave it unbranded pending 2016 evidence.
export const place:Place={name:'tenisna-market',buildings:[[surveyBase+50662,{
  facade({b,building,ring,bottom,top,elevation,lod}){
    const p=building.p
    if(p.length!==4||Math.hypot(p[0][0]-2777.6,p[0][1]+5213.3)>1)return false
    for(const [i,a] of ring.entries()){
      const f=new Face(a,ring[(i+1)%4],b),w=f.length,x=w/2
      const h=elevation(f.x+x*f.u,f.z+x*f.v)
      f.panel(x,bottom,w,top-bottom,0,0xe1d7c0)
      f.box(x,top-.23,w+.25,.25,.17,.18,0x5c5553)
      if(a===p[1]){
        storefront(f,{name:'',source:building,center:x,width:w-.38,unsigned:true},h,4,3.2,lod===0)
      }else if(a===p[0]||a===p[2]){
        const width=w-1.1
        f.panel(x,h+.48,width,1.84,.027,0x514a47)
        for(let j=0;j<4;j++)displayGlass(f,x+(j-1.5)*width/4,h+.57,width/4-.06,1.66,0,[j,4,width],false,.056)
        f.box(x,h+.45,width+.22,.11,.2,.22,0x6b5546)
      }else continue
      f.box(x,h+2.88,w+.08,.09,.92,.94,0x875347,true)
      f.box(x,h+2.73,w+.08,.15,.92,.06,0x875347)
      if(!lod)for(let s=.28;s<w;s+=.54)f.panel(s,h+2.73,.25,.15,.925,0xe6d3a6)
    }
    return true
  }
}]]}
