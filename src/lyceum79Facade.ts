import {floorAboveStairToe,riser,tread} from './entrances.ts'
import {curve} from './april.ts'
import {strip} from './fittings.ts'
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
  // The shallow curved canopy runs back to the wall. Keep the crest
  // visible above the crown even from the bend in the approach.
  const roof=(u:number)=>h+2.84+.39*(1-(u/1.94)**2)
  for(let j=0;j<12;j++){
    const l=1.94*(j/6-1),r=1.94*((j+1)/6-1)
    const a:Vertex=[x+l,roof(l),.19],b:Vertex=[x+r,roof(r),.19]
    const c:Vertex=[x+r,roof(r),1.96],d:Vertex=[x+l,roof(l),1.96]
    f.poly(d,c,b,a,0x577969)
    f.poly(a,b,c,d,green,.68)
    strip(f,x+l,roof(l),x+r,roof(r),1.97,.106,0x285342)
    if(!lod&&j%3===0)f.box(x+l,roof(l)-.072,.043,.095,1.96,1.8,0x324f46,true)
  }
  if(lod<2){
    curve(f,x,h+3.69,1.64,.267,.076,0x599785)
    for(const side of [-1,1]){
      f.box(x+side*1.6,h,.097,3.68,.307,.082,0x81c5af)
      f.box(x+side*.082,h+.94,.038,.35,.461,.11,0x797566)
      f.box(x+side*1.23,h+2.17,.48,.26,.321,.09,0x344a50)
      if(!lod)for(const dh of [.065,.12,.175])f.panel(x+side*1.23,h+2.17+dh,.35,.014,.329,0xe0dbc4)
    }
    f.box(x,h+1.88,1.72,.076,.402,.058,0xe8e4ce)
  }
  for(const [r,depth,c] of [[.31,.284,0xcfe1d7],[.25,.287,0x376787]]){
    halfArch(f,x,h+4.06,r,r,depth,c)
    halfArch(f,x,h+4.06,r,-r,depth,c)
  }
  if(!lod)for(const side of [-1,1]){
    f.panel(x+side*.063,h+3.94,.041,.213,.297,0xe5d9aa)
    f.panel(x+side*.128,h+4.14,.107,.034,.298,0xe5d9aa)
  }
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
    if(lod<2){
      f.pane(x,y+1.13,.88,1.19,.165,4)
      curve(f,x,y+2.44,.596,.16,.117,0xb2a48b)
      for(const side of [-1,1])f.box(x+side*1.41,y+.79,.24,2.04,.17,.21,0xcabca0)
      f.box(x,y+.985,1.41,.112,.25,.28,0xada088)
    }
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

// Five classroom bays in the recess between the two lower wings. The
// horizontal brick course lines up across the courtyard photograph.
export function lyceum79CourtWall(f:Face,y:number,top:number,bottom:number,rise:number,lod:number){
  const w=f.length,m=w/2,bay=w/5
  f.panel(m,bottom,w,top-bottom,0,0xb5a690,f.batches.brick,3.1)
  f.box(m,bottom,w,y+.56-bottom,.13,.15,0x736456)
  f.box(m,top-.23,w,.24,.34,.38,0x72685c,true)
  f.box(m,y+rise*2+.28,w,.16,.21,.23,0x8b7a67)
  for(let i=0;i<5;i++){
    const x=bay*(i+.5)
    if(i)f.box(i*bay,y+.52,.27,top-y-.78,.18,.21,0xa7977d)
    for(let j=0;j<4;j++){
      const sill=y+j*rise+1
      f.pane(x,sill,2.12,1.96,.054,4,0xcacdcc)
      if(lod===2)continue
      f.box(x,sill-.076,2.26,.084,.181,.19,0xa29b90)
      f.panel(x,sill+1.51,2.12,.061,.085,0xe3ded2)
      for(const side of [-1,1])f.panel(x+side*.365,sill,.063,1.96,.089,0xe0ded5)
    }
  }
}
