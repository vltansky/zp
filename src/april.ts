import {rearLintel,towerRear} from './polyakYards.ts'
import type {Elevation,Point} from './types.ts'
import type {Frontage} from './storefronts.ts'
import {Face,type Batches,type Vertex} from './masonry.ts'
import {roundPane} from './fanlight.ts'
import {condenser,strip} from './fittings.ts'
import {aprilGallery,type Tower,type TheatreSection} from './aprilPlan.ts'

type Lod=0|1|2
const limestone=0xeacfa8,stone=0xc6a482,cream=0xffeac9,iron=0x3e3734
const roof=0x965745,shadow=0x826759

export function curve(f:Face,x:number,y:number,r:number,d:number,width:number,col:number,start=0,end=Math.PI) {
  for(let i=0;i<12;i++){
    const a=start+i*(end-start)/12,b=start+(i+1)*(end-start)/12
    strip(f,x+r*Math.cos(a),y+r*Math.sin(a),x+r*Math.cos(b),y+r*Math.sin(b),d,width,col)
  }
}

export function balcony(f:Face,x:number,y:number,w:number,glass:boolean,lod:Lod) {
  f.box(x,y-.21,w+.23,.21,1.12,1.18,stone)
  if(glass){
    f.box(x,y,w,2.83,1,1.04,0xb3a998)
    f.pane(x,y+.92,w-.11,1.8,1.025,1)
    f.box(x,y+2.81,w+.24,.13,1.13,1.17,0x725247)
    f.box(x,y+.81,w+.05,.08,1.08,.11,0x635a4f)
    if(lod===0)for(let i=-6;i<=6;i++)f.panel(x+i*w/14,y,.018,.81,1.026,0x8d837e)
  }else{
    for(const v of [.11,.88,1])f.box(x,y+v,w,.044,1.06,.072,iron,true)
    if(lod!==2){
      for(let i=-7;i<=7;i++)f.panel(x+i*w/14,y,.043,1.01,1.04,iron)
      for(const u of [-w/2,w/2]){
        f.box(x+u,y+.98,.059,.059,1.06,1.1,iron,true)
        for(const p of [.21,.44,.67,.89])f.box(x+u,y,.038,1,p,.038,iron,true)
      }
    }
  }
  if(lod!==2)for(const u of [-w*.33,w*.33]){
    f.box(x+u,y-.39,.24,.19,.84,.93,0xb5a18d)
    f.box(x+u,y-.51,.21,.12,.45,.56,0xc5ab92)
  }
}

function pilaster(f:Face,x:number,y:number,h:number,w:number,lod:Lod){
  f.box(x,y,w,h,.364,.391,limestone)
  f.box(x,y,w+.26,.35,.45,.48,stone)
  f.box(x,y+h-.28,w+.23,.23,.46,.515,stone)
  f.box(x,y+h-.117,w+.49,.17,.53,.578,cream)
  if(lod!==0)return
  for(const sign of [-1,1]){
    f.panel(x+sign*(w/2-.06),y+.39,.047,h-.786,.373,0xc8b69d)
    curve(f,x+sign*.29,y+h-.37,.127,.499,.088,cream,0,Math.PI*2)
  }
}

function crest(f:Face,x:number,y:number,lod:Lod){
  f.box(x,y,2.63,.99,.095,.36,stone,true)
  for(let i=0;i<12;i++){
    const a=Math.PI*i/12,b=Math.PI*(i+1)/12
    const top=(t:number):Vertex=>[x+1.51*Math.cos(t),y+.51+1.46*Math.sin(t),.17]
    f.poly([top(b)[0],y,.17],[top(a)[0],y,.17],top(a),top(b),limestone)
  }
  curve(f,x,y+.48,1.49,.188,.143,cream)
  curve(f,x,y+.77,.431,.199,.427,shadow,0,Math.PI*2)
  curve(f,x,y+.77,.538,.21,.145,cream,0,Math.PI*2)
  if(lod===0){
    for(const side of [-1,1])curve(f,x+side*1.51,y+.48,.33,.206,.124,cream,0,Math.PI*2)
    f.box(x,y+1.8,.4,.27,.257,.49,cream,true)
  }
}

