import * as T from 'three'
import {riser,tread} from './stairDimensions.ts'
import type {Staircase} from './entrances.ts'
import {Face,type Batches,type Vertex} from './masonry.ts'
import type {Building,Elevation,Point} from './types.ts'
import {cathedralFloor,cathedralStairs} from './places/entrances/andriivskyiCathedral.ts'
import {domeCross,domeProfile,halfDisc,prism,tangent,turned,type Axis} from './turnedForms.ts'

// St Andrew's Cathedral on Motorobudivnykiv Avenue (OSM 163207054) and its free
// bell tower (OSM 1159883186). Plans come from the OSM outlines. Heights come
// from one camera fit over three photographs, within about half a metre.
// Sources, assumptions and open questions: docs/places/andriivskyi-cathedral.md
type Lod=0|1|2
const wall=0xead9ae,trim=0xf1eee6,roof=0x1f6b52,gold=0xc99a3a,dark=0x26303a
const stone=0x8f8a80,door=0x5e3524,frame=0x6b3f2a,silver=0xd5d9da,bronze=0x4a4130
// Metres above the mean ground at the walls.
const capital=6.55,beam=6.95,eaves=8,ridge=11.35
const attic=9.5,peak=11.7,niche=2.2,bay=1

const clockwise=(p:Point[])=>T.ShapeUtils.isClockWise(p.map(([x,z])=>new T.Vector2(x,z)))?p:p.slice().reverse()
const mean=(p:Point[],height:Elevation)=>p.reduce((s,q)=>s+height(...q),0)/p.length
const foot=(p:Point[],height:Elevation)=>Math.min(...p.map(q=>height(...q)))-.4
const segments=(lod:Lod,near=24)=>lod===0?near:lod===1?16:10

/** A roof plane in any corner order, always facing the sky. */
function slope(f:Face,p:readonly Vertex[],shade=1,col=roof){
  const [a,b,c]=p,d=p[3]??c
  const up=(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2])
  if(up>0)f.poly(a,b,c,d,col,shade)
  else f.poly(d,c,b,a,col,shade)
}

function archedWindow(f:Face,x:number,y:number,w:number,h:number,d:number,lod:Lod){
  const r=w/2,seg=lod===0?8:4
  f.panel(x,y,w,h-r,d,dark)
  halfDisc(f,x,y+h-r,r,d,dark,seg)
  if(lod)return
  halfDisc(f,x,y+h-r,r+.09,d+.03,trim,seg,r-.02)
  for(const k of [-1,1])f.panel(x+k*(r+.03),y,.12,h-r,d+.03,trim)
  f.panel(x,y,.06,h-.05,d+.02,trim)
  for(let k=1;k<4;k++)f.panel(x,y+k*(h-r)/3.5,w,.05,d+.02,trim)
}

// A round-headed recess: painted on the fronts named in the notes, glazed elsewhere.
function lunette(f:Face,x:number,y:number,r:number,d:number,lod:Lod,painted=false){
  const seg=lod===0?14:lod===1?8:5
  halfDisc(f,x,y,r+.16,d+.02,trim,seg,r)
  halfDisc(f,x,y,r,d+.01,painted?0x4f86a8:dark,seg)
  if(!painted||lod===2)return
  // Hills and a light in the sky keep the scene readable without copying the painting.
  f.panel(x,y,r*1.86,r*.3,d+.02,0x8a6a45)
  halfDisc(f,x-r*.35,y+r*.28,r*.34,d+.02,0x6f7d4a,6)
  halfDisc(f,x+r*.12,y+r*.5,r*.2,d+.025,0xf0d78a,6)
}

