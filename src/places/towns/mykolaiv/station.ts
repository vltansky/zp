import {markDoor} from '../../../doorways.ts'
import {Face} from '../../../masonry.ts'
import {turned} from '../../../turnedForms.ts'
import type {Place} from '../../place.ts'
import {bays,edge,opening,outer,parallel,plot,walls} from './parts/walls.ts'

const concrete=0xbfbdb6,joint=0x9fa09c,trim=0x8f9499,roof=0x77797c,plinth=0x7d7f7e
const yellow=0xd6a82a,rib=0xb5891e,iron=0x4b4e50,sash=0x8d9aa0

function ribbon(f:Face,from:number,to:number,y:number,h:number,pitch:number,lod:number,d=0){
  const w=to-from
  f.panel((from+to)/2,y-.12,w+.2,h+.24,d+.03,trim)
  bays(from,to,Math.max(1,Math.round(w/pitch)),(x,i,step)=>f.pane(x,y,step-(lod?.1:.16),h,d+.05,3+i%3,sash))
}

// Commons, "Mykolaiv railway station" day and night views: a studded ring, a
// square hub on four arms and four long points on a ribbed yellow field.
function emblem(f:Face,x:number,y:number,r:number,d:number,lod:number){
  const seg=[32,20,12][lod]
  const disc=(from:number,to:number,out:number,col:number)=>{
    for(let i=0;i<seg;i++){
      const at=(k:number,q:number):[number,number,number]=>[x+q*Math.cos(2*Math.PI*k/seg),y+q*Math.sin(2*Math.PI*k/seg),out]
      f.poly(at(i,to),at(i+1,to),at(i+1,from),at(i,from),col)
    }
  }
  disc(0,r*.62,d+.1,0x6d7072)
  disc(r*.8,r,d+.34,iron)
  disc(r*.46,r*.6,d+.3,iron)
  for(const [c,s] of [[1,0],[-1,0],[0,1],[0,-1]]){
    const p=(along:number,side:number):[number,number,number]=>[x+c*along-s*side,y+s*along+c*side,d+.42]
    f.poly(p(r*.2,-.3),p(r*1.5,-.1),p(r*1.5,.1),p(r*.2,.3),iron)
  }
  f.box(x,y-r*.24,r*.48,r*.48,d+.5,.3,0xb9bcbc)
  f.panel(x,y-r*.13,r*.26,r*.26,d+.52,iron)
  if(lod)return
  for(let i=0;i<24;i++){
    const a=(i+.5)*Math.PI/12
    f.box(x+r*1.03*Math.cos(a),y+r*1.03*Math.sin(a)-.16,.32,.32,d+.4,.3,0x85898a)
  }
}

