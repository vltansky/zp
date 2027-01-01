import {Face} from '../masonry.ts'
import type {Place} from './place.ts'

// Motorobudivnykiv, 48. The paired pilasters, high stair window and
// stepped head are visible in the archive. The bay pitch and courtyard
// are estimates. See docs/places/aleks.md.
const wall=0x92bee0,trim=0x5486ae,shade=0x355f87,pale=0xe7e6d9,glass=0x74818e
function entry(f:Face,x:number,g:number,y:number,top:number,lod:number){
  f.box(x,g-.18,4.1,top-g+.18,.21,1.54,wall,true)
  f.box(x,top-1.35,4,1.34,.26,1.45,pale,true)
  f.box(x,top-1.52,4.3,.18,.39,1.68,shade,true)
  f.box(x,y+7.49,4.56,.22,.46,1.82,trim)
  f.panel(x,y+3.32,1.81,3.66,.26,trim)
  f.pane(x,y+3.64,1.46,2.99,.31,6,glass)
  f.box(x,y+3.08,5.64,.24,.69,.75,pale)
  f.panel(x,g,2.52,2.93,.25,shade)
  for(const side of [-1,1]){
    f.pane(x+.54*side,g+.09,1.02,2.51,.28,7,glass)
    f.panel(x+1.52*side,y+3.46,.35,2.37,.25,trim)
  }
  if(lod<2){
    f.text('АЛЕКС',x,top-1.13,.82,.3,0x224c92)
    f.panel(x,y+7.95,1.86,.62,.246,trim)
    f.panel(x,y+8.03,1.62,.45,.255,wall)
    f.panel(x,y+3.66,.045,2.96,.32,pale)
    f.panel(x,y+4.6,1.45,.04,.33,pale)
    for(const side of [-1,1])f.panel(x+side*.14,g+.9,.054,.64,.32,pale)
  }
}

export const place:Place={name:'aleks',buildings:[[1011546417,{
  shell({b,building:{p},ring,y,bottom,top,lod,elevation,cap}){
    if(p.length!==16||p[0][0]!==6577.19)return false
    const eaves=y+7.39
    cap(b,ring,eaves,0x928775)
    for(const [i,a] of ring.entries()){
      const f=new Face(a,ring[(i+1)%ring.length],b),w=f.length,m=w/2,front=a===p[1]
      f.panel(m,bottom,w,eaves-bottom,0,wall)
      f.panel(m,y-.52,w,.98,.034,shade)
      if(front||lod<2)f.panel(m,y+3.18,w,.13,.05,trim)
      if(front){
        f.box(m,eaves-.22,w,.22,.21,.25,trim)
        f.poly([0,eaves,.12],[w,eaves,.12],[w,eaves+.9,-2.35],[0,eaves+.9,-2.35],0xb3a78d)
        f.poly([0,eaves,.12],[0,eaves+.9,-2.35],[0,eaves,-2.35],[0,eaves,.12],wall)
        f.poly([w,eaves,.12],[w,eaves,-2.35],[w,eaves+.9,-2.35],[w,eaves,.12],wall)
        f.poly([w,eaves,-2.35],[0,eaves,-2.35],[0,eaves+.9,-2.35],[w,eaves+.9,-2.35],wall)
        entry(f,m,elevation(f.x+f.u*m,f.z+f.v*m),y,top,lod)
      }
      const n=Math.floor(w/3.04)
      for(let j=0;j<n;j++){
        const x=w*(j+.5)/n
        if(front&&Math.abs(x-m)<2.6)continue
        for(const h of [y+1.02,y+4.25]){
          if(!lod)f.panel(x,h-.08,1.61,2.04,.034,pale)
          f.pane(x,h,1.45,1.88,.06,(j+i)%12,glass)
          if(front&&lod===0){
            f.panel(x,h,.045,1.88,.077,pale)
            f.panel(x,h+1.45,1.45,.04,.08,pale)
            f.panel(x,h-.21,1.81,.12,.09,trim)
          }
        }
        if(front&&lod<2){
          f.panel(x,y+6.5,1.56,.23,.05,trim)
          f.panel(x,y+3.59,1.56,.27,.05,trim)
        }
      }
    }
    return true
  }
}]]}
