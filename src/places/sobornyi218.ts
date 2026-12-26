import {shopMark} from '../chains.ts'
import {steps} from '../facades.ts'
import {floorAboveStairToe} from '../entrances.ts'
import {pavilion218,shopStair} from './entrances/sobornyi218.ts'
import {Face} from '../masonry.ts'
import {interiors} from '../retail.ts'
import {displayGlass} from '../shopGlass.ts'
import type {Place} from './place.ts'

// The existing L-shaped footprint wraps the end of no. 218. Only the
// avenue, Metalurhiv and the short return have street-facing displays.
export const place:Place={name:'sobornyi-218',buildings:[[pavilion218,{
  shell:({b,building,ring,y,bottom,lod,cap,elevation})=>{
    const [corner,side,,,,front]=building.p
    const top=y+4.32,frame=0x373638
    cap(b,ring,top,0x676461)
    for(const [i,from] of ring.entries()){
      const f=new Face(from,ring[(i+1)%ring.length],b),w=f.length
      f.panel(w/2,bottom,w,top-bottom,0,0x736c62)
      if(from!==corner&&from!==side&&from!==front)continue
      f.box(w/2,y+3.4,w,.92,.16,.16,frame)
      const count=from===corner?10:Math.round(w/2.1),span=w/count
      const c=w*shopStair.center
      const floor=from===corner?floorAboveStairToe(f.x+c*f.u,f.z+c*f.v,f.u,f.v,elevation,shopStair):y
      if(from===corner){
        if(lod<2)shopMark(f,'colins',c,y+3.5,3.1,.73,.18)
        steps(f,pavilion218,floor,0x918a80)
      }
      for(let j=0;j<count;j++){
        const x=(j+.5)*span
        const door=from===corner&&j===5
        const sill=door?floor-y:.54
        displayGlass(f,x,y+sill,span-.1,3.38-sill,interiors.indexOf('clothes'),undefined,false,.045)
        if(lod<2){
          f.box(x,y+3.03,span,.065,.085,.06,frame)
          f.box(x-span/2+.05,y+.1,.1,3.3,.09,.09,frame)
          if(door)f.box(x,y+sill,.07,3.03-sill,.09,.09,frame)
        }
      }
    }
    return true
  },
}]]}
