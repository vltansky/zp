import {Face} from '../masonry.ts'
import type {Place} from './place.ts'
import {tower43} from './scenery/pavlokichkaskaPlan.ts'

// Istorychna 43. Dark unglazed openings and a stack of open landings
// at the street corner. No residential lights, doors or balcony fittings.
export const place:Place={name:'istorychna-tower',buildings:[[tower43,{
  facade({building,ring,b,bottom,y,top,lod}){
    if(building.type!=='construction'||ring.length!==12)return false
    const rise=(top-y-.66)/16
    for(const [i,a] of ring.entries()){
      const f=new Face(a,ring[(i+1)%ring.length],b),w=f.length,m=w/2
      const street=a===building.p[10]||a===building.p[11]
      f.panel(m,bottom,w,top-bottom,0,0xb7a397,b.brick)
      f.panel(m,bottom,w,y+.32-bottom,.035,0x736b66)
      if(w<4)continue
      const width=street?w-5.8:w,n=Math.max(1,Math.floor(width/3.1)),bay=width/n
      const start=a===building.p[11]?5.8:0
      for(let floor=0;floor<16;floor++){
        const h=y+floor*rise
        if(street){
          const x=start?2.85:w-2.85
          f.panel(x,h+.11,3.72,rise-.24,.045,0x372f2b)
          if(lod<2)f.box(x,h,3.94,.17,.16,.2,0x837974,true)
        }
        for(let j=0;j<n;j++){
          const x=start+(j+.5)*bay
          const tall=street&&(j===1||j===n-2)
          f.panel(x,h+(tall?.2:.85),bay*(tall?.74:.58),tall?2.49:1.58,.045,0x392f2c)
          if(!lod&&!tall)f.panel(x,h+.85,.13,1.58,.07,0xa8978a)
        }
      }
    }
    return true
  }
}]]}
