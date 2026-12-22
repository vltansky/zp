import type {Face} from '../masonry.ts'
import {intourist} from '../intourist.ts'
import type {Place} from './place.ts'

export const place:Place={name:'intourist',buildings:[[1489174938,{
  facade:({b,ring,top,bottom,lod})=>(intourist(b,ring,top,bottom,lod,entranceFlags),true),
}]]}

// Fourteen short poles on the glass entrance, separate from the roof sign.
// The September close-up shows the cloth blowing to the viewer's right.
function entranceFlags(f:Face,x:number,y:number,lod:number){
  f.box(x,y-.15,10.04,.15,1.09,1.1,0x28404f)
  const steps=lod===0?5:2
  for(let i=0;i<14;i++){
    const u=x+(i-6.5)*.72
    f.box(u,y-.12,.048,2.28,1.04,.06,0xdad9c9)
    for(let j=0;j<steps;j++){
      const point=(k:number,v:number):[number,number,number]=>{
        const t=k/steps,phase=5*t+i*1.73
        return [u+t*.68,y+1.19+v+t*.092*Math.sin(phase),1.02+t*(.19+.11*Math.cos(phase))]
      }
      for(const [row,color] of [0xffcf24,0x176db7].entries()){
        const h=row*.42
        f.poly(point(j,h),point(j+1,h),point(j+1,h+.42),point(j,h+.42),color)
      }
    }
  }
}