function icon(f:Face,x:number,y:number,w:number,h:number,ground:number,robe:number,lod:Lod){
  f.box(x,y,w,h,.07,.07,frame)
  f.panel(x,y+.09,w-.18,h-.18,.08,ground)
  if(lod)return
  const s=h-.18,o=y+.09,half=Math.min(w*.24,s*.2)
  f.poly([x-half*1.15,o,.085],[x+half*1.15,o,.085],[x+half*.7,o+s*.66,.085],[x-half*.7,o+s*.66,.085],robe)
  const head=o+s*.69,r=Math.min(w*.17,s*.12)
  for(const [q,col,d] of [[r,0xe0bd62,.086],[r*.55,0xb98a63,.09]] as const){
    halfDisc(f,x,head+r*.55,q,d,col,6)
    f.panel(x,head+r*.55-q*.8,q*1.7,q*.8,d,col)
  }
}

function pilaster(f:Face,x:number,y:number,top:number,w:number,lod:Lod){
  f.box(x,y,w,top-y,.15,.15,trim)
  if(lod===2)return
  f.box(x,y,w+.14,.28,.22,.22,trim)
  f.box(x,top-.34,w+.2,.34,.23,.23,trim)
}

function column(f:Face,x:number,y:number,top:number,d:number,lod:Lod){
  if(lod===2){f.box(x,y,.5,top-y,d+.25,.5,trim,true);return}
  const seg=lod===0?12:7
  turned(f,[x,d],[[.3,y+.24],[.29,y+1.8],[.24,top-.3]],seg,trim)
  f.box(x,y,.78,.24,d+.39,.78,trim,true)
  f.box(x,top-.3,.8,.3,d+.36,.72,trim,true)
}

// Cut a bay out of the wall and line it, so the columns stand in front of real shade.
function loggia(f:Face,x0:number,x1:number,bottom:number,floor:number,head:number,top:number,depth:number,lod:Lod){
  const mid=(x0+x1)/2,w=x1-x0,D=-depth
  f.panel(mid,bottom,w,floor-bottom,0,stone)
  f.panel(mid,head,w,top-head,0,wall)
  if(lod===2){f.panel(mid,floor,w,head-floor,-.01,wall,f.batches.plain,3,.6);return}
  f.panel(mid,floor,w,head-floor,D,wall,f.batches.plain,3,.86)
  f.poly([x0,floor,0],[x0,floor,D],[x0,head,D],[x0,head,0],wall,.8)
  f.poly([x1,floor,D],[x1,floor,0],[x1,head,0],[x1,head,D],wall,.8)
  f.poly([x0,floor,0],[x1,floor,0],[x1,floor,D],[x0,floor,D],stone)
  f.poly([x0,head,D],[x1,head,D],[x1,head,0],[x0,head,0],wall,.62)
}

function doorway(f:Face,x:number,y:number,w:number,h:number,d:number,lod:Lod){
  f.panel(x,y,w,h,d+.03,door)
  if(lod===2)return
  f.box(x,y+h,w+.3,.14,d+.1,.1,trim)
  for(const k of [-1,1])f.box(x+k*(w/2+.07),y,.14,h,d+.08,.08,trim)
  f.panel(x,y,.04,h,d+.04,0x2d1a12)
}

function opening(f:Face,x:number,y:number,w:number,h:number,d:number,lod:Lod){
  f.panel(x,y,w,h,d+.02,dark)
  if(lod)return
  f.panel(x,y,.06,h,d+.03,0x5a4a3c)
  f.box(x,y-.09,w+.2,.09,d+.1,.1,trim)
}

function entablature(f:Face,g:number,lod:Lod){
  const m=f.length/2,w=f.length
  f.box(m,g+beam,w+.1,.2,.09,.09,trim)
  f.box(m,g+7.66,w+.9,g+eaves+.09-(g+7.66),.45,.5,trim)
  // The green metal eave closes the gap between the cornice and the roof plane.
  f.box(m,g+eaves+.03,w+1.1,.1,.55,.6,roof)
  if(lod===2)return
  f.box(m,g+7.5,w+.36,.17,.18,.2,trim)
  if(lod===0)for(let x=.2;x<w;x+=.42)f.box(x,g+7.52,.2,.14,.3,.14,trim)
}

