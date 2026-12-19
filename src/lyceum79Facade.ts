import {floorAboveStairToe,riser,tread} from './entrances.ts'
import {pediment} from './facades.ts'
import {Face,type Batches,type Vertex} from './masonry.ts'
import {lyceum79Stair as stair} from './quarter20.ts'
import type {Elevation,Point} from './types.ts'

const mint=0x71b7a1,green=0x486e60,brick=0xc1b295

function halfArch(f:Face,x:number,y:number,r:number,rise:number,depth:number,colour:number){
  const base:Vertex=[x,y,depth]
  for(let i=0;i<12;i++){
    const at=(j:number):Vertex=>[x+r*Math.cos(j*Math.PI/12),y+rise*Math.sin(j*Math.PI/12),depth]
    const a=at(i),b=at(i+1)
    if(rise>0)f.poly(base,a,b,b,colour)
    else f.poly(base,b,a,a,colour)
  }
}

export function lyceum79Porch(f:Face,grade:Elevation,lod:number){
  const x=f.length*stair.center,h=floorAboveStairToe(f.x+f.u*x,f.z+f.v*x,f.u,f.v,grade,stair)
  for(let i=0;i<=stair.count;i++){
    const front=stair.landing+i*tread
    f.box(x,h-i*riser-.28,stair.width+i*.14,.28,front,front,0x956e58,true)
  }
  f.box(x,h,3.35,3.76,.24,.26,mint,true)
  halfArch(f,x,h+3.69,1.675,1.675,.249,mint)
  f.box(x,h+3.54,3.38,.11,.29,.32,0x94c6b5)
  f.box(x,h,1.77,2.58,.28,.093,0xe2e1d5)
  for(const side of [-1,1])f.pane(x+side*.412,h+.15,.72,2.29,.375,4)
  f.box(x,h+2.83,3.64,.14,1.48,1.53,green,true)
  halfArch(f,x,h+2.92,1.77,.22,1.493,green)
  // The canopy has a shallow curved fascia rather than a second arch
  // opening. Keep the tympanum above it visible from the street.
  f.box(x,h+3.02,3.59,.16,1.49,.05,green)
  for(const [r,depth,c] of [[.31,.284,0xcfe1d7],[.25,.287,0x376787]]){
    halfArch(f,x,h+4.06,r,r,depth,c)
    halfArch(f,x,h+4.06,r,-r,depth,c)
  }
  if(lod<2)for(const side of [-1,1])f.box(x+side*1.23,h+2.17,.48,.26,.281,.06,0x344a50)
  return {x,half:1.22}
}

// Front and courtyard photographs locate the tower on the same roof axis.
// Construct all four elevations so the silhouette survives a camera turn.
export function lyceum79Tower(b:Batches,p:Point[],top:number,lod:number){
  const a=p[0],end=p[7],width=Math.hypot(end[0]-a[0],end[1]-a[1])
  const u=(end[0]-a[0])/width,v=(end[1]-a[1])/width
  const at=(s:number,d:number):Point=>[a[0]+u*s+v*d,a[1]+v*s-u*d]
  const n=width*.5
  const corners=[at(n-1.72,8.4),at(n+1.72,8.4),at(n+1.72,11.7),at(n-1.72,11.7)]
  for(let i=0;i<4;i++){
    const f=new Face(corners[i],corners[(i+1)%4],b),x=f.length/2,y=top+.14
    f.box(x,y-1,f.length,3.91,.02,.11,brick)
    f.box(x,y+.6,f.length+.26,.2,.22,.25,0xa89880,true)
    f.box(x,y+2.84,f.length+.26,.19,.22,.25,0xa89880,true)
    f.box(x,y+1.02,1.1,1.43,.064,.083,0x534a41)
    halfArch(f,x,y+2.44,.55,.55,.08,0x534a41)
    if(lod<2)f.pane(x,y+1.13,.88,1.19,.165,4)
    pediment(f,x,y+3.04,f.length+.28,.57,.11,brick)
  }
  const f=new Face(corners[0],corners[1],b)
  f.box(f.length/2,top+3.18,f.length+.27,.12,.12,3.53,0x655851,true)
}

// The dated yard photo identifies the three barred openings and the blind
// semicircle of the low annex. The roof and footprint retain their survey.
export function lyceum79AnnexFace(f:Face,bottom:number,top:number,grade:Elevation,lod:number){
  const m=f.length*.5,base=grade(f.x+m*f.u,f.z+m*f.v),tone=0xaab7bf
  f.panel(m,bottom,f.length,top-bottom,0,tone,f.batches.stucco,2.8,.76)
  f.box(m,bottom,f.length,base+.49-bottom,.076,.09,0x8c979f)
  for(const y of [base+.53,base+.65,top-.26])f.box(m,y,f.length,.064,.142,.16,0xa4abb1)
  const sill=base+1.12,h=1.77
  for(const x of [m-2.47,m,m+2.47]){
    f.panel(x,sill-.08,1.51,h+.16,.027,0x767f86)
    f.pane(x,sill,1.36,h,.058,5)
    f.box(x,sill-.095,1.57,.088,.16,.19,0xb7bebe)
    if(lod<2){
      for(let i=-3;i<=3;i++)f.box(x+i*.185,sill,.021,h,.096,.022,0xd2d6d5)
      for(let i=1;i<=3;i++)f.box(x,sill+i*h*.25,1.36,.024,.106,.038,0xd2d6d5)
    }
  }
  f.box(m,sill+h+.36,6.5,.14,.145,.17,0x8d999f)
  halfArch(f,m,sill+h+.48,.88,.7,.036,0x87969d)
  halfArch(f,m,sill+h+.48,.81,.63,.046,0xa5b2b9)
}
