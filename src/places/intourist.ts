import {Face} from '../masonry.ts'
import {intourist,podium,portal} from '../intourist.ts'
import {hotelId,podiumId} from '../outlines.ts'
import type {Elevation} from '../types.ts'
import type {Place} from './place.ts'

export const place:Place={name:'intourist',buildings:[
  [hotelId,{facade:({b,ring,top,bottom,lod,elevation})=>{
    intourist(b,ring,top,bottom,lod)
    if(lod<2)terrace(new Face(ring[0],ring[1],b),lod,elevation)
    return true
  }}],
  [podiumId,{facade:({b,ring,top,bottom,y,lod,elevation})=>{
    // The tower stands against the longest side away from the avenue.
    podium(b,ring,top,bottom,lod,(p,q)=>wall(p[0],p[1])&&wall(q[0],q[1]))
    const i=ring.findIndex((p,j)=>{const q=ring[(j+1)%ring.length];return !wall(q[0],q[1])&&wall(p[0],p[1])&&p[1]>1170})
    if(i<0)return true
    const f=new Face(ring[i],ring[(i+1)%ring.length],b)
    portal(f,f.length/2,y,top,lod,elevation)
    flags(f,f.length/2,top,lod)
    return true
  }}],
]}
// Points of the tower's avenue side.
const wall=(x:number,z:number)=>Math.hypot(x-2062.6,z-1180.69)<.2||Math.hypot(x-2033.12,z-1156.35)<.2

// A row of short poles over the portal. The panorama shows different national
// flags: the colour pairs follow it left to right, emblems are left out.
const cloth=[[0x1f3f8f,0x1f3f8f],[0xc23a34,0xe9e7e0],[0xe9e7e0,0x3f73b8],[0xe9e7e0,0x3f73b8],[0xd03a36,0xd03a36],[0xc8342f,0xc8342f],[0xb8332c,0x3b3532],[0xd23b34,0xd9b23a],[0x2f6b3c,0xc23a34],[0xffcf24,0x176db7]]
function flags(f:Face,x:number,y:number,lod:number){
  const steps=lod===0?5:2
  for(const [i,pair] of cloth.entries()){
    const u=x+(i-(cloth.length-1)/2)*.95
    f.box(u,y-.12,.05,2.9,-.4,.06,0xdad9c9,true)
    for(let j=0;j<steps;j++){
      const point=(k:number,v:number):[number,number,number]=>{
        const t=k/steps,phase=5*t+i*1.73
        return [u+t*.82,y+1.75+v+t*.092*Math.sin(phase),-.4+t*(.12+.11*Math.cos(phase))]
      }
      for(const [row,color] of pair.entries()){
        const h=row*.45
        f.poly(point(j,h),point(j+1,h),point(j+1,h+.45),point(j,h+.45),color)
        f.poly(point(j+1,h),point(j,h),point(j,h+.45),point(j+1,h+.45),color,.9)
      }
    }
  }
}

// Summer café along the glass: white parasols, clipped bushes, cane chairs and
// the restaurant door. Positions are read from the panorama within about a metre.
const awning=(f:Face,c:number,y:number,d:number)=>{
  const r=1.55,ring=[[-r,r],[r,r],[r,-r],[-r,-r]]
  f.box(c,y,.06,2.7,d+.03,.06,0x4a4a48,true)
  for(const [i,[u,e]] of ring.entries()){
    const [s,t]=ring[(i+1)%4]
    f.poly([c+u,y+2.35,d+e],[c+s,y+2.35,d+t],[c,y+2.95,d],[c,y+2.95,d],0xf1efe8)
    f.poly([c+s,y+2.35,d+t],[c+u,y+2.35,d+e],[c,y+2.94,d],[c,y+2.94,d],0xd9d6cc,.8)
  }
}
const parasols=[19.5,23.2,26.9,30.6,37.6,41.4,45.2,49],door=13
function terrace(f:Face,lod:number,elevation:Elevation){
  const at=(x:number,d:number)=>elevation(f.x+f.u*x-f.v*d,f.z+f.v*x+f.u*d)
  for(const [i,x] of parasols.entries()){
    const y=at(x,2.3)
    awning(f,x,y,2.3)
    if(lod)continue
    f.box(x+.1,y+.7,.8,.05,2.9,.8,0x9a7b58,true);f.box(x+.1,y,.08,.7,2.54,.08,0x4a4a48,true)
    for(const s of [-1,1]){
      f.box(x+.1+s*.75,y,.52,.44,2.76,.52,0xb09a78,true)
      f.box(x+.1+s*.98,y+.44,.08,.42,2.76,.52,0xb09a78,true)
    }
    bush(f,x+1.85,at(x+1.85,3.5),3.5,i%4===3?2:1)
  }
  const y=at(door,.6)
  f.box(door,y+2.5,5.2,.62,.34,.3,0x241f1d,true)
  f.text('КОРЧМА',door+1.5,y+2.66,.26,.36,0xd9d2c4)
  f.panel(door,y,5,2.5,.14,0x1b2230)
  for(let i=0;i<4;i++){
    f.panel(door-1.8+i*1.2,y+.1,1,2.28,.16,0x3c5868)
    if(!lod)f.box(door-1.8+i*1.2+(i%2?-.36:.36),y+.9,.04,.5,.24,.05,0xcfcfc8,true)
  }
}
function bush(f:Face,x:number,y:number,d:number,balls:number){
  const n=8
  for(let b=0;b<balls;b++){
    const r=balls>1?.42-.1*b:.6,cy=y+(balls>1?.42+b*.68:.72)
    for(let i=0;i<n;i++)for(let j=0;j<4;j++){
      const p=(u:number,v:number):[number,number,number]=>{
        const a=2*Math.PI*u/n,e=Math.PI*(v/4-.5)
        return [x+r*Math.cos(a)*Math.cos(e),cy+r*Math.sin(e),d+r*Math.sin(a)*Math.cos(e)]
      }
      f.poly(p(i+1,j),p(i,j),p(i,j+1),p(i+1,j+1),[0x46612c,0x54732f,0x638236,0x77953f][j])
    }
  }
}