/** Attic gable over a front, with cornice returns and a ridge running back `depth`. */
function pediment(f:Face,x:number,half:number,sill:number,eave:number,top:number,d:number,depth:number,back:number,lod:Lod,painted:boolean,cross=false){
  const o=.45,k=(top-eave)/half,low=eave-k*o,D=d-depth
  f.panel(x,sill,2*half,eave-sill,d,wall)
  f.poly([x-half,eave,d],[x+half,eave,d],[x,top,d],[x,top,d],wall)
  if(!cross){
    f.poly([x-half,sill,D],[x-half,sill,d],[x-half,eave,d],[x-half,eave,D],wall,.85)
    f.poly([x+half,sill,d],[x+half,sill,D],[x+half,eave,D],[x+half,eave,d],wall,.85)
  }
  lunette(f,x,sill+.35,Math.min(half*.62,top-sill-1.05),d,lod,painted)
  const t=.34
  for(const s of [-1,1]){
    const e=x+s*(half+o),front=d+o
    // Crossing gables meet in a valley from the eave corner to the shared centre.
    slope(f,[[e,low+.06,front],[x,top+.06,front],[x,back+.06,D],[e,low+.06,cross?front:D]],s<0?1:.94)
    // The white raking band and the soffit behind it.
    const outer:Vertex=[e,low+.06,front],crown:Vertex=[x,top+.06,front],under:Vertex=[x,top-t,front],drop:Vertex=[e,low+.06-t,front]
    if(s<0)f.poly(drop,under,crown,outer,trim)
    else f.poly(under,drop,outer,crown,trim)
    if(lod===2)continue
    const a:Vertex=[e,low+.06-t,d],b:Vertex=[x,top-t,d]
    if(s<0)f.poly(a,b,under,drop,trim,.6)
    else f.poly(b,a,drop,under,trim,.6)
    f.box(x+s*(half-.55),eave-.3,1.9,.3,d+.36,.36,trim)
  }
}

function steps(f:Face,floor:number,s:Staircase,bottom:number,lod:Lod){
  const x=f.length*s.center
  for(let k=0;k<=s.count;k++){
    const d=s.landing+tread*k,y=floor-k*riser
    f.box(x,bottom,s.width,y-bottom,d,k?tread:d,stone)
    if(lod===0)f.box(x,y-.03,s.width,.03,d+.012,.05,0xb3aca0)
  }
}

// Winged figure with a cross above the west gable. Published notes call the
// statue St Andrew, the photographs show wings, so only the outline is modelled.
function statue(f:Face,x:number,y:number,d:number,lod:Lod){
  f.box(x,y-.5,1,.85,d+.4,.8,roof,true)
  const seg=lod===0?10:6,b=y+.35
  turned(f,[x,d],[[.34,b],[.3,b+.5],[.2,b+1.15],[.27,b+1.5],[.1,b+1.72],[0,b+1.74]],seg,silver)
  turned(f,[x,d],[[0,b+1.68],[.13,b+1.8],[.13,b+1.95],[0,b+2.07]],seg,silver)
  for(const s of [-1,1]){
    const p:Vertex[]=[[x+s*.12,b+1.05,d-.12],[x+s*1.15,b+1.35,d-.35],[x+s*1.35,b+2.05,d-.4],[x+s*.15,b+1.6,d-.14]]
    f.poly(p[0],p[1],p[2],p[3],silver,.95)
    f.poly(p[3],p[2],p[1],p[0],silver,.95)
  }
  f.box(x-.42,b+1.35,.07,1.15,d+.3,.07,silver,true)
  f.box(x-.42,b+2.1,.42,.07,d+.3,.07,silver,true)
}