function lantern(b:Batches,center:Point,y:number,angle:number,lod:Lod,north:boolean) {
  const radius=north?2.71:2.57,depth=radius*Math.cos(Math.PI/8)
  const point=(i:number):Point=>[center[0]+radius*Math.cos(angle-i*Math.PI/4),center[1]+radius*Math.sin(angle-i*Math.PI/4)]
  for(let i=0;i<8;i++){
    const f=new Face(point(i),point(i+1),b),m=f.length/2,w=f.length
    const h=north?6.47:6.76
    for(const [v,d,t,c] of [[-.26,.41,.31,iron],[0,.29,.44,stone],[.31,.16,.32,cream],[h-.61,.23,.23,stone],[h-.33,.36,.34,cream]]){
      f.box(m,y+v,w+d*.85,t,d,.78,c,true)
    }
    // The recess darkens the back wall without closing the visible side
    // reveals when the lantern is seen diagonally across the square.
    f.box(m,y+4.56,w,1.15,0,.37,limestone,true)
    f.panel(m,y+.11,w*.67,4.51,-.94,0x302a2a)
    if(lod!==2)for(const s of [-1,1])f.box(m+s*.21,y+.52,.068,3.25,-.17,.131,0x55473c,true)
    for(const s of [-1,1]){
      f.box(m+s*(m+.624)/2,y+.53,m-.624,4.05,0,.366,limestone,true)
      f.box(m+s*.66,y+.6,.095,3.36,.129,.18,cream,true)
      f.box(m+s*.93,y+.5,.235,4.95,.11,.16,cream,true)
    }
    for(let j=0;j<10;j++){
      const a=Math.PI*j/10,c=Math.PI*(j+1)/10
      const arc=(t:number,d:number):Vertex=>[m+.628*Math.cos(t),y+3.96+.628*Math.sin(t),d]
      const p=arc(c,0),q=arc(a,0)
      f.poly(p,q,[q[0],y+4.6,0],[p[0],y+4.6,0],limestone)
      f.poly(q,p,arc(c,-.36),arc(a,-.36),shadow)
      f.poly(arc(a,-.36),arc(c,-.36),[p[0],y+4.6,-.36],[q[0],y+4.6,-.36],stone)
    }
    curve(f,m,y+3.96,.67,.12,.092,cream)
    f.box(m,y+h,w,.77,-.038,.13,iron,true)
    f.box(m,y-.34,w+.42,.19,.49,.64,0x46352b,true)
    f.box(m,y+h+.74,w+.16,.16,.09,.365,stone,true)
    f.box(0,y+h,.33,.94,.17,.49,limestone,true)
    if(lod!==2){
      f.box(m,y+.84,w+.3,.079,.33,.083,iron,true)
      for(let j=0;j<8;j++)f.box(.28*j,y+.11,.037,.75,.311,.04,iron,true)
    }
    if(i===(north?5:0)&&lod!==2){
      for(const sign of [-1,1])f.box(m+sign*.362,y-.35,.083,h+1.46,.937,.08,iron,true)
      for(let j=0;j<20;j++)f.box(m,y-.34+j*.39,.762,.061,.942,.073,iron,true)
      for(let j=0;j<7;j++){
        const h=y+.23+j*1.14
        for(const sign of [-1,1])f.box(m+sign*.362,h,.084,.066,.944,.96,iron,true)
      }
    }
    if(i!==0)continue
    f.box(m,y+h-.12,depth*2-.15,.26,-.075,depth*2-.15,stone,true)
    f.box(m,y+h,.97,north?1.1:1.85,-depth+.485,.97,cream,true)
    f.box(m,y+h+.87,.31,3.14,-depth+.155,.31,0x976941,true)
    f.box(m,y+h+3.93,.153,4.3,-depth+.077,.145,0x55453a,true)
    const peak=y+h+8.23
    f.box(m,peak-.33,.66,.073,-depth+.079,.158,iron,true)
    f.box(m,peak-.07,.237,.33,-depth+.113,.226,0xaa8045,true)
    for(const s of [-1,1]){
      strip(f,m,peak-.16,m+s*.35,peak+.28,-depth+.111,.093,iron)
      strip(f,m+s*.35,peak+.28,m+s*.11,peak+.16,-depth+.113,.081,iron)
    }
    curve(f,m,peak+.28,.111,-depth+.114,.09,0x6f5335,0,Math.PI*2)
  }
}

