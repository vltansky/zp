import {Face,hash,type Batches,type Vertex} from './masonry.ts'
import type {Elevation,Point} from './types.ts'

// The hotel on Festival Square as the August 2016 panoramas show it: yellow
// loggias over the boulevard, a bare concrete strip and white faceted window
// cells over the avenue, both on one blue glass podium. Sides that no
// panorama reaches (the yard) stay plain. See docs/places/intourist.md.
const floors=9,storey=2.89,stone=0xe3cf93,pier=0x8b6952,green=0x93c7a0,steel=0x1f3a48,granite=0xa9a8a2
const towerLift=30
const tower=floors*storey

/** Reflective blue sheet. Samples a clear patch of the shared glass atlas. */
function sheet(f:Face,x:number,y:number,w:number,h:number,d:number,tint:number){
  const buf=f.batches.glass,u=2.18/4,v=1-2.6/4,s=.04
  f.vertex(buf,[x-w/2,y,d],tint,u,v);f.vertex(buf,[x+w/2,y,d],tint,u+s,v)
  f.vertex(buf,[x+w/2,y+h,d],tint,u+s,v+s);f.vertex(buf,[x-w/2,y+h,d],tint,u,v+s)
  buf.quad()
}
/** Curtain wall of the podium, about 2.4 m wide panes in six rows. */
function glazing(f:Face,bottom:number,base:number,lod:number){
  const w=f.length,m=w/2,n=Math.max(2,Math.round(w/2.4)),bay=w/n,foot=base-8.3,row=(base-foot)/6
  f.panel(m,bottom,w,base-bottom,0,steel)
  f.box(m,bottom,w,foot-bottom,.12,.14,granite)
  if(lod===2)sheet(f,m,foot,w-.1,base-foot-.1,.05,0x5fb4c6)
  else for(let j=0;j<n;j++)for(let k=0;k<6;k++){
    // Sheets reflect the sky more towards the top. Their small differences are invented.
    const tint=[0x3b7d92,0x4488a0,0x4f9ab0,0x5aaabd,0x66b9ca,0x72c6d4][k]
    sheet(f,bay*(j+.5),foot+k*row+.035,bay-.07,row-.07,.05+.012*hash(j*17+k*5),tint)
  }
  f.box(m,base-.12,w+.06,.16,.16,.18,0x9fb0b4)
}

function loggias(f:Face,base:number,top:number,lod:number){
  const w=f.length,m=w/2,bays=10,bay=w/bays,room=bay/2,deep=1.15
  f.panel(m,base,w,tower,-deep,green)
  for(let k=0;k<=floors;k++)f.box(m,base+storey*k-.13,w,.17,.02,deep+.02,k?0xc9c3ad:0x5d4838)
  for(let j=0;j<=bays;j++){
    f.box(Math.min(w-.17,Math.max(.17,j*bay)),base,.34,tower,.1,deep+.1,pier)
    if(j<bays&&lod<2)f.box((j+.5)*bay,base,.09,tower,-.02,deep-.02,0xa9cfae)
  }
  for(let k=0;k<floors;k++){
    const y=base+storey*k
    for(let j=0;j<bays;j++){
      const x=(j+.5)*bay
      f.box(x,y+.02,bay-.36,1,.07,.09,stone,true)
      if(!lod){
        f.box(x,y+1.02,bay-.36,.05,.1,.14,0x6f5140)
        // Ribbed cladding with rust streaks below the rail.
        for(let i=1;i<16;i++)f.panel((j+.03+i*.0588)*bay,y+.05,.05,.95,.076,hash(j*31+k*7+i)>.8?0xb98d4c:0xc9b377)
      }
      for(const s of [-1,1]){
        const c=x+s*room/2
        f.panel(c,y+.05,room-.75,2.25,.02-deep,0xe5e5dc)
        if(lod)f.panel(c,y+.95,room-1,1.25,.04-deep,0x33434b)
        else for(const [u,p,h] of [[-.62,.72,2.05],[.4,1.1,1.25]])sheet(f,c+u,y+2.2-h,p,h,.04-deep,hash(j*13+k*3+s)>.6?0x9fb3b6:0x5d7780)
      }
    }
  }
  // Glazed top storey: nine wide openings and a closed bay at the avenue end.
  const y=base+tower,h=top-.45-y
  f.panel(m,y,w,h,-.25,0x2c3a40)
  f.box(m,y,w,.5,.03,.3,stone)
  f.box((bays-.5)*bay,y,bay,h,.03,.3,stone)
  for(const s of [-.2,.2])f.panel((bays-.5+s)*bay,y+1.7,.35,.5,.04,0x4a4a45)
  for(let j=0;j<bays;j++){
    f.box(Math.max(.2,j*bay),y,.4,h,.05,.32,stone)
    if(lod<2&&j<9)for(let i=1;i<6;i++)f.box((j+i/6)*bay,y+.5,.07,h-.5,-.14,.1,0xb9b7a9)
    if(lod<2&&j<9)f.box((j+.5)*bay,y+1.75,bay-.4,.08,-.13,.1,0xb9b7a9)
  }
}