function mainDome(f:Face,west:Face,c:Axis,g:number,lod:Lod){
  const seg=segments(lod,32)
  turned(f,c,[[4.35,g+9.6],[4.35,g+12.2]],seg,wall)
  turned(f,c,[[4.35,g+12.2],[4.6,g+12.3],[4.6,g+12.5],[4,g+12.55]],seg,trim)
  turned(f,c,[[4,g+12.5],[4,g+16.2]],seg,wall)
  turned(f,c,[[4,g+16.1],[4.42,g+16.2],[4.5,g+16.65],[4.3,g+16.72]],seg,trim)
  turned(f,c,domeProfile(4.4,g+16.68,6,lod===0?14:lod===1?8:4,.95),seg,gold,lod===2?0:.2)
  for(let k=0;k<8;k++){
    const a=k*Math.PI/4+Math.PI/8
    archedWindow(tangent(f,c,4,a),0,g+13,1.15,2.7,.04,lod)
    if(lod===2)continue
    const post=tangent(f,c,4,a+Math.PI/8)
    for(const s of [-.42,.42])turned(post,[s,.12],[[.2,g+12.55],[.17,g+16.12]],lod?5:8,trim)
  }
  turned(f,c,[[1.12,g+22.55],[1.12,g+22.85],[.7,g+22.9],[.7,g+24.2],[1.05,g+24.3],[1.05,g+24.5]],Math.max(8,seg/2),trim)
  if(lod<2)for(let k=0;k<8;k++){
    const a=k*Math.PI/4
    turned(f,[c[0]+.9*Math.cos(a),c[1]+.9*Math.sin(a)],[[.09,g+22.85],[.09,g+24.3]],5,trim)
  }
  turned(f,c,domeProfile(1,g+24.48,.95,lod?3:6),Math.max(8,seg/2),gold)
  domeCross(west,[0,0],g+25.35,g+28,seg,gold)
}

function sideDome(f:Face,west:Face,c:Axis,g:number,lod:Lod){
  const seg=segments(lod,18)
  turned(f,c,[[1.45,g+10.4],[1.45,g+12],[1.05,g+12.05],[1.05,g+14.2]],seg,wall)
  turned(f,c,[[1.05,g+14.1],[1.42,g+14.2],[1.45,g+14.5],[1.2,g+14.55]],seg,trim)
  if(lod<2)for(let k=0;k<8;k++){
    const a=k*Math.PI/4
    turned(f,[c[0]+1.25*Math.cos(a),c[1]+1.25*Math.sin(a)],[[.12,g+12],[.1,g+14.2]],5,trim)
    tangent(f,c,1.06,a+Math.PI/8).panel(0,g+12.4,.34,1.4,.02,dark)
  }
  turned(f,c,domeProfile(1.35,g+14.5,1.35,lod?4:7),seg,gold,lod===2?0:.15)
  domeCross(west,[0,0],g+15.8,g+18.5,seg,gold)
}

function front(f:Face,g:number,floor:number,bottom:number,lod:Lod,west:boolean){
  const L=f.length,x0=L*.335,x1=L*.665,m=L/2
  for(const x of [x0/2,L-x0/2]){
    f.panel(x,floor,x0,g+eaves-floor,0,wall)
    f.box(x,bottom,x0+.1,floor-bottom,.1,.12,stone)
  }
  loggia(f,x0,x1,bottom,floor,g+beam,g+eaves,niche,lod)
  for(const k of [.045,.105,.26,.315])for(const x of [k*L,L-k*L])pilaster(f,x,floor,g+capital+.4,.66,lod)
  for(const x of [L*.415,L*.585])column(f,x,floor,g+beam,-.34,lod)
  for(const [k,x] of [L*.182,L*.818].entries()){
    const [ground,robe]=west?[0xc79a55,k?0x8c2f2a:0x3f5f7d]:[0x86a08a,k?0x6f3a2c:0x3f5a52]
    icon(f,x,floor+.7,1.6,3.5,ground,robe,lod)
    icon(f,x,floor+4.5,1.5,1.15,ground,robe,lod)
  }
  const d=lod===2?0:-niche
  doorway(f,m,floor,1.7,2.9,d,lod)
  if(lod<2)for(const x of [x0+.85,x1-.85]){
    opening(f,x,floor+.9,1,2,d,lod)
    opening(f,x,floor+4.1,1,1.3,d,lod)
  }
  pediment(f,m,4.55,g+8.15,g+attic,g+peak,-.75,8.6,g+ridge,lod,west)
}

