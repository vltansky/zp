import {west153DoorOffset} from './quarter21.ts'
import {Face,type Vertex} from './masonry.ts'
import {archBase,type CourtArch} from './courtyardArchPlan.ts'
import type {Mouth} from './courtyardArch.ts'
import type {Elevation} from './types.ts'
import {opening} from './fittings.ts'
import {curve,flower} from './april.ts'

type Lod=0|1|2
const chalk=0xead4b8,clay=0xc28e78,iron=0x382f2e,shade=0x785545

function lintel(f:Face,x:number,y:number,r:number,depth:number,lod:Lod){
  f.box(x,y,2*r+.96,.39,.23,depth+.25,0xaf8068,true)
  f.box(x,y+.4,2*r+1.24,.14,.38,.42,chalk,true)
  f.box(x,y+.54,2*r+1.43,.08,.47,.5,shade,true)
  if(lod===2)return
  for(let i=-4;i<=4;i++)flower(f,x+i*r*.23,y+.21,.254,.143,lod)
}

function lining(f:Face,x:number,y:number,r:number,h:number,len:number){
  for(const sign of [-1,1]){
    const u=x+sign*(r+.09)
    f.box(u,y-1.3,.18,h+1.3,.06,len+.16,0xa57b65,true)
    f.box(u,y-.9,.24,1.44,.13,len+.21,0x624740,true)
    f.box(u,y+.54,.25,.078,.14,len+.24,chalk,true)
  }
}

function university(f:Face,a:CourtArch,m:Mouth,lod:Lod){
  const {x,half:r,ceiling,front}=m,y=ceiling-r,base=y-3.2
  const point=(i:number,d:number,radius=r):Vertex=>{
    const t=i*Math.PI/24
    return [x-radius*Math.cos(t),y+radius*Math.sin(t),d]
  }
  for(let i=0;i<24;i++){
    const p=point(i,0),q=point(i+1,0)
    f.poly(p,q,[q[0],ceiling,.001],[p[0],ceiling,.001],0xd6c5ab)
    if(!front)continue
    f.poly(point(i,.09),point(i,-a.length-.12),point(i+1,-a.length-.12),point(i+1,.09),0x644d41)
    if(lod===2)continue
    // The ribs protrude below the lining. Paint each inset on the
    // tangent of its own bay so the decoration follows the vault.
    if(i%2===0){
      f.poly(point(i,0,r-.075),point(i,-a.length,r-.075),point(i+.25,-a.length,r-.075),point(i+.25,0,r-.075),0xd3ab88)
      for(let k=0;k<12;k++){
        const d=-k*a.length/12
        f.poly(point(i,d,r-.09),point(i,d-.12,r-.09),point(i+2,d-.12,r-.09),point(i+2,d,r-.09),chalk)
        if(!lod)f.poly(point(i+.65,d-.56,r-.056),point(i+.65,d-.88,r-.056),
          point(i+1.52,d-.88,r-.056),point(i+1.52,d-.56,r-.056),0xa65a40)
      }
    }
  }
  curve(f,x,y,r+.16,.17,.32,chalk)
  curve(f,x,y,r+.36,.204,.056,shade)
  for(const side of [-1,1]){
    const u=x+side*(r+.49)
    f.box(u,base-1,.98,4.2,.22,.31,clay,true)
    for(let j=0;j<7;j++)f.box(u,base+.32+j*.45,.99,.024,.231,.04,shade)
    f.box(u,y-.12,1.18,.17,.39,.51,chalk,true)
    if(!front)continue
    flower(f,x+side*(r-.27),y+1.94,.25,.34,lod)
    f.box(u, y+.06,.68,9.9,.095,.14,0xe5ceae)
    for(const h of [ceiling+1.05,ceiling+4.62,ceiling+8.04]){
      opening(f,x+side*1.04,h,1.83,2.04,6,!lod)
      flower(f,x+side*1.04,h-.52,.14,.29,lod)
    }
  }
  if(!front)return
  lining(f,x,base,r,3.2,a.length)
  f.box(x,ceiling+.43,r*2+.91,.15,.24,.28,chalk)
  for(let i=-14;i<=14;i++){
    const t=i*r/15,h=3.2+Math.sqrt(r*r-t*t)-.12
    f.box(x+t,base-.48,i%7===0?.068:.031,h+.48,-.60,.073,iron,true)
    if(!lod&&i%2===0)curve(f,x+t,base+1.16,.123,-.553,.026,iron,0,Math.PI*2)
  }
  for(const h of [.21,.99,1.33,3.05])f.box(x,base+h,2*r,.068,-.57,.09,iron,true)
  f.box(x-r-.48,base+2.35,.65,.49,.26,.06,0x314659)
  f.text('30',x-r-.48,base+2.58,.31,.27,0xf5efdf)
}