// White cells narrow towards a projecting window, so the rows read as facets.
function cells(f:Face,base:number,top:number,lod:number){
  const w=f.length,from=9,n=10,cell=(w-from)/n
  f.panel(w/2,base,w,top-base,0,0x9c978e)
  if(!lod)for(let k=1;k<floors+1;k++)f.panel(from/2,base+k*storey,from,.035,.012,0x827e76)
  if(!lod)for(const x of [3,6])f.panel(x,base,.035,top-base,.012,0x827e76)
  f.panel((w+from)/2,base,w-from,tower,.03,0xd9d7cf)
  for(let j=0;j<n;j++){
    const x=from+(j+.5)*cell
    f.panel(x,base+tower+1.1,.28,1.5,.02,0x4c4b48)
    for(let k=0;k<floors;k++){
      const y=base+k*storey,a=cell/2-.05,b=.82,l=y+.1,h=y+storey-.1,u=y+.95,v=y+2.35,d=.62
      // Some concrete surrounds were still unpainted.
      const tone=hash(j*7+k*19)>.78&&j<8?0xaaa69c:0xe6e4dc
      if(lod===2){f.panel(x,u,2*b,v-u,.05,0x3b474d);continue}
      const back:Vertex[]=[[x-a,l,.03],[x+a,l,.03],[x+a,h,.03],[x-a,h,.03]],front:Vertex[]=[[x-b,u,d],[x+b,u,d],[x+b,v,d],[x-b,v,d]]
      for(let i=0;i<4;i++)f.poly(back[i],back[(i+1)%4],front[(i+1)%4],front[i],tone,[.72,.88,1,.95][i])
      f.panel(x,u,2*b,v-u,d,0x4c4a46)
      for(const s of lod?[0]:[-1,1])sheet(f,x+s*b/2,u+.07,(lod?2*b:b)-.12,v-u-.14,d+.02,hash(j*3+k*11+s)>.55?0x8aa1ab:0x5f7681)
    }
  }
}

function yard(f:Face,base:number,top:number,lod:number){
  const w=f.length,n=Math.floor(w/3.3)
  f.panel(w/2,base,w,top-base,0,0xa99c88)
  if(w<15)return
  for(let j=0;j<n;j++)for(let k=0;k<floors;k++){
    const x=w*(j+.5)/n,y=base+k*storey+.9
    f.panel(x,y,1.7,1.5,.03,0xd9d8d0)
    if(lod)f.panel(x,y+.09,1.52,1.32,.045,0x44525a)
    else for(const s of [-1,1])sheet(f,x+s*.4,y+.09,.7,1.32,.045,0x6c828b)
  }
}

export function intourist(b:Batches,ring:Point[],top:number,bottom:number,lod:number){
  const base=top-towerLift
  for(const [i,a] of ring.entries()){
    const f=new Face(a,ring[(i+1)%ring.length],b),w=f.length
    if(i!==1)glazing(f,bottom,base,lod)
    if(i===0)loggias(f,base,top,lod)
    else if(i===1)cells(f,base,top,lod)
    else yard(f,base,top,lod)
    f.box(w/2,top-.42,w+(i?0:.8),.46,i?.12:.95,i?.14:1.1,i?0xb6ac97:0xd8bd82,true)
    if(i)continue
    f.box(w-9,top,12.3,4.32,-.32,4.88,0xbab9ad,true)
    f.panel(w-9,top+.42,10.81,3.49,-.29,0x252b30)
    f.text('HOTEL INTOURIST',m(w),top+.38,1.82,.13,0xf4f3ee)
  }
}
const m=(w:number)=>w/2-6

/** Podium wing past the avenue end of the tower: stone portal, canopy and roof flags. */
export function podium(b:Batches,ring:Point[],top:number,bottom:number,lod:number,shared:(p:Point,q:Point)=>boolean){
  for(const [i,a] of ring.entries()){
    const next=ring[(i+1)%ring.length]
    if(shared(a,next))continue
    glazing(new Face(a,next,b),bottom,top,lod)
  }
}
export function portal(f:Face,x:number,y:number,top:number,lod:number,ground:Elevation){
  const h=top-y-.9
  for(const s of [-1,1])f.box(x+s*3.6,y-.4,1.1,h+.4,.9,1,0xb3b1aa,true)
  f.box(x,y+h-1.1,8.3,1.1,.92,1.02,0xb3b1aa,true)
  f.panel(x,y,6.1,h-1.1,.08,0x16262e)
  sheet(f,x,y+3.4,5.9,h-4.6,.12,0x4f9ab0)
  f.box(x,y+3.05,7.6,.24,2.6,2.6,0xc9ccca,true)
  f.panel(x,y,2.6,2.7,.13,0x3a2b22)
  if(lod<2)for(const s of [-.6,.6])sheet(f,x+s,y+.08,1.06,2.5,.16,0x6f8a92)
  if(lod<2)for(const s of [-2.2,2.2]){
    const at=ground(f.x+f.u*(x+s)-f.v*2.4,f.z+f.v*(x+s)+f.u*2.4)
    f.box(x+s,at,.1,y+3.05-at,2.45,.1,0xd8dad8,true)
  }
}