// Positions run from the west end on both sides of the nave.
function naveSide(f:Face,g:number,floor:number,bottom:number,lod:Lod,south:boolean){
  const L=f.length,at=(s:number)=>south?s:L-s,[x0,x1]=[at(11),at(18.3)].sort((a,b)=>a-b)
  for(const [a,b] of [[0,x0],[x1,L]]){
    f.panel((a+b)/2,floor,b-a,g+eaves-floor,0,wall)
    f.box((a+b)/2,bottom,b-a+.1,floor-bottom,.1,.12,stone)
  }
  loggia(f,x0,x1,bottom,floor,g+beam,g+eaves,bay,lod)
  for(const s of [10.62,18.68])pilaster(f,at(s),floor,g+beam,.62,lod)
  for(const s of [13.35,16.2])column(f,at(s),floor,g+beam,-.32,lod)
  const d=lod===2?0:-bay
  doorway(f,at(14.78),floor,1.5,2.7,d,lod)
  for(const s of [12.05,17.4]){
    opening(f,at(s),floor+.8,1.05,2,d,lod)
    opening(f,at(s),floor+4,1.05,1.3,d,lod)
  }
  if(south){
    opening(f,at(6),floor+4.1,1.3,1.3,0,lod)
    opening(f,at(6),floor+.6,1.3,2,0,lod)
  }else{
    lunette(f,at(6),floor+3.2,.75,0,lod)
    doorway(f,at(6),floor,1.2,2.4,0,lod)
  }
  // Small three-sided dormer above the niche.
  const x=at(14.78),y=g+9,e=1.5,h=1,D=-2.3
  f.poly([x-e,y,D],[x+e,y,D],[x,y+h,D],[x,y+h,D],roof,.7)
  for(const s of [-1,1])slope(f,[[x+s*(e+.15),y-.1,D+.2],[x,y+h,D+.2],[x,y+h,D-2.9]],s<0?1:.92)
}

export function drawCathedral(building:Building,b:Batches,height:Elevation,lod:Lod){
  const {p}=building
  if(p.length!==12)return false
  const ring=clockwise(p),g=mean(p,height),floor=cathedralFloor(p,height),bottom=foot(p,height)
  const faces=ring.map((q,i)=>new Face(q,ring[(i+1)%ring.length],b))
  // The portico is the wall whose outward normal points furthest west.
  const west=faces.reduce((m,f)=>f.length>15&&f.v>m.v?f:m,faces.find(f=>f.length>15)!)
  // Local frame: along the nave to the east, outward to the south, zero at the north-west corner.
  const F=new Face([west.x,west.z],[west.x+west.v,west.z-west.u],b)
  const local=([x,z]:Point):Axis=>[(x-F.x)*F.u+(z-F.z)*F.v,(z-F.z)*F.u-(x-F.x)*F.v]
  for(const f of faces){
    const m=local([f.x+f.u*f.length/2,f.z+f.v*f.length/2])
    const side=f.u*F.u+f.v*F.v
    entablature(f,g,lod)
    if(f===west||(Math.abs(side)>.9&&f.length>15&&f.length<20)){front(f,g,floor,bottom,lod,f===west);continue}
    if(f.length>20){naveSide(f,g,floor,bottom,lod,side>0);continue}
    f.panel(f.length/2,floor,f.length,g+eaves-floor,0,wall)
    f.box(f.length/2,bottom,f.length+.1,floor-bottom,.1,.12,stone)
    // The far east wall is not on any photograph found, so it stays plain.
    if(m[0]>45&&Math.abs(side)<.1)continue
    const x=f.length/2,entry=m[1]>18&&m[0]<25
    lunette(f,x,floor+3.2,.78,0,lod)
    if(entry)doorway(f,x,floor,1.5,2.6,0,lod)
    else opening(f,x,floor+.7,1.2,2,0,lod)
  }
  for(const s of cathedralStairs(building)){
    const a=p[(s.edge+1)%p.length],c=p[s.edge]
    steps(new Face(a,c,b),floor,s,bottom,lod)
  }
  roofs(F,ring.map(local),g)
  const c:Axis=[31.45,9.08]
  const facing=(q:Axis)=>tangent(F,q,0,Math.PI)
  mainDome(F,facing(c),c,g,lod)
  for(const q of [[31.9,-.55],[31,18.65]] as const)sideDome(F,facing(q),q,g,lod)
  statue(west,west.length/2,g+peak,-1.3,lod)
  return true
}

