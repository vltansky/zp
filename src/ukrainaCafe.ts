import {Face,type Vertex} from './masonry.ts'
import {pair,tableTop} from './cafeTable.ts'
import {riser,tread} from './stairDimensions.ts'
import {center,front,half,level,opening,row,steps,tables} from './places/entrances/ukraina.ts'
import type {Elevation} from './types.ts'

const linen=0xefe6ce,canvas=0xd9ad72,wood=0x654236,walnut=0x392e2b,steel=0x373b3d

function panes(f:Face,x:number,y:number,w:number,n:number){
  f.box(x,y,w,2.88,.13,.16,steel)
  const bay=w/n
  for(let i=0;i<n;i++)f.pane(x-w/2+(i+.5)*bay,y+.12,bay-.095,2.64,.16,5,0x95a9ab)
  f.box(x,y+2.18,w,.07,.2,.08,steel)
}

// The parking-side return is the end of the dining room, not another loading bay.
export function jobsReturn(f:Face,low:number,lod:number,height:Elevation){
  const w=f.length,m=w/2,y=height(f.x,f.z)+steps*riser
  f.panel(m,y-1.55,w,1.55,.05,wood)
  panes(f,m,y,w-.65,6)
  f.box(m,y+2.88,w,.98,.34,.37,walnut)
  f.text('JOBS CAFE',m,y+2.99,.73,.36,linen,true)
  f.box(m,low-.23,w,.26,.21,.27,steel)
  if(lod<2)for(let i=1;i<6;i++)f.panel(i*w/6,y+3.86,.027,low-y-4.09,.02,0x887e71)
}

function rails(f:Face,left:number,right:number,d:number,y:number,n:number,lod:number){
  const w=right-left,c=(left+right)/2
  f.box(c,y+.92,w,.105,d+.075,.15,linen,true)
  f.box(c,y+.12,w,.09,d+.05,.1,linen,true)
  for(let i=0;i<=n;i++){
    const x=left+i*w/n
    f.box(x,y,.115,1.04,d+.065,.13,linen,true)
    if(i===n||lod===2)continue
    for(const s of [-1,1]){
      const a=y+.47-.37*s,b=y+.47+.37*s
      const p:Vertex=[x,a,d],q:Vertex=[x+w/n,b,d],r:Vertex=[x+w/n,b+.1,d],t:Vertex=[x,a+.1,d]
      f.poly(p,q,r,t,linen)
      f.poly(t,r,q,p,linen)
    }
  }
}

function furniture(f:Face,x:number,y:number,lod:number){
  f.box(x,y,.09,tableTop,row+.045,.09,steel,true)
  f.box(x,y+tableTop-.055,pair.width,.055,row+pair.depth/2,pair.depth,wood,true)
  for(const chair of pair.chairs){
    const a=x+chair.u,b=a+Math.sign(chair.u)*.2
    f.box(a,y+chair.y-.07,.46,.07,row+.23,.46,0x766957,true)
    f.box(b,y+chair.y,.052,.4,row+.23,.46,walnut,true)
    if(lod<2)for(const s of [-1,1])f.box(a,y,.38,chair.y-.07,row+s*.19+.02,.043,wood,true)
  }
}

// The terrace on plan 1 is outside bay 16. Its dimensions are fitted to
// the wall and the bike rack, with a central stair and crossed white rails.
export function jobsCafe(f:Face,low:number,lod:number,height:Elevation){
  const x=f.x+center*f.u,z=f.z+center*f.v,y=level(x,z,f.u,f.v,height)
  const a=center-half,b=center+half,top=y+2.97
  f.box(f.length/2,low-.24,f.length,.26,.25,.27,steel)
  panes(f,center,y,half*2,10)
  f.box(center,y-1.4,half*2,1.345,front,front,wood,true)
  f.box(center,y-.055,half*2,.055,front,front,0x936a4a,true)
  for(let i=1;i<steps;i++){
    f.box(center,y-riser*steps-.12,opening*2,(steps-i)*riser+.12,front+i*tread,tread,wood,true)
    f.box(center,y-riser*i-.035,opening*2,.035,front+i*tread+.015,tread,0xa07c5d,true)
  }
  const roof:Vertex[]=[[a,top+.58,0],[a,top,front+.26],[b,top,front+.26],[b,top+.58,0]]
  f.poly(roof[0],roof[1],roof[2],roof[3],canvas)
  f.poly(roof[3],roof[2],roof[1],roof[0],0xc09257)
  f.box(center,top-.16,2*half,.18,front+.26,.13,canvas,true)
  if(!lod)for(let i=0;i<36;i++){
    const x=a+(i+.5)*half/18,d=front+.265
    f.poly([x-.2,top-.15,d],[x-.1,top-.224,d],[x+.1,top-.224,d],[x+.2,top-.15,d],canvas)
  }
  if(lod<2)for(let i=0;i<=8;i++){
    const a=center-half+i*half/4
    f.panel(a,top+.6,.026,low-top-.84,.018,0x938778)
  }
  f.box(center,top+.59,4.94,.94,.24,.26,walnut)
  f.text('JOBS CAFE',center,top+.71,.7,.26,linen,true)
  for(const s of [-1,1]){
    const end=center+s*half,inside=center+s*opening
    rails(f,Math.min(end,inside),Math.max(end,inside),front,y,3,lod)
    const side=new Face([f.x+end*f.u,f.z+end*f.v],[f.x+end*f.u-f.v,f.z+end*f.v+f.u],f.batches)
    rails(side,0,front,0,y,2,lod)
    for(const u of [end,inside,(end+inside)/2]){
      f.box(u,y,.13,top-y,front-.015,.14,linen,true)
      if(lod<2)f.box(u,top-.12,.09,.12,front,.09,0xffd381,true)
    }
    const toe=steps*tread
    f.box(inside,y-steps*riser,.11,1.06,front+toe,.12,linen,true)
    const hand=new Face([f.x+inside*f.u,f.z+inside*f.v],[f.x+inside*f.u-f.v,f.z+inside*f.v+f.u],f.batches)
    for(const h of [.22,.94]){
      const l=y+h,r=l-steps*riser
      const p:Vertex=[front,l,0],q:Vertex=[front+toe,r,0],t:Vertex=[front+toe,r+.1,0],v:Vertex=[front,l+.1,0]
      hand.poly(p,q,t,v,linen)
      hand.poly(v,t,q,p,linen)
    }
  }
  for(const u of tables)furniture(f,center+u,y,lod)
}