function towerSide(f:Face,y:number,t:Tower,side:number,rise:number,lod:Lod,elevation:Elevation) {
  const w=f.length,m=w/2,top=y+t.storeys*rise,wide=side%2===1
  const north=t.number==='214',tint=north?0xf6f0e2:0xf0e4d2
  f.panel(m,y-1.48,w,4.87,.024,north?0xf1dca7:0xc4b7a6,f.batches.stucco,2.3,.57)
  f.panel(m,y+3.37,w,top-y-3.37,.025,tint,f.batches.stucco,3.12,.77)
  for(const v of [3.36,4*rise,6*rise,t.storeys*rise]){
    const d=v===3.36?.14:.51
    f.box(m,y+v-.11,w+d*2,.13,d,d+.15,shadow)
    f.box(m,y+v,w+d*2,.26,d+.04,d+.11,cream)
    if(d>.2){
      f.panel(m,y+v-.66,w,.26,.113,0x987f6a)
      f.box(m,y+v-.49,w+.6,.39,.31,.36,limestone)
      f.box(m,y+v+.27,w+1.24,.111,.645,.72,stone)
    }
  }
  for(const s of [-1,1]){
    f.box(m+s*(m-.48),y-.68,1.02,4*rise+.71,.194,.28,stone)
    for(const v of [4,6]){
      pilaster(f,m+s*(m-.7),y+rise*v+.26,rise*2-.7,.85,lod)
      pilaster(f,m+s*(m*.337),y+rise*v+.26,rise*2-.7,.62,lod)
    }
  }
  const rear=!north&&side===3
  if(rear)towerRear(f,y,elevation,lod)
  for(let k=0;k<3;k++){
    const x=m+(k-1)*w*.235
    if(!north&&side===0){
      f.pane(x,y+.39,2.83,2.54,.12,k===1?12:k+2)
      f.box(m,y+3.03,w-.7,.61,.39,.45,0x216055)
    }else if(!rear){
      f.box(x,y+.24,2.31,2.74,.12,.16,stone)
      f.pane(x,y+.3,1.96,2.51,.138,k===1?13:6)
    }
    for(let j=1;j<t.storeys;j++){
      const seed=(side*7+k*9+j*3+Number(north))%12
      const ledge=k===1&&!wide&&(j===3||j===7)||wide&&k!==1&&(j===3||j===5||j===7)
      const enclosed=ledge&&!north&&k===1
      const floor=y+rise*j+.56,sill=floor+(ledge?.11:.734)
      const width=wide&&k===1?.93:ledge?1.74:1.53
      const height=ledge?2.44:1.84
      if(lod===0)f.panel(x,sill-.089,width+.2,height+.19,.058,0x836d59)
      f.roomWindow(x,sill,width,height,lod===0?.108:.147,seed)
      if(lod!==2)f.box(x,sill-.086,width+.28,.091,.255,.28,cream)
      if(j===7)f.box(x,sill+height+.046,width+.32,.138,.27,.309,cream)
      if(ledge)balcony(f,x,floor,2.42,enclosed,lod)
      if(lod===0&&!ledge&&seed===5)condenser(f,x+1.51,sill+.63)
    }
  }
  f.box(m,top+.36,w-.19,.79,.04,.43,stone,true)
  f.box(m,top-.56,w+.35,.19,.326,.38,0x95816a)
  if(!north&&side===0){
    // The 2015 view shows a dark green fascia with red letters. The
    // game glyph atlas lacks an apostrophe, so its mark is a separate stroke.
    f.text('ТІЛЬКИ СВІЖЕ М ЯСО',m,y+3.061,.504,.424,0xbd3d3a)
    f.panel(m+1.55,y+3.46,.054,.092,.431,0xbd3d3a)
    for(const sign of [-1,1]){
      curve(f,m+sign*5.86,y+3.37,.402,.417,.792,0x274937,0,Math.PI*2)
      curve(f,m+sign*5.86,y+3.37,.786,.422,.041,stone,0,Math.PI*2)
    }
  }
  if(north&&side===0)f.text('214',1.14,y+2.74,.291,.125,iron)
  f.box(m,top+1.11,w-.12,.13,.093,.54,cream,true)
  crest(f,m,top+.44,lod)
  for(const s of [-1,1]){
    const post=m+s*(m-.54)
    f.box(post,top+.57,.73,.25,.33,.73,stone,true)
    f.box(post,top+.82,.49,.38,.23,.49,limestone,true)
    f.box(post,top+1.18,.65,.12,.32,.65,cream,true)
    if(lod!==2){
      f.box(m+s*(m-2.24),top+.62,2.63,.068,.026,.069,iron,true)
      for(let i=0;i<6;i++)f.box(post-s*(.45+i*.401),top+.57,.036,.52,.049,.044,iron,true)
    }
  }
  if(lod!==2)for(let j=0;j<32;j++)f.box((j+.5)*w/32,top-.31,.18,.18,.47,.229,cream)
  const dx=t.center[0]-f.x,dz=t.center[1]-f.z
  const u=dx*f.u+dz*f.v,d=dz*f.u-dx*f.v
  const tip:Vertex=[u,top+4.66,d]
  f.poly([0,top+.48,0],[w,top+.48,0],tip,tip,roof)
  if(lod===0)for(let i=0;i<=21;i++){
    const a=w*i/21,x=u*.66+a*.34
    f.poly([a,top+.51,0],[a+.052,top+.51,0],[x+.046,top+3.28,d*.66],[x,top+3.28,d*.66],0xb8674d)
  }
}