// Three hipped roofs that meet under the drum. Each runs on beneath its
// neighbour, so the valleys follow from the planes and leave no gaps.
function roofs(F:Face,q:readonly Axis[],g:number){
  const o=.55,y=g+eaves+.07,r=g+ridge,s=q.map(v=>v[0]),t=q.map(v=>v[1])
  const pick=(test:(v:Axis)=>boolean,k:0|1)=>q.filter(test).map(v=>v[k])
  const naveNorth=pick(v=>v[0]<1,1),naveEnd=Math.max(...naveNorth)
  const north=pick(v=>v[1]<Math.min(...t)+1,0),south=pick(v=>v[1]>Math.max(...t)-1,0)
  const east=pick(v=>v[0]>Math.max(...s)-1,1)
  const mid=naveEnd/2,cx=31.45
  const A:Vertex=[-o,y,-o],B:Vertex=[cx,y,-o],C:Vertex=[cx,y,naveEnd+o],D:Vertex=[-o,y,naveEnd+o]
  const w:Vertex=[mid,r,mid],c:Vertex=[cx,r,mid]
  slope(F,[A,B,c,w]);slope(F,[D,C,c,w],.94);slope(F,[A,D,w],.97)
  for(const [ends,edge,sign] of [[north,Math.min(...t),1],[south,Math.max(...t),-1]] as const){
    const l=Math.min(...ends)-o,k=Math.max(...ends)+o,e=edge-sign*o,m=(l+k)/2,hip=edge+sign*9
    slope(F,[[l,y,e],[l,y,mid],[m,r,mid],[m,r,hip]],.97)
    slope(F,[[k,y,e],[k,y,mid],[m,r,mid],[m,r,hip]],.93)
    slope(F,[[l,y,e],[k,y,e],[m,r,hip]],sign>0?1:.95)
  }
  const n=Math.min(...east)-o,f=Math.max(...east)+o,e=Math.max(...s)+o,m=(n+f)/2,top=g+11.1
  slope(F,[[cx,y,n],[e,y,n],[e-8.8,top,m],[cx,top,m]])
  slope(F,[[cx,y,f],[e,y,f],[e-8.8,top,m],[cx,top,m]],.94)
  slope(F,[[e,y,n],[e,y,f],[e-8.8,top,m]],.93)
}