export function heritagePassage(f:Face,a:CourtArch,m:Mouth,lod:Lod,grade:Elevation){
  if(m.front){
    const n=Math.ceil(a.length/1.05)
    const tile=(u:number,d:number):Vertex=>[m.x+u,grade(a.x+a.u*u+d*a.v,a.z+a.v*u-d*a.u)+.062,-d]
    for(let i=-1;i<=n;i++){
      const d=i*a.length/n,b=(i+1)*a.length/n,r=a.half
      f.poly(tile(-r,d),tile(r,d),tile(r,b),tile(-r,b),i%2?0x958982:0x8e8179)
    }
  }
  if(a.style==='lintel'){
    const {x,half:r,ceiling}=m,base=archBase(a,grade)
    f.box(x,ceiling,2*r+.62,.32,.18,m.front?a.length+.22:.24,0x735344,true)
    f.box(x,ceiling+.31,2*r+.82,.09,.23,.26,shade,true)
    for(const side of [-1,1])f.box(x+side*(r+.11),base-1,.22,ceiling-base+1,.09,.12,shade)
    if(!m.front)return
    lining(f,x,base,r,ceiling-base,a.length)
    // The right rail runs along the reveal, outside the clear walking strip.
    const hand=r-.09
    for(const d of [.2,a.length/2,a.length-.2])
      f.box(x+hand,base-.62,.052,1.52,-d,.052,iron)
    for(const h of [.43,.88])f.box(x+hand,base+h,.06,.055,-.17,a.length-.34,iron)
    return
  }
  if(a.style==='university')return university(f,a,m,lod)
  const {x,half:r,ceiling,front}=m,base=ceiling-6.2
  if(front){
    f.box(x,ceiling,r*2+.71,.255,.122,a.length+.13,0x855647,true)
    f.box(x,ceiling+.242,r*2+.86,.10,.24,.34,0xac7961,true)
  }else lintel(f,x,ceiling,r,.12,lod)
  for(const sign of [-1,1]){
    const u=x+sign*(r+.29)
    f.box(u,base-.8,.57,7,.147,.21,front?0x9c6650:0xd5a487,true)
    f.box(u,base-.7,.63,1.47,.188,.24,front?0x625d60:shade)
    if(!front&&lod!==2)for(let j=0;j<8;j++)flower(f,u,base+1.14+j*.64,.22,.186,lod)
  }
  if(!front)return
  lining(f,x,base,r,6.2,a.length)
  for(let i=1;i<=3;i++)f.box(x,ceiling-.18,r*2,.19,-i*a.length/4,.21,shade,true)
  // The paired arched fanlights and the glazed door behind the railing
  // belong to the 2016 Honcharenka elevation, before the later infill.
  for(const side of [-1,1]){
    const u=x+side*.88,y=ceiling+1.12
    opening(f,u,y,1.48,1.46,7,!lod)
    const spring=y+1.43,radius=.735,segments=lod===2?7:14
    for(let i=0;i<segments;i++){
      const a=Math.PI*i/segments,b=Math.PI*(i+1)/segments
      const point=(t:number):Vertex=>[u+radius*Math.cos(t),spring+radius*Math.sin(t),.038]
      const left=point(a),right=point(b)
      f.poly(left,right,[right[0],spring,.038],[left[0],spring,.038],0x4b4b45)
    }
    curve(f,u,spring,radius,.072,.084,0xa36951)
    f.box(u,y-.08,1.57,.10,.16,.16,0x8e6755)
  }
  const door=x-west153DoorOffset
  if(door<.9)return
  const floor=grade(f.x+door*f.u,f.z+door*f.v)+.045
  f.panel(door,floor,1.51,2.68,.063,0x9f9d87)
  f.box(door,floor+.063,1.3,2.51,.088,.119,0xb6b0a0)
  f.pane(door,floor+.24,1.17,2.22,.106,9)
  f.box(door,floor+2.62,1.84,.073,.69,.72,0xc1bcae,true)
}