export function twin(t:Tower,b:Batches,elevation:Elevation,lod:Lod){
  const rise=3.56,y=elevation(...t.center)
  const [a,c]=t.foot
  for(let i=0;i<4;i++)towerSide(new Face(t.foot[(i+1)%4],t.foot[i],b),y,t,i,rise,lod,elevation)
  lantern(b,t.center,y+t.storeys*rise+3.07,Math.atan2(a[1]-c[1],a[0]-c[0])+Math.PI/8,lod,t.number==='214')
}


export function arch(f:Face,x:number,y:number,w:number,h:number,idx:number,lod:Lod) {
  const r=w/2
  f.pane(x,y,w,h,.072,idx%12)
  roundPane(f,x,y+h,r,0,.074,idx,lod===2?6:12,0xdddde0)
  curve(f,x,y+h,r+.1,.106,.18,cream)
  if(lod!==2){
    f.box(x,y+h,w,.077,.147,.15,limestone)
    for(const sign of [-1,1]){
      f.box(x+sign*(r+.11),y,.19,h,.161,.22,limestone)
      strip(f,x,y+h,x+sign*r*.75,y+h+r*.665,.105,.046,0xc7b59f)
    }
  }
}

// The arch above the driveway connects to the tower, but the covered
// passage must remain open below. The driveable gap follows the OSM walls.
export function flower(f:Face,x:number,y:number,d:number,r:number,lod:Lod){
  curve(f,x,y,r,d,r*.23,cream,0,2*Math.PI)
  if(lod===2)return
  curve(f,x,y,r*.77,d+.016,r*.17,shadow,0,2*Math.PI)
  for(let i=0;i<10;i++){
    const a=i*Math.PI/5
    strip(f,x,y,x+r*.73*Math.cos(a),y+r*.73*Math.sin(a),d+.042,r*.23,0xd2b290)
  }
  curve(f,x,y,r*.17,d+.049,r*.23,cream,0,2*Math.PI)
}

