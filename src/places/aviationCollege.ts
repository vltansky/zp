import {markDoor} from '../doorways.ts'
import {floorAboveStairToe} from '../entrances.ts'
import {steps} from '../facades.ts'
import {flyFlag,stateFlag} from '../flagCloth.ts'
import {Face} from '../masonry.ts'
import {college,stair} from './entrances/aviationCollege.ts'
import type {Place} from './place.ts'

const pale=0xeeeae0,brick=0xcda786,stone=0x90796c,blue=0x1764a7

// The recessed southern elevation faces Ivanova. The sill and collisions
// follow the same surveyed edge, independent of the slope along the wings.
export const place:Place={name:'aviation-college',buildings:[[college,{
  facade({b,building:{p},ring,top,bottom,lod,elevation}){
    if(p.length!==8)return false
    const face=new Face(p[5],p[4],b),m=face.length*stair.center
    const g=floorAboveStairToe(face.x+m*face.u,face.z+m*face.v,face.u,face.v,elevation,stair)
    const h=(top-g-.52)/4
    for(const [i,a] of ring.entries()){
      const f=new Face(a,ring[(i+1)%ring.length],b),w=f.length,x=w/2
      const front=a===p[5]
      f.panel(x,bottom,w,top-bottom,0,brick,b.brick)
      f.panel(x,bottom,w,g-bottom,.024,stone,b.basement)
      f.box(x,top-.23,w,.23,.24,.26,0x776d66)
      if(w<8)continue
      const n=Math.round(w/3.65)
      for(let k=0;k<4;k++){
        const y=g+k*h+.61
        f.panel(x,y-.14,w,h*.66,.043,0xb58e72)
        for(let j=0;j<n;j++){
          const u=(j+.5)*w/n
          if(front&&!k&&Math.abs(u-x)<6)continue
          const width=w/n*.69
          f.pane(u,y,width,h*.58,.065,(j+3*k)%9,0xc4c5c7)
          if(lod===0)f.panel(u,y,.072,h*.58,.085,pale)
        }
      }
    }
    steps(face,college,g,0x867f7b)
    for(const s of [-3.6,0,3.6]){
      face.panel(m+s,g,2.94,2.86,.07,pale)
      face.pane(m+s,g+.28,2.65,2.42,.09,5,0x7291a0)
      face.panel(m+s,g,.104,2.84,.12,pale)
      face.panel(m+s,g+2.04,2.74,.13,.13,pale)
    }
    face.box(m,g+2.85,12.4,.63,2.4,2.45,pale,true)
    face.panel(m,g+2.91,11.26,.53,2.425,blue)
    face.text('ЗАПОРІЗЬКИЙ АВІАЦІЙНИЙ КОЛЕДЖ',m,g+2.98,.39,2.45,0xffffff)
    for(const s of [-5.32,5.32])face.box(m+s,g,.14,2.85,1.97,.15,0x878989)
    if(!lod)markDoor(face,'door',m,g)
    if(lod<2){
      face.box(m+4.82,g+3.46,.045,1.92,2.21,.05,stone)
      flyFlag(face,m+4.82,g+5.33,2.19,1.15,.74,stateFlag,lod,{wall:true})
    }
    return true
  }
}]]}