export const place:Place={name:'mykolaivStation',buildings:[[110776919,{
  shell({building,b,y,bottom,elevation,cap,lod}){
    const p=building.p
    if(p.length!==12)return false
    const f=edge(p,11,b),w=f.length,mid=w/2,half=w*.255
    const [l,r]=[mid-half,mid+half],deep=-25.6
    const low=y+9.6,high=y+13.6
    // The waiting wing towards the platforms is the rest of the mapped ring.
    const wing=p.slice(2,10)
    for(const g of walls(b,wing,bottom,y+7,concrete)){
      if(g.length>12)ribbon(g,1.5,g.length-1.5,y+3.9,1.7,1.8,lod)
      g.box(g.length/2,y+6.8,g.length+.3,.35,.15,.15,trim)
    }
    cap(b,outer(wing),y+7,roof)
    for(const [x0,x1] of [[0,l],[r,w]]){
      const ring=plot(f,x0,x1,deep,0)
      walls(b,ring,bottom,low,concrete)
      cap(b,ring,low,roof)
    }
    const hall=plot(f,l,r,deep,0)
    walls(b,hall,bottom,high,concrete)
    cap(b,hall,high,roof)
    const far=parallel(f,deep),end:[number,number]=[far.x+w*far.u,far.z+w*far.v]
    const rear=new Face(end,[far.x,far.z],b)
    for(const [g,street] of [[f,true],[rear,false]] as const){
      const o=parallel(g,street?1:.02)
      if(street)g.box(mid,y+4.1,r-l,high-y-4.1,1,1,concrete)
      g.panel(mid,bottom,w,y+.5-bottom,.04,plinth)
      for(const [x0,x1] of [[1.2,l-1],[r+1,w-1.2]]){
        ribbon(g,x0,x1,y+5.3,1.9,2,lod)
        bays(x0,x1,13,(x,i,s)=>g.pane(x,y+1.9,s*.55,1.15,.05,4+i%2,sash))
        g.box((x0+x1)/2,low-.35,x1-x0+2.2,.4,.18,.18,trim)
        g.box((x0+x1)/2,y+4.05,x1-x0+2.2,.22,.1,.1,joint)
        if(!lod)bays(x0,x1,10,x=>g.panel(x,y+7.5,.07,1.75,.012,joint))
      }
      for(const [x0,x1] of street?[[l+1,mid-8],[mid+8,r-1]]:[[l+1,r-1]]){
        ribbon(o,x0,x1,y+5.1,2.7,2.3,lod)
        ribbon(g,x0,x1,y+.6,2.9,2.3,lod)
        if(lod<2)bays(x0,x1,Math.round((x1-x0)/4.6),(x,_,s)=>o.box(x+s/2,y+5,.28,2.95,.16,.16,concrete))
        if(!lod)bays(x0,x1,Math.round((x1-x0)/2.9),(x,_,s)=>o.panel(x+s/2,y+8.2,.07,4.9,.015,joint))
      }
      o.box(mid,high-.3,r-l+.5,.4,.25,.25,trim)
      if(!lod)for(const [x0,x1,top] of [[0,l,low],[l,r,high],[r,w,low]]){
        g.box((x0+x1)/2,top+.85,x1-x0,.06,-.3,.06,trim,true)
        bays(x0,x1,Math.round((x1-x0)/2.6),x=>g.box(x,top,.05,.9,-.3,.05,trim,true))
      }
    }
    // Entrance: canopy with the sign, and the ribbed yellow screen over it.
    const o=parallel(f,1),wide=14.8
    o.box(mid,y+6.9,wide,9,.75,1.4,yellow,true)
    if(lod<2)bays(mid-wide/2,mid+wide/2,lod?18:36,(x,_,s)=>o.box(x+s/2,y+6.9,.1,9,.84,.1,rib))
    emblem(o,mid,y+11.5,3.7,.84,lod)
    o.box(mid,y+4.1,wide+2,2.8,1.9,2.9,0x3a3a38,true)
    for(const [i,c] of [...'ВОКЗАЛ'].entries()){
      o.text(c,mid+(i-2.5)*2.05,y+4.45,2.3,1.95,0x6aa6d4)
      if(!lod)o.text(c,mid+(i-2.5)*2.05+.06,y+4.4,2.3,1.92,0xdfe8ee)
    }
    const floor=elevation(f.x+mid*f.u,f.z+mid*f.v)
    f.panel(mid,floor,15,4.1,.05,iron)
    bays(mid-7.2,mid+7.2,8,(x,i,s)=>{
      f.pane(x,floor+.05,s-.16,2.6,.08,i>1&&i<6?12:5,sash)
      f.pane(x,floor+2.75,s-.16,1.2,.08,5,sash)
      if(!lod&&i>1&&i<6)markDoor(f,'door',x,floor)
    })
    for(const s of [-1,1])turned(f,[mid+s*8,1.9],[[.24,bottom],[.24,y+4.2]],lod?6:10,concrete)
    if(lod<2)for(const x of [l+.3,r-.3])o.box(x,y+.2,.14,high-y-.4,.14,.14,trim)
    for(const i of [0,10]){
      const g=edge(p,i,b)
      bays(2,g.length-2,7,(x,k)=>{for(const h of [1.9,5.3])opening(g,x,y+h,1.5,1.4,lod,trim,4+k%3,sash)})
    }
    return true
  }
}]]}