function gallery(b:Batches,y:number,lod:Lod){
  const {start,end,width,depth}=aprilGallery
  const f=new Face(start,end,b)
  const m=f.length/2
  f.box(m,y+4.71,f.length+.25,14.38,-.36,6.27,stone,true)
  f.box(m,y+4.37,f.length+.12,.41,.28,6.99,limestone,true)
  // Two recessed leaves frame the opening at 214. Leave the centre
  // unobstructed under the connecting wing.
  for(const sign of [-1,1]){
    const pier=m+sign*(m-width/2)
    f.box(pier,y-.66,width,5.07,.24,depth,0xc18f7b,true)
    for(let i=0;i<8;i++)f.box(pier,y+.12+i*.54,1.49,.039,.26,7.12,shadow,true)
    f.box(pier,y+3.96,1.65,.19,.42,7.36,limestone,true)
    f.box(pier,y+4.15,1.88,.22,.5,7.47,cream,true)
    for(let i=0;i<3;i++){
      const height=y+5.12+i*3.33
      f.box(m+sign*2.18,height,3.8,.102,.28,.49,shadow,true)
      if(lod!==2)for(let k=-2;k<=2;k++)
        f.box(m+sign*2.18+k*.69,height+.14,.54,.26,.12,.21,0xcaaf92)
    }
  }
  for(let i=0;i<6;i++)f.box(m,y+4.19,f.length-2.86,.18,-.1-1.24*i,.19,shadow,true)
  f.box(m,y+4.72,8.12,.32,.24,.29,stone,true)
  f.box(m,y+5.04,8.42,.12,.35,.42,cream,true)
  if(lod!==2){
    for(let i=-6;i<=6;i++)flower(f,m+i*.57,y+4.875,.261,.127,lod)
    for(let j=0;j<2;j++)for(let i=0;i<3;i++)flower(f,m,y+5.76+j*3.33+i*.95,.174,.31,lod)
  }
  f.box(m,y+19.08,f.length+.34,.32,.37,7.29,limestone,true)
  for(const sign of [-1,1]){
    const x=m+sign*2.18
    f.box(x,y+5.1,3.66,13.44,.013,.47,limestone)
    for(const j of [0,1,2,3]){
      const h=y+5.5+j*3.33
      if(j<2)arch(f,x,h,2.89,1.37,4+j,lod)
      else f.roomWindow(x,h,2.96,2.19,.067,4+j)
      f.box(x,h-.11,3.52,.16,.31,.52,cream)
    }
  }
}

// The 173 corner has a faceted curved balcony with brackets under the slab.
function cornerBay(f:Face,x:number,y:number,lod:Lod){
  const pieces=lod===0?12:6,w=3.22
  const point=(i:number,h:number,scale=1):Vertex=>{
    const t=i/pieces
    return [x+(t-.5)*w*scale,y+h,.18+1.04*scale*Math.sin(t*Math.PI)]
  }
  for(let i=0;i<pieces;i++){
    const tint=i%2?0xc4baad:0xb5aa9d
    f.poly(point(i,-.28),point(i+1,-.28),point(i+1,.49),point(i,.49),tint)
    f.poly(point(i,.49),point(i+1,.49),point(i+1,.59),point(i,.59),cream)
    f.poly(point(i,.59),point(i+1,.59),point(i+1,2.8),point(i,2.8),0x53626a)
    f.poly(point(i,2.78),point(i+1,2.78),point(i+1,2.95),point(i,2.95),0x745a4c)
    f.poly(point(i,2.95),point(i+1,2.95),[x,y+2.95,0],[x,y+2.95,0],roof)
    if(lod!==2){
      const [u,,d]=point(i,.62)
      f.box(u,y+.55,.053,2.25,d+.011,.056,0xc9c6ba)
      f.box(u,y-.25,.032,.74,d+.014,.048,cream)
    }
  }
  for(let i=2;i<pieces;i+=lod===0?2:1){
    const [u,,d]=point(i,0)
    for(let tier=0;tier<3;tier++){
      f.box(u,y-.45-tier*.165,.27-tier*.043,.17,d*(1-tier*.24),d*.83,limestone)
    }
  }
}

