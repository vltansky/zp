import {floorAboveStairToe,riser,tread} from '../entrances.ts'
import {steps} from './entrances/vodolikarnia.ts'
import {Face} from '../masonry.ts'
import {clinic} from './scenery/vodolikarniaPlan.ts'
import type {Place} from './place.ts'

const plaster=0xa3958c,trim=0xc8bbac,base=0x8fa99b,roof=0xa38b78,shadow=0x514939
const eaves=9.8

function windowBay(f:Face,x:number,y:number,lod:number){
  f.panel(x,y-.08,1.64,2.67,.036,shadow)
  f.pane(x,y,1.41,2.48,.054,6,0x99988c)
  if(lod)return
  f.box(x,y,.082,2.48,.104,.07,trim)
  f.box(x,y+1.72,1.43,.085,.107,.07,trim)
  f.box(x,y-.13,1.78,.125,.22,.23,trim)
}

function portico(f:Face,y:number,bottom:number,lod:number,floor:number){
  const m=f.length/2,h=y+eaves
  f.box(m,bottom,8.4,y+4.98-bottom,3.36,3.37,plaster)
  f.panel(m,y+.78,8.4,4.2,3.37,plaster,f.batches.brick)
  f.box(m,bottom,8.5,floor-bottom,3.42,3.44,base)
  for(let i=0;i<steps.count;i++){
    const d=steps.landing+tread*i
    f.box(m,bottom,steps.width,floor-i*riser-bottom,d,i?tread:d-3.35,0x84796f)
  }
  for(const u of [-2.52,0,2.52]){
    const x=m+u
    f.panel(x,y+.84,1.68,2.28,3.39,shadow)
    if(u===0){
      f.box(x,floor,1.53,y+3.12-floor,3.41,.03,0x715743)
      if(!lod)for(let i=-3;i<=3;i++)f.panel(x+i*.19,floor,.015,y+3.12-floor,3.42,shadow)
    }else f.pane(x,y+.92,1.53,2.14,3.41,5,0x918e7c)
    for(let j=0;j<10;j++){
      const a=j*Math.PI/10,b=a+Math.PI/10
      const arc=(angle:number,r:number,d:number):[number,number,number]=>[x+Math.cos(angle)*r,y+3.12+Math.sin(angle)*r,d]
      f.poly(arc(a,.84,3.4),arc(b,.84,3.4),[x,y+3.12,3.4],[x,y+3.12,3.4],shadow)
      f.poly(arc(a,.84,3.42),arc(a,.98,3.42),arc(b,.98,3.42),arc(b,.84,3.42),trim)
    }
    windowBay(f,x,y+5.86,lod)
  }
  f.box(m,y+4.96,8.74,.23,3.55,3.56,trim)
  for(const u of [-3.78,-1.26,1.26,3.78]){
    const n=lod?6:12
    const column=(i:number,z:number):[number,number,number]=>[m+u+.21*Math.cos(i*2*Math.PI/n),z,3.11-.21*Math.sin(i*2*Math.PI/n)]
    for(let i=0;i<n;i++)f.poly(column(i,y+5.19),column(i+1,y+5.19),column(i+1,y+9.6),column(i,y+9.6),plaster)
    f.box(m+u,y+9.34,.57,.25,3.42,.59,trim,true)
  }
  f.box(m,y+5.95,7.54,.06,3.19,.07,shadow,true)
  if(!lod)for(let i=-15;i<=15;i++)f.box(m+i*.24,y+5.19,.022,.8,3.17,.025,shadow)
  f.box(m,h-.24,8.86,.29,3.68,3.69,trim,true)
  f.poly([m-4.42,h,3.61],[m+4.42,h,3.61],[m,h+1.95,3.61],[m,h+1.95,3.61],plaster)
  for(const s of [-1,1]){
    const edge=m+s*4.62
    const a=s<0?edge:m,b=s<0?m:edge,left=h+(s<0?0:2.12),right=h+(s<0?2.12:0)
    f.poly([a,left,3.78],[b,right,3.78],[b,right,-5],[a,left,-5],roof)
    f.poly([a,left-.18,3.78],[b,right-.18,3.78],[b,right,3.78],[a,left,3.78],shadow)
  }
  f.panel(m,h+.68,.42,.42,3.64,shadow)
}

export const place:Place={name:'vodolikarnia',buildings:[[clinic,{shell({building,b,bottom,y,lod,elevation}){
  const p=building.p,h=y+eaves
  for(const [i,point] of p.entries()){
    const f=new Face(p[(i+1)%4],point,b),w=f.length,m=w/2
    f.panel(m,bottom,w,y+.86-bottom,0,base,b.basement)
    f.panel(m,y+.86,w,eaves-.86,0,plaster,b.brick)
    f.box(m,bottom,w+.06,y+.8-bottom,.07,.08,base)
    f.box(m,h-.13,w+.9,.14,.45,.49,0x524a44)
    f.box(m,y+4.87,w+.18,.21,.15,.18,trim)
    f.box(m,h-.35,w+.64,.35,.35,.38,trim)
    if(!lod)for(let k=0;k<11;k++)f.panel(m,y+.94+k*.35,w,.065,.019,0x67584f)
    for(const side of [-1,1])for(const offset of [2.23,5.05,7.87]){
      const x=m+side*(m-offset)
      windowBay(f,x,y+1.35,lod)
      windowBay(f,x,y+5.86,lod)
    }
    if(i===0){
      // All four roof planes share two ridge points and the same corners.
      const l=-.48,r=w+.48,t=h+2.85
      f.poly([l,h,.48],[r,h,.48],[m+1.53,t,-11.36],[m-1.53,t,-11.36],roof)
      f.poly([r,h,-23.23],[l,h,-23.23],[m-1.53,t,-11.36],[m+1.53,t,-11.36],roof)
      for(const u of [l,r]){
        const x=u===l?m-1.53:m+1.53
        f.poly([u,h,u===l?-23.23:.48],[u,h,u===l?.48:-23.23],[x,t,-11.36],[x,t,-11.36],roof)
      }
      portico(f,y,bottom,lod,floorAboveStairToe(f.x+f.u*m,f.z+f.v*m,f.u,f.v,elevation,steps))
    }
    if(i===2){
      f.box(m,bottom,4.4,h-bottom,1.5,1.54,plaster)
      f.pane(m,y+1.24,2.79,6.72,1.54,3,0x9c9c8d)
      for(const u of [-.46,.46])f.box(m+u,y+1.22,.08,6.82,1.6,.08,trim)
      f.box(m,y+4.7,2.84,.13,1.6,.08,trim)
      f.box(m,y+2.43,4.5,.19,2.18,2.2,0x757466,true)
      f.panel(m,y+.27,2.74,2.11,1.57,0x343333)
      f.poly([m+2.2,y+2.62,2.18],[m+4.17,y+.42,2.18],[m+4.17,y+.42,0],[m+2.2,y+2.62,0],0x757466)
      f.box(m+3,bottom,2,y+.52-bottom,1.8,1.83,base)
      f.box(m+2,y+.4,.08,2.1,1.8,.08,shadow,true)
      for(const u of [-7,7]){
        f.box(m+u,h,.76,2.1,-3,.7,0x8a5646,true)
        f.box(m+u,h+2.07,.92,.16,-2.92,.86,shadow,true)
      }
    }
  }
  return true
}}]]}
