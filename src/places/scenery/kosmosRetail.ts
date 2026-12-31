import {shopMark} from '../../chains.ts'
import {markDoor} from '../../doorways.ts'
import {Face} from '../../masonry.ts'
import type {BuildingHooks} from '../place.ts'

// Kosmichna 96, August 2016. Silver cassettes wrap the long side on the
// lane. Keep the blue-framed advertising grid free of unverified copy.
export const retail96:BuildingHooks={facade({b,building:{p},bottom,top,lod,elevation}){
  if(p.length!==11)return false
  const blue=0x274b80,alloy=0xadb8c3,trim=0x747c82
  for(const [i,a] of p.entries()){
    const f=new Face(p[(i+1)%p.length],a,b),w=f.length,x=w/2
    const grade=(u:number)=>elevation(f.x+u*f.u,f.z+u*f.v)
    f.panel(x,bottom,w,top-bottom,0,alloy)
    f.box(x,top-.32,w+.07,.32,.086,.1,trim)
    const cols=Math.ceil(w/2.15)
    if(lod<2){
      for(let j=1;j<cols;j++)f.panel(j*w/cols,bottom,.034,top-bottom,.024,trim)
      for(let h=top-1.52;h>bottom;h-=1.32)f.panel(x,h,w,.036,.03,trim)
    }
    if(i===0){
      const span=6.6
      for(let j=0;j<5;j++){
        const d=4+j*span
        f.panel(d,top-10,span,7.21,.07,blue)
        if(lod<2)for(let row=0;row<2;row++){
          f.panel(d,top-9.84+row*3.48,span-.27,3.31,.086,[0x93b0bd,0xb0b6b0,0x8199a6][(j+row)%3])
        }
      }
    }
    if(i!==1)continue
    const door=w*.4,g=grade(door)
    f.box(door,g+3.01,9.25,.54,2.3,2.38,blue,true)
    f.panel(door,g-.12,8.85,3.15,.08,0x303b45)
    for(const s of [-1,1]){
      f.box(door+4.28*s,g-.22,.24,top-g+.17,.28,.32,blue)
      f.pane(door+2.91*s,g+.31,2.53,2.4,.1,5,0x8e999c)
      f.pane(door+.73*s,g+.09,1.31,2.56,.1,4,0x71858f)
    }
    f.box(door,top-2.96,8.8,2.28,.32,.34,blue)
    if(lod<2){
      f.panel(door,top-2.81,5.64,1.97,.345,0xa5363d)
      shopMark(f,'atb',door,top-2.79,5.54,1.92,.36)
    }
    if(!lod)markDoor(f,'shop',door,g,{name:'АТБ',span:[-1.46,1.46]})
  }
  return true
}}
