import {entry} from '../fittings.ts'
import {Face} from '../masonry.ts'
import type {Place} from './place.ts'
import {pharmacy} from './scenery/singleStoreyServices.ts'

// The street pavilion at No. 7 is separate from the dark clinic at No. 9.
// No modern opening hours or branding on the historical pharmacy.
export const place:Place={name:'metalurhiv-pharmacy',buildings:[[pharmacy,{facade({building,b,ring,top,bottom,lod,elevation}){
  const door=building.entrances?.[0]
  if(!door)return false
  for(const [i,a] of ring.entries()){
    const f=new Face(a,ring[(i+1)%ring.length],b),w=f.length
    f.panel(w/2,bottom,w,top-bottom,0,0x957544,b.stucco)
    f.box(w/2,top-.28,w+.16,.28,.19,.22,0x60554b)
    const street=a===building.p[1]
    const d=street?Math.hypot(a[0]-door[0],a[1]-door[1]):Infinity
    if(street){
      const h=elevation(...door)
      entry(f,d,h,1.6,building.id,undefined,lod===0)
      f.box(d,h+2.65,4.18,.72,.29,.33,0xf0e8d7)
      f.text('АПТЕКА',d,h+2.81,.4,.31,0x80382b)
    }
    const n=Math.floor(w/4.45)
    for(let j=0;j<n;j++){
      const x=(j+.5)*w/n
      if(Math.abs(x-d)<3.3)continue
      const y=elevation(f.x+f.u*x,f.z+f.v*x)+.87
      f.panel(x,y,2.52,2.13,.035,0xeae3cf)
      f.pane(x,y+.09,2.34,1.95,.061,j,0x7e8480)
      if(lod<2)f.panel(x,y,.085,2.1,.083,0xeae3cf)
    }
  }
  return true
}}]]}