// A single joint portal has two owners. Each renders its own half of both
// elevations. Only the avenue block owns the lining and raised cornice.
export function jointWall(f:Face,a:CourtArch,id:number,index:number,top:number,bottom:number,grade:Elevation,lod:Lod){
  const owner=id===112577396
  if(index===(owner?1:9))return true
  const front=index===(owner?0:10)
  if(!front&&index!==(owner?2:8))return false
  const x=front===owner?0:f.length,s=x===0?1:-1,r=a.half,y=archBase(a,grade),h=front?8.6:4.42
  const side=x+s*(f.length+r)/2
  f.panel(side,bottom,f.length-r,top-bottom,0,0xd6c3a0,f.batches.brick,2.56)
  f.panel(x+s*r/2,y+h,r,top-y-h,0,0xd6c3a0,f.batches.brick,2.56)
  f.box(side,bottom,f.length-r,y+.58-bottom,.08,.1,shade)
  const column=x+s*(r+.33)
  f.box(column,y-.8,.65,h+.81,.23,.28,0xb4846b,true)
  if(!lod)for(let i=0;i<12;i++)flower(f,column,y+.84+i*(h-1.04)/12,.25,.195,lod)
  for(let i=0;i<5;i++){
    const sill=y+.94+3.58*i
    opening(f,x+s*4.42,sill,1.53,1.92,4+i,!lod)
    if(sill>y+h+.6)opening(f,x+s*.96,sill,1.47,1.84,7+i,!lod)
  }
  f.box(f.length/2,y+13.8,f.length,.24,.22,.29,0xa17762,true)
  if(!owner)return true
  if(front){
    const frame=new Face([a.x-a.u*r,a.z-a.v*r],[a.x+a.u*r,a.z+a.v*r],f.batches)
    lining(frame,r,y,r,h,a.length)
    lintel(frame,r,y+h,r,a.length,lod)
    frame.box(r,y+4.42,r*2,4.18,-a.length+.19,.28,0x967360,true)
    frame.box(r,y+4.42,r*2,.24,-a.length+.31,.43,chalk,true)
    for(const s of [-1,1]){
      frame.box(r+s*1.2,y+10.87,.27,.56,.79,.84,shade,true)
      frame.box(r+s*(r-.12),y+3.32,.31,.38,-1.08,.59,iron,true)
      frame.lightStrip(r+s*(r-.12),y+3.38,.25,.19,-1.06,0xffd896)
    }
    frame.box(r,y+11.36,3.58,.23,1.19,1.26,shade,true)
    frame.box(r,y+11.56,3.36,1.29,1.15,1.19,0x55423b,true)
    for(const sign of [-1,1])frame.panel(r+sign*.78,y+12.04,1.45,.69,1.16,0x46515a)
    if(lod!==2)for(let i=-4;i<=4;i++)flower(frame,r+i*.56,y+8.48,.24,.24,lod)
  }else lintel(f,x,y+h,r,.22,lod)
  return true
}