function wingRoof(f:Face,top:number,lod:Lod) {
  const span=f.length
  const hip:Vertex=[6.8,top+2.39,-7],end:Vertex=[span-6.8,top+2.39,-7]
  f.poly([-.28,top,.31],[span+.28,top,.31],end,hip,0x90574a)
  f.poly([span+.28,top,-14],[-.28,top,-14],hip,end,0x7a4d41)
  f.poly([-.28,top,-14],[-.28,top,.31],hip,hip,0x885747)
  f.poly([span+.28,top,.31],[span+.28,top,-14],end,end,0x865141)
  for(let x=9;x<span-6;x+=14.15){
    f.box(x,top+1.42,.86,1.87,-4.29,.98,0xd0bc9f,true)
    f.box(x,top+3.26,.98,.16,-4.24,1.11,0xb89a77,true)
    if(lod!==2&&x<span-14){
      f.box(x+6,top+.61,1.74,.97,-1.81,1.96,0x806256,true)
      f.panel(x+6,top+.67,1.15,.8,-1.75,0x322f2d)
      for(const side of [-1,1])strip(f,x+6,top+2.15,x+6+side*1.19,top+1.48,-1.74,.144,0x684838)
    }
  }
}

export function squareWing(id:number,edge:number,f:Face,y:number,rise:number,top:number,shops:Frontage[],lod:Lod){
  const north=id===87150230
  if(!north&&id!==91461846)return false
  const long=edge===(north?0:2)
  if(!long&&edge!==1)return false
  if(north&&long)gallery(f.batches,y,lod)
  if(!north&&long){
    // The two wings meet at an angle. Span the gap across the walking
    // direction so the fascia and soffit face the street, not the tower wall.
    const g=new Face([155.74,-368.62],[150.96,-368.6],f.batches)
    const back=(x:number):Point=>[g.x+g.u*x+4.21*g.v,g.z+g.v*x-4.21*g.u]
    rearLintel(new Face(back(g.length),back(0),f.batches),y,top,lod)
    const mid=g.length/2
    g.box(mid,y+4.45,g.length+.15,top-y-4.46,0,4.21,0xb8a58f,true)
    g.box(mid,top-.22,g.length+.51,.53,.38,4.69,limestone,true)
    g.box(mid,y+4.08,g.length+.36,.41,.21,4.44,stone,true)
    for(const side of [-1,1]){
      const pier=mid+side*(mid-.24)
      g.box(pier,y-1,.48,5.08,.16,.51,stone,true)
      for(let i=0;i<9;i++)g.box(pier,y+i*.45,.51,.032,.19,.56,shadow,true)
      g.box(pier,y+3.79,.69,.29,.28,.61,cream,true)
    }
    for(let i=1;i<6;i++)g.box(mid,y+3.94,g.length,.15,-i*.69,.137,shadow,true)
    for(let i=-4;i<=4;i++)flower(g,mid+i*.45,y+4.28,.24,.152,lod)
    arch(g,mid,y+4.65,1.98,1.94,2,lod)
    balcony(g,mid,y+8.21,2.41,false,lod)
    g.roomWindow(mid,y+8.35,1.64,2.43,.117,3)
    g.roomWindow(mid,y+12.39,2.23,2.16,.116,2)
    curve(g,mid,y+15,1.57,.112,.32,cream)
    for(let i=0;i<=10;i++){
      const a=i*Math.PI/10
      strip(g,mid+1.08*Math.cos(a),y+15+1.08*Math.sin(a),mid+1.51*Math.cos(a),y+15+1.51*Math.sin(a),.21,.132,stone)
    }
  }
  wingRoof(f,top,lod)
  const w=f.length,m=w/2,n=long?22:12,unit=w/n
  f.panel(m,y-.95,w,1.95,.043,0x867163,f.batches.basement,3,.66)
  for(const level of [3,5]){
    const floor=level===5?top:y+3*rise
    f.box(m,floor-.24,w+.18,.31,.327,.417,stone)
    f.box(m,floor+.034,w+.63,.16,.531,.573,cream)
    f.box(m,floor-.333,w+.052,.092,.293,.316,0x947759)
  }
  for(let i=0;i<n;i++){
    const x=(i+.5)*unit
    const index=north?i:n-i-1
    const ornate=index%4===0||index%4===2
    if(ornate)pilaster(f,x-.406*unit,y+3*rise+.14,top-y-3*rise-.44,.67,lod)
    for(let j=0;j<5;j++){
      const seed=i*7+j*3+(north?2:5)
      if(!j){
        if(shops.some(shop=>Math.abs(x-shop.center)<shop.width*.5+1.7))continue
        arch(f,x,y+1.03,2.01,1.61,seed,lod)
        continue
      }
      const floor=y+j*rise+.57
      const projecting=(index%4===2||index%6===1)&&(j===2||j===4||j===3&&index%4===2)
      const sill=floor+(projecting?.07:.73),wh=projecting?2.71:1.96
      const narrow=index%4===0&&j>=3
      f.roomWindow(x,sill,narrow?1.21:1.84,wh,.065,seed%12)
      if(lod!==2)f.box(x,sill-.11,narrow?1.42:2.11,.14,.217,.23,cream)
      if(projecting)balcony(f,x,floor,2.36,seed%5<2,lod)
      if(lod===0&&j===3&&index%4===0)curve(f,x,floor+3.17,.298,.122,.169,cream,0,Math.PI*2)
      if(lod===0&&seed%11===0&&!projecting)condenser(f,x+1.21,sill+.04)
    }
  }
  if(!long){
    const x=north?w-1.85:1.72
    const floor=y+3*rise+.56
    if(north)balcony(f,x,floor,3.13,true,lod)
    else cornerBay(f,x,floor,lod)
    crest(f,x,top+.235,lod)
    for(let k=0;k<3;k++)f.box(x,floor-.31-k*.155,3.17-k*.56,.16,.99-.14*k,1.12-.14*k,stone)
  }
  return true
}

