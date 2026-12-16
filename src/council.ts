import {councilAccess} from './civicPlan.ts'
import {strip} from './fittings.ts'
import type {Face,Vertex} from './masonry.ts'
import type {Elevation} from './types.ts'

export function councilDoors(f:Face,y:number,ground:Elevation,lod:number){
  const {door,half,start,landing,tread,count,rise}=councilAccess
  const m=f.length/2,top=y+rise
  const finish=0xbc8e7f
  const level=(x:number,d:number)=>ground(f.x+x*f.u-d*f.v,f.z+x*f.v+d*f.u)
  if(!lod){
    for(let i=-12;i<=12;i++){
      f.box(m+i*1.17,y-.41,.019,4.14,.047,.036,0x51362f)
    }
    for(let j=0;j<5;j++)f.box(m,y+j*.79,29,.022,.049,.037,0x573833)
  }
  f.box(m,y+3.74,62.8,1.22,2.2,2.23,0x73493e,true)
  f.panel(m,y+3.77,62.79,1.14,2.215,finish,f.batches.basement,4)
  for(let i=0;i<32;i++)f.box(m-31.4+i*1.96,y+3.75,.025,1.17,2.23,.04,0x523930)
  for(const side of [-1,1]){
    const x=m+side*door
    f.box(x,y-.4,16.3,4.12,.18,.21,0x453432)
    f.text(side<0?'ЗАПОРІЗЬКА ОБЛАСНА РАДА':'ЗАПОРІЗЬКА ОБЛАСНА ДЕРЖАВНА АДМІНІСТРАЦІЯ',x,y+4.04,side<0?.82:.69,2.27,0xf2cf91)
    for(let i=-6;i<=6;i++){
      const u=x+i*1.19
      f.pane(u,top,1.126,3.12,.225,(i+13)%12,Math.abs(i)<2?0xb3c9d4:0x9aadb3)
      if(lod===2)continue
      f.box(u-.57,top,.063,3.16,.286,.07,0xbcb8ae)
      f.box(u,top+2.36,1.2,.073,.286,.07,0x97948e)
      if(Math.abs(i)<2){
        for(const k of [-1,1])f.box(u+.512*k,top,.074,2.39,.299,.052,0xd8d3cc)
        f.box(u,top,1.17,.18,.285,.065,0xb7b5ac)
        f.box(u+.39,top+.83,.058,.48,.36,.06,0xdcdad2)
      }
    }
    if(lod===2)continue
    f.box(x,top-.94,half*2,.94,landing,landing+.01,0xa68879,true)
    const l=x-half,r=x+half
    // Individual treads join the measured ground at the toe. Physics
    // follows the smooth grade to avoid shaking the walking camera.
    for(let i=0;i<count;i++){
      const d=landing+tread*i
      const step=(u:number,j:number,v:number):Vertex=>[u,top+(level(u,landing+tread*count)-top)*j/count,v]
      f.poly(step(l,i,d+tread),step(r,i,d+tread),step(r,i,d),step(l,i,d),0xbaa59c)
      f.poly(step(l,i+1,d+tread),step(r,i+1,d+tread),step(r,i,d+tread),step(l,i,d+tread),0x856e65)
      for(const u of [l,r]){
        const h=level(u,d)-.16
        const a:Vertex=[u,h,d],b:Vertex=[u,h,d+tread]
        if(u===l)f.poly(a,b,step(u,i,d+tread),step(u,i,d),finish)
        else f.poly(b,a,step(u,i,d),step(u,i,d+tread),finish)
      }
    }
    const base=m+side*start,head=x-side*half
    const lo=Math.min(head,base),hi=Math.max(head,base)
    const grade=(u:number,d:number)=>level(base,d)+(top-level(base,d))*(u-base)/(head-base)
    const ramp=(u:number,d:number):Vertex=>[u,grade(u,d)+.015,d]
    f.poly(ramp(lo,landing),ramp(hi,landing),ramp(hi,0),ramp(lo,0),0xb3a49d)
    f.poly([lo,level(lo,landing)-.15,landing],[hi,level(hi,landing)-.15,landing],ramp(hi,landing),ramp(lo,landing),0x958478)
    for(let k=0;k<=9;k++){
      const u=lo+(hi-lo)*k/9
      f.box(u,grade(u,landing),.041,.92,landing,.04,0xcdcbc4)
    }
    for(const h of [.21,.91])strip(f,lo,grade(lo,landing)+h,hi,grade(hi,landing)+h,landing+.02,.044,0xddd9ce)
  }
}
