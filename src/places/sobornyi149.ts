import {Face} from '../masonry.ts'
import type {Place} from './place.ts'

// The corner by Zaitseva faces the Ukraina mall. The front follows
// the matching installation photographed by early 2017.
export const place:Place={
  name:'sobornyi149',
  buildings:[[60908477,{facade:({building,b,top,lod})=>{
    const p=building.p,f=new Face(p[5],p[4],b)
    const side=new Face(p[4],[p[4][0]+f.v,p[4][1]-f.u],b)
    const cube=f.length-2.15,panel=cube-5.9,iron=0x545b5c
    for(const offset of [-3.8,0,3.8]){
      f.box(panel+offset,top-.05,.09,.85,-.29,.1,iron,true)
      if(lod<2)f.box(panel+offset,top,.13,.14,-.24,1.35,iron,true)
    }
    f.box(panel,top+.72,8.5,1.36,-.24,.19,0x23505d,true)
    f.text('АРСЕНАЛ',panel-1.8,top+.73,1.23,-.21)
    f.text('СТРАХУВАННЯ',panel+2.44,top+.81,.56,-.21)
    f.box(cube,top,2.9,3.24,-.24,2.9,0x328e99,true)
    f.text('А',cube,top+.05,3.14,-.21)
    side.text('А',1.69,top+.05,3.14,-.67)
    return false
  }}]]
}