const towerHalf=3.5
/** Free-standing bell tower: two square tiers, an octagon, an open belfry and a gilt dome. */
export function drawBellTower(building:Building,b:Batches,height:Elevation,lod:Lod){
  const {p}=building
  if(p.length!==4)return false
  const ring=clockwise(p),g=mean(p,height),bottom=foot(p,height)
  const c:Point=[p.reduce((s,q)=>s+q[0],0)/4,p.reduce((s,q)=>s+q[1],0)/4]
  // The mapped outline is the paved base; the shaft itself is narrower.
  for(const [k,grow] of [[0,0],[1,-.45]] as const){
    const step=ring.map(([x,z]):Point=>{const d=Math.hypot(x-c[0],z-c[1]),s=1+grow/d;return [c[0]+(x-c[0])*s,c[1]+(z-c[1])*s]})
    for(const [i,q] of step.entries()){const f=new Face(q,step[(i+1)%4],b);f.panel(f.length/2,bottom,f.length,g+.2+k*.18-bottom,0,stone)}
    const f=new Face(step[0],step[1],b)
    const v=step.map(([x,z]):Vertex=>[(x-f.x)*f.u+(z-f.z)*f.v,g+.2+k*.18,(z-f.z)*f.u-(x-f.x)*f.v])
    slope(f,v,1,0xa8a196)
  }
  const e=ring.map((q,i)=>new Face(q,ring[(i+1)%4],b)).reduce((m,f)=>f.u>m.u?f:m)
  const F=new Face(c,[c[0]+e.u,c[1]+e.v],b),O:Axis=[0,0],base=g+.36,half=towerHalf
  for(let k=0;k<4;k++){
    const f=tangent(F,O,half,k*Math.PI/2),westSide=k===2,southSide=k===1
    f.panel(0,base,2*half,g+7.6-base,0,wall)
    for(const s of [-1,1])for(const x of [2.98,2.05])pilaster(f,s*x,base,g+6.6,.72,lod)
    f.box(0,g+6.75,2*half+.3,.22,.15,.15,trim)
    f.box(0,g+7.25,2*half+.8,.28,.4,.45,trim)
    slope(f,[[-half-.45,g+7.54,.45],[half+.45,g+7.54,.45],[half-.1,g+7.72,-.1],[-half+.1,g+7.72,-.1]])
    opening(f,0,g+5,1.05,1.35,0,lod)
    if(westSide)doorway(f,0,base,1.3,2.5,0,lod)
    else opening(f,0,g+1,1.15,1.7,0,lod)
    // The cross roof meets in the middle, so each gable ridge runs to the axis.
    pediment(f,0,half-.1,g+7.6,g+9.3,g+10.9,-.1,half-.1,g+10.9,lod,southSide,true)
  }
  const turn=Math.PI/4,oct=Math.PI/8,root=Math.SQRT2
  prism(F,O,[[2.75*root,g+9],[2.75*root,g+11.2]],4,turn,wall)
  prism(F,O,[[2.75*root,g+11.1],[2.98*root,g+11.2],[2.98*root,g+11.32],[2.6,g+11.6]],4,turn,roof)
  prism(F,O,[[3.25,g+11.3],[3.25,g+11.75],[3.35,g+11.8],[2.8,g+12.05]],8,oct,roof)
  prism(F,O,[[2.95,g+11.9],[2.95,g+12.3],[2.55,g+12.35]],8,oct,trim)
  prism(F,O,[[2.5,g+12.3],[2.5,g+16.9]],8,oct,wall)
  prism(F,O,[[2.5,g+16.7],[2.95,g+16.8],[3.1,g+17.45]],8,oct,trim)
  prism(F,O,[[3.12,g+17.45],[3.12,g+17.55],[2.3,g+17.85]],8,oct,roof)
  const seg=segments(lod)
  turned(F,O,[[2.35,g+17.7],[2.35,g+18.1],[2.2,g+18.2],[0,g+18.2]],seg,trim)
  for(let k=0;k<8;k++){
    const a=k*Math.PI/4,f=tangent(F,O,2.5*Math.cos(oct),a),r=a+oct
    archedWindow(f,0,g+13,.95,3.2,.03,lod)
    const spot=(q:number):Axis=>[q*Math.cos(r),q*Math.sin(r)]
    if(lod<2)turned(F,spot(2.6),[[.22,g+12.3],[.18,g+16.8]],lod?5:8,trim)
    turned(F,spot(2.02),[[.2,g+18.2],[.17,g+21.2]],lod===2?4:lod?6:10,trim)
    // Piers behind the columns carry the arches of the open belfry.
    const pier=tangent(F,O,1.75,r)
    pier.box(0,g+18.2,.42,2.5,0,.3,wall,true)
  }
  turned(F,O,[[1.45,g+20.75],[1.8,g+20.7],[1.8,g+21.2]],seg,wall)
  turned(F,O,[[0,g+21],[1.5,g+20.95]],seg,wall)
  turned(F,O,[[1.8,g+21.1],[2.3,g+21.2],[2.42,g+21.75],[2.2,g+21.85]],seg,trim)
  if(lod<2)turned(F,O,[[.62,g+19.35],[.5,g+19.6],[.36,g+20.2],[.12,g+20.5],[.05,g+21]],lod?8:14,bronze)
  turned(F,O,domeProfile(2.32,g+21.8,3,lod===0?10:lod===1?6:3),seg,gold,lod===2?0:.2)
  domeCross(tangent(F,O,0,Math.PI),O,g+24.7,g+27.5,seg,gold)
  return true
}
