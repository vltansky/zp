import {markDoor} from '../doorways.ts'
import {Face} from '../masonry.ts'
import type {Place} from './place.ts'
import {serviceLyceum} from './scenery/serviceLyceumPlan.ts'

const frame=0xf3eee4,glass=0x384656

export const place:Place={name:'serviceLyceum',buildings:[[serviceLyceum,{
  upperBay:edge=>edge===7,
  facade({b,building:{p,name},bottom,top,elevation,lod}){
    if(p.length!==8)return false
    const f=new Face(p[0],p[7],b),w=f.length,m=w/2,g=elevation((p[0][0]+p[7][0])/2,(p[0][1]+p[7][1])/2)
    f.box(m,bottom,w,top-bottom,.18,.2,0xe7be62)
    f.panel(m,bottom,w,g+.53-bottom,.2,0x934830)
    f.panel(m,g-.4,17,4.7,.22,frame)
    for(let i=0;i<13;i++){
      const x=(i+.5)*w/13,centre=Math.abs(i-6)<=2
      for(const floor of [0,1]){
        if(!floor&&centre)continue
        const h=floor?top-3.24:g+1
        f.panel(x,h,2.8,2.35,.21,frame)
        f.pane(x,h+.09,2.62,2.17,.23,6,0x879cac)
        if(lod!==2)for(const d of [-.46,.46])f.panel(x+d,h,.065,2.35,.25,frame)
      }
    }
    for(let i=-4;i<=4;i++){
      const x=m+1.55*i,h=g+(i?.72:0)
      f.panel(x,h,1.41,g+3.14-h,.25,glass)
      f.panel(x,g+2.51,1.43,.08,.27,frame)
    }
    f.box(m,g+3.34,17.2,.93,.71,.74,0x254288)
    if(lod!==2){
      f.text('ЛІЦЕЙ',m,g+3.51,.51,.74,frame)
      f.panel(m,g,.08,2.51,.29,frame)
    }
    if(!lod)markDoor(f,'door',m,g,{name})
    return false
  }
}]]}
