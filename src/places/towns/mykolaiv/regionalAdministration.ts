import {markDoor} from '../../../doorways.ts'
import type {Place} from '../../place.ts'
import {bays,belt,edge,opening,plot,walls} from './parts/walls.ts'

const granite=0xa07d76,seam=0x86665f,pebble=0x9f9b92,pier=0xbab6ac,frame=0xe6e5df,glass=0x8f9ca5,roof=0x6f6d69
// Nine storeys before the strike of March 2022: two in granite, seven ribbed.
const foot=8.2,first=9.3,storey=3.35,top=first+7*storey+1.1

export const place:Place={name:'mykolaivRegionalAdministration',buildings:[[3416104,{
  shell({building,b,y,bottom,elevation,cap,lod}){
    const p=building.p
    if(p.length!==17)return false
    const f=edge(p,15,b),w=f.length,mid=w/2,deep=-13.1
    const yard=walls(b,p,bottom,y+foot,granite)
    cap(b,p,y+foot,roof)
    belt(yard,y+foot-.1,.9,.45,pier)
    for(const g of yard){
      if(g.length<5||g.length>60)continue
      bays(.8,g.length-.8,Math.round((g.length-1.6)/3.2),x=>{for(const h of [1.3,5])opening(g,x,y+h,1.8,2,lod,frame,4,glass)})
    }
    const slab=plot(f,0,w,deep,0),faces=walls(b,slab,y+foot,y+top,pebble)
    cap(b,slab,y+top,roof)
    belt(faces,y+top-.9,1,.3,pier)
    // The mapped ring splits the rear wall, so the base windows there come from the yard pass.
    for(const [i,g] of faces.entries()){
      const street=Math.abs(g.u-f.u)+Math.abs(g.v-f.v)<.02
      const runs=street?[[.6,mid-9.4],[mid+9.4,w-.6]]:g.length>20?[[.6,w-.6]]:[]
      for(const [x0,x1] of runs)bays(x0,x1,Math.round((x1-x0)/3.05),(x,_,s)=>{
        for(let k=0;k<7;k++)opening(g,x,y+first+.75+k*storey,1.75,1.9,lod,frame,4+(k+i)%2,glass)
        g.box(x-s/2,y+first,.5,top-first-.8,.55,.55,pier)
        if(lod)return
        g.panel(x,y+first,.9,top-first-.9,.02,0xa8a49a)
      })
      if(g.length<20)for(let k=0;k<7;k++)opening(g,g.length/2,y+first+.75+k*storey,1.5,1.9,lod,frame,5,glass)
    }
    for(const [x0,x1] of [[.6,mid-9.4],[mid+9.4,w-.6]]){
      bays(x0,x1,Math.round((x1-x0)/3.05),(x,_,s)=>{
        opening(f,x,y+1.1,1.9,2.3,lod,seam,4,glass)
        opening(f,x,y+4.9,1.9,2.3,lod,seam,5,glass)
        if(!lod)f.panel(x+s/2,y+.6,.05,foot-.8,.015,seam)
      })
      f.box((x0+x1)/2,bottom,x1-x0+1,y+.7-bottom,.18,.18,seam)
    }
    // Two blank pylons and the recessed-looking glazed bay between them.
    for(const s of [-1,1])f.box(mid+s*7.6,bottom,3.4,y+top+1.2-bottom,1.5,1.5,pier)
    bays(mid-5.9,mid+5.9,4,(x,i,s)=>{
      for(let k=0;k<7;k++)f.pane(x,y+first+.5+k*storey,s-.35,2.5,.06,3+(k+i)%3,glass)
      if(i)f.box(x-s/2,y+first,.3,top-first-.8,.3,.3,pier)
    })
    const floor=Math.max(y,elevation(f.x+mid*f.u,f.z+mid*f.v))+.45
    for(const [k,h] of [[3,.15],[2,.3],[1,.45]])f.box(mid,bottom,12.4,floor-.45+h-bottom,1.2+k*.42,1.2+k*.42,0xb5afa5)
    for(const [out,half,high] of [[1.15,5.9,7.6],[.85,5.2,6.9],[.55,4.5,6.2]]){
      f.box(mid,floor+high-1.1,half*2,.75,out,out,pier)
      for(const s of [-1,1])f.box(mid+s*(half-.35),floor,.7,high-.4,out,out,pier)
    }
    f.panel(mid,floor,7.8,5.2,.05,0x3b4247)
    bays(mid-3.9,mid+3.9,6,(x,i,s)=>{
      f.pane(x,floor+.03,s-.14,2.6,.08,i>1&&i<4?12:5,glass)
      f.pane(x,floor+2.8,s-.14,2.2,.08,5,glass)
      if(!lod&&i>1&&i<4)markDoor(f,'door',x,floor)
    })
    const plant=plot(f,mid-9,mid+9,-11,-3.5)
    walls(b,plant,y+top,y+top+2.9,pebble)
    cap(b,plant,y+top+2.9,roof)
    return true
  }
}]]}
