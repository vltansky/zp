import {markDoor} from '../doorways.ts'
import {Face} from '../masonry.ts'
import {domeCross,halfDisc,prism,tangent,turned,type Axis} from '../turnedForms.ts'
import type {Place} from './place.ts'

const wood=0xad5f2e,shadow=0x793d22,light=0xe2a064,roof=0x854139,gold=0xe1ad44,glass=0x46525b

// The parish photograph shows a faceted timber drum with a bulb above it.
function cupola(f:Face,axis:Axis,y:number,r:number,h:number,n:number){
  prism(f,axis,[[r,y],[r,y+h]],8,Math.PI/8,wood)
  prism(f,axis,[[r*1.05,y+h-.18],[r*1.05,y+h]],8,Math.PI/8,light)
  if(n>8)for(let i=0;i<8;i++){
    const side=tangent(f,axis,r*.924,i*Math.PI/4)
    side.panel(0,y+h*.49,r*.23,h*.29,.018,glass)
    halfDisc(side,0,y+h*.78,r*.115,.018,glass,4)
  }
  const base=y+h
  turned(f,axis,[[r*.91,base],[r*1.08,base+r*.16],[r*1.13,base+r*.46],
    [r,base+r*.75],[r*.45,base+r*1.03],[.09,base+r*1.31],[0,base+r*1.31]],n,gold,.23)
  domeCross(f,axis,base+r*1.31,base+r*1.31+1+r*.32,n,gold)
}

export const place:Place={name:'malyiChurch',buildings:[[235262443,{
  shell({building,b,ring,y,bottom,elevation,cap,lod}){
    const p=building.p
    if(p.length!==12||ring[0]!==p[11])return false
    const eave=y+5.55,n=[16,12,8][lod]
    cap(b,ring,eave,roof)
    for(const [i,a] of ring.entries()){
      const f=new Face(a,ring[(i+1)%ring.length],b)
      const w=f.length,x=w/2
      f.panel(x,bottom,w,eave-bottom,0,wood)
      f.panel(x,bottom,w,y+.52-bottom,.016,0x948678)
      f.panel(x,eave-.19,w,.2,.08,shadow)
      if(lod<2)for(let h=y+.66;h<eave-.2;h+=.29)f.panel(x,h,w,.048,.019,shadow)
      for(const edge of [.14,w-.14])f.panel(edge,y+.52,.25,5,.026,light)
      if(w<6)continue
      const peak=eave+2.9
      f.poly([0,eave-.03,.03],[w,eave-.03,.03],[x,peak,.03],[x,peak,.03],wood)
      for(const u of [0,x]){
        const h=u===0?eave:peak,k=u===0?peak:eave
        f.poly([u,h,.19],[u+x,k,.19],[u+x,k,-8],[u,h,-8],roof)
        f.poly([u,h-.16,.19],[u+x,k-.16,.19],[u+x,k,.19],[u,h,.19],shadow)
      }
      for(const sign of [-1,1]){
        const u=x+sign*w*.3
        f.panel(u,y+1.36,1.43,2.64,.045,light)
        f.panel(u,y+1.5,1.15,2.35,.06,glass)
        f.panel(u,y+1.5,.07,2.35,.075,light)
      }
      f.panel(x,eave+.16,1.36,1.15,.055,glass)
      f.panel(x,eave+.16,.08,1.15,.07,light)
      if(a===p[0]){
        const floor=elevation(f.x+x*f.u,f.z+x*f.v)
        f.box(x,y+3.7,w+.35,.24,1.02,1.08,roof,true)
        f.box(x,y+3.56,w+.3,.15,1,.15,shadow,true)
        for(const sign of [-1,1])f.box(x+sign*2,floor,.17,y+3.56-floor,.93,.17,wood,true)
        f.panel(x,floor,2.25,3.52,.05,light)
        f.panel(x,floor,1.94,3.37,.058,shadow)
        f.panel(x,floor,.06,3.37,.068,wood)
        if(!lod)for(const sign of [-1,1])f.panel(x+sign*.18,floor+1.04,.06,.45,.073,gold)
        if(!lod)markDoor(f,'door',x,floor)
      }
    }
    const front=new Face(p[0],p[11],b)
    cupola(front,[4.85,-9.8],eave,3.51,5.46,n)
    for(const axis of [[4.85,-2.11],[11.63,-10.4]] as const)
      cupola(front,axis,eave+1.55,1.12,2.8,n)
    return true
  }
}]]}
