import {Face} from '../masonry.ts'
import type {Place} from './place.ts'
import {sportsHall} from './scenery/baburkaSports.ts'

export const place:Place={name:'baburka-sports',buildings:[[sportsHall,{
  facade({building,ring,b,bottom,top,lod}){
    if(building.type!=='sports_centre'||ring.length!==4)return false
    for(const [i,a] of ring.entries()){
      const f=new Face(a,ring[(i+1)%4],b),w=f.length
      f.panel(w/2,bottom,w,top-bottom,0,0xb8b7b4)
      f.panel(w/2,top-3.7,w,3.7,.06,0xe7e7e2)
      if(lod===0)for(let x=2;x<w;x+=2)f.panel(x,top-3.7,.04,3.7,.075,0xaaa9a5)
      if(a===building.p[0]||a===building.p[3]){
        f.panel(w/2,top-6.9,w-3,2.2,.04,0x474e54)
        if(lod<2)for(let x=2;x<w-1.5;x+=1.5)f.panel(x,top-6.9,.09,2.2,.065,0x979896)
      }
    }
    return true
  }
}]]}