// The tall spire beyond the bridge is a separate landmark. Its shaft is
// recessed into the corner roof, with three openings per side and four urns.
export function spire(b:Batches,y:number,lod:Lod) {
  const corner=(i:number):Point=>[-252+6.14*Math.cos(-.1-i*Math.PI/2),-697+6.14*Math.sin(-.1-i*Math.PI/2)]
  for(let i=0;i<4;i++){
    const f=new Face(corner(i),corner(i+1),b),m=f.length/2
    f.panel(m,y+18.72,2*m,12.53,0,0xedc69f,b.stucco,2.8,.82)
    f.pane(m+1.79,y+26.07,.7,1.41,.041,2)
    for(const v of [29.14,30.56,37.62,38.5,39.09]){
      const d=v>38?1.2:.518
      f.box(m,y+v,2*(m+d),.41,d,d+.4,v===37.62?stone:cream)
    }
    for(const s of [-1,0,1]){
      f.panel(m+s*2.32,y+31.21,1.99,6.42,0,0x47352f)
      arch(f,m+s*2.32,y+31.85,1.83,3.41,2,lod)
    }
    for(const s of [-1.5,-.5,.5,1.5]){
      pilaster(f,m+s*2.32,y+31.21,6.41,.49,lod)
    }
    if(lod!==2)for(let j=0;j<15;j++)f.box(.59*j,y+38.06,.239,.357,.77,1.09,stone)
    f.box(m,y+39.41,2*m,.26,0,2*m,0x978f81,true)
    f.box(m,y+39.65,4.16,1.18,-m+2.08,3.91,stone,true)
    f.box(0,y+39.47,.65,1.59,.39,.71,cream,true)
    f.box(0,y+41,.38,.64,.22,.49,0xa99576,true)
    const tier=(t:number,side:number):Vertex=>[m+side*2.2*(1-t),y+40.79+t*11.69,-m+2.2*(1-t)]
    for(let j=0;j<10;j++){
      const t=j/10,u=(j+1)/10
      f.poly(tier(t,-1),tier(t,1),tier(u,1),tier(u,-1),j%2?0x70524a:0x513d37)
      if(lod!==2)strip(f,tier(t,-1)[0],tier(t,-1)[1],tier(t,1)[0],tier(t,1)[1],tier(t,1)[2]+.08,.102,iron)
    }
    if(i===0)f.box(m,y+52.39,.137,3.06,-m+.07,.137,0x7a5a39,true)
  }
}

