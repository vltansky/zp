import {Face} from '../masonry.ts'
import type {Place} from './place.ts'

// Wladoff, 28 August 2016. The open frame stands over the narrow end
// of the high wing facing Metalurhiv, not the continuous shop frontage.
export const place:Place={
  name:'sobornyi179',
  buildings:[[430220907,{facade:({building,b,top,lod})=>{
    const f=new Face(building.p[3],building.p[2],b)
    const x=f.length/2,iron=0x55595b,blue=0x1c3554
    const main=new Face(building.p[2],building.p[1],b)
    for(const wall of [main,f]){
      const m=wall.length/2
      wall.box(m,top-.64,2*m+.48,.26,.24,.29,0xe2d8c3,true)
      wall.box(m,top-.38,2*m+.78,.36,.39,.46,0xf0e4cd,true)
      if(!lod)for(let u=.35;u<2*m;u+=.58)wall.box(u,top-.79,.19,.16,.19,.23,0xded3bd)
    }
    for(const sign of [-1,1])main.box(main.length/2+sign*2.44,top-10.7,.36,10.1,.34,.42,0xe3d9c8,true)
    for(const offset of [-2.85,0,2.85]){
      f.box(x+offset,top-.04,.085,1.29,-.34,.085,iron,true)
      if(lod<2)f.box(x+offset,top,.15,.12,-.28,1.45,iron,true)
    }
    for(const y of [.77,1.21])f.box(x,top+y,6.78,.055,-.27,.079,iron,true)
    f.text('ТР',x-2.23,top+.75,1.69,-.2,blue)
    f.text('1558',x+1,top+1.22,1.69,-.2,blue)
    if(lod<2){
      f.text('РАДІО-ТАКСІ',x+1,top+.67,.65,-.19,0xa33829)
      for(const offset of [-.45,.51,1.48,2.45])
        f.box(x+offset,top+1.25,.044,1.12,-.35,.05,iron,true)
    }
    return false
  }}]]
}
