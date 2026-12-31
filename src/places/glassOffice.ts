import {Face} from '../masonry.ts'
import type {BuildingHooks,Place} from './place.ts'
import {glassOffice} from './scenery/glassPlan.ts'

// The May 2016 street view shows salmon render below a deep projecting
// apron, a pale upper storey and white grilles. The wording is obscured.
const salmon=0xe0947a,pale=0xeec7b0,lime=0xe5ddd3,base=0x896457,cap=0x6f655f
const shell:BuildingHooks['shell']=({building,b,y,bottom,lod})=>{
  const {p}=building,h=y+8.2+.66 // Wall height plus the office roof cap used by roofTop.
  for(const [i,a] of p.entries()){
    const f=new Face(a,p[(i+1)%4],b),w=f.length,m=w/2
    f.panel(m,bottom,w,y+.59-bottom,0,base,b.basement)
    f.panel(m,y+.59,w,3.51,0,salmon,b.stucco)
    f.panel(m,y+4.1,w,h-y-4.1,0,pale,b.stucco)
    f.box(m,h-.11,w+.29,.19,.17,.2,cap)
    if(!i){
      const depth=Math.hypot(p[0][0]-p[3][0],p[0][1]-p[3][1])
      f.box(m,h-.12,w,.12,0,depth,cap)
    }
    const front=i===3,number=i%2?11:6
    f.box(m,y+3.37,w+.28,.71,front?1.11:.21,front?1.16:.25,salmon)
    f.box(m,y+3.9,w+.42,.13,front?1.21:.27,front?1.25:.29,pale)
    for(let j=0;j<number;j++){
      const x=(j+.5)*w/number
      for(let k=0;k<2;k++){
        const sill=y+1.04+k*3.81
        f.box(x,sill-.09,2.05,2.18,.04,.08,base)
        f.pane(x,sill,1.88,2,.062,(k+j)%11,lime)
        if(lod===0){
          f.box(x,sill-.12,2.14,.1,.23,.25,lime)
          f.panel(x,sill,.08,2,.092,lime)
          if(front&&k===1)for(const s of [-1,1])for(let t=1;t<=5;t++){
            f.box(x+s*t*.17,sill,.026,2,.16,.043,lime)
          }
        }
      }
    }
  }
  return true
}
export const place:Place={name:'glassOffice',buildings:[[glassOffice,{shell}]]}