function gable(f:Face,x:number,y:number,w:number,rise:number,depth:number,color:number,lod:Lod){
  const left:Vertex=[x-w/2,y,depth],right:Vertex=[x+w/2,y,depth],peak:Vertex=[x,y+rise,depth]
  f.poly(left,right,peak,peak,color)
  for(const sign of [-1,1]){
    strip(f,x+sign*w/2,y,x,y+rise,depth+.025,.38,0x725046)
    strip(f,x+sign*w/2,y-.17,x,y+rise-.17,depth+.055,.114,0xe0c5a0)
  }
  if(lod===2)return
  curve(f,x,y+.37,.264,depth+.083,.519,0x4c3b30,0,Math.PI*2)
  curve(f,x,y+.37,.342,depth+.106,.138,0xffddaf,0,Math.PI*2)
}

export function theatre(f:Face,section:TheatreSection,shops:Frontage[],lod:Lod,elevation:Elevation){
  const {top,gables,end,portico}=section
  const w=f.length,m=w*.5,n=end?3:w<10?2:Math.round(w/3.54)
  const amber=0xefc18c,oat=0xffdcaa
  f.panel(m,top-24,w,16.48,0,amber,f.batches.stucco,3.5,.68)
  f.panel(m,top-7.53,w,7.54,0,oat,f.batches.stucco,3.4,.86)
  for(const h of [top-7.61,top-.26]){
    f.box(m,h-.21,w+.3,.23,.34,.37,0x996d45)
    f.box(m,h,w+.71,.23,.61,.67,0xf6d1a1)
  }
  if(w>20)wingRoof(f,top,lod)
  if(end)gable(f,m,top-.28,w+.8,2.81,.453,amber,lod)
  if(portico){
    gable(f,m,top-.15,11.6,2.35,1.31,amber,lod)
    f.box(m,top-.42,11.6,.42,1.45,1.56,stone,true)
    f.box(m,top-7.76,11.67,.44,1.46,1.58,stone,true)
    for(let j=-2;j<=2;j++)pilaster(f,m+2.63*j,top-7.34,6.87,.62,lod)
  }
  for(const x of gables)gable(f,x,top-.33,5.09,1.96,.67,oat,lod)
  for(let i=0;i<n;i++){
    const x=(i+.5)*w/n
    const y=elevation(f.x+x*f.u,f.z+x*f.v)
    const shop=shops.find(s=>Math.abs(x-s.center)<s.width*.5+1.71)
    if(!shop){
      const base=top-14.77
      f.box(x,base-.67,w/n,.62,.38,.42,0x524334)
      f.pane(x,y+.26,w/n-.26,Math.max(.47,base-y-.98),.131,7,0xa6afa1)
    }
    for(let j=0;j<4;j++){
      const bay=top-14.85+3.61*j
      const hasDeck=!end&&w>15&&(i%4===2&&j===1||i%4===1&&j===2||i%4===3&&j===3)
      const h=hasDeck?2.41:1.86,s=bay+(hasDeck?.11:.82)
      // A few centimetres between adjacent planes collapse to the same
      // depth at 200 m. Reserve the narrow moulding for the near page.
      if(lod===0)f.panel(x,s-.072,1.77,h+.124,.044,0x93643e)
      f.roomWindow(x,s,1.61,h,lod===0?.108:.155,(i+j*3)%12)
      if(lod!==2)f.box(x,s-.104,1.91,.133,.253,.27,j>1?stone:shadow)
      if(hasDeck)balcony(f,x,bay,2.56,i%3===0,lod)
      if(lod===0&&j===2&&i%6===0)condenser(f,x+1.27,s)
    }
  }
}
