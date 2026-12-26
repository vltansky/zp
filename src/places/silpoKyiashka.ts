import {shopMark} from '../chains.ts'
import {bed,flightDepth,lower,plazaApron,ramp,silpoId,stairDepth,stairEnds,stairLength,stairPoint,stairShare,upper} from '../kyiashkaPlaza.ts'
import {silpoDoors} from './entrances/silpoKyiashka.ts'
import {floorAboveStairToe,riser,tread} from '../entrances.ts'
import {Face,type Batches,type Vertex} from '../masonry.ts'
import type {Elevation} from '../types.ts'
import type {Place} from './place.ts'

const panel=0x62749a,dark=0x4b5c82,rib=0xbcb07f,yellow=0xe2ae24,orange=0xd9622b

function disc(f:Face,x:number,y:number,r:number,d:number,col:number,n=12){
  const at=(i:number):Vertex=>[x+r*Math.cos(i*2*Math.PI/n),y+r*Math.sin(i*2*Math.PI/n),d]
  for(let i=1;i<n-1;i+=2)f.poly(at(0),at(i),at(i+1),at(Math.min(n,i+2)),col)
}

// Printed fruit on the ground floor windows of the street and plaza sides.
// Subjects follow the panorama, the drawing itself is simplified.
function fruit(f:Face,x:number,y:number,w:number,h:number,i:number,lod:number){
  const tone=[0xd58a45,0xa23c42,0x788445,0xc25c3c,0x66455c][i%5]
  f.panel(x,y,w-.12,h,.05,[0xd9dfe0,0x4c82ab,0xcfd8d6,0xd9dfe0,0x8fa9b8][i%5])
  if(i%2){
    // Plain bays between the prints keep their frames and glass.
    f.pane(x,y+.1,w-.5,h-.2,.06,3+i%4,0x9fb0b6)
    return
  }
  disc(f,x-w*.12,y+h*.48,h*.36,.062,tone)
  disc(f,x+w*.3,y+h*.3,h*.23,.066,[0xf0c15a,0x7f8f3c,0xb5303c][i%3])
  if(lod<2)disc(f,x-w*.12,y+h*.48,h*.28,.07,[0xf4b45e,0xd4585b,0xa3b25a,0xee8656,0x93597f][i%5])
}

function doorway(f:Face,door:typeof silpoDoors[number],elevation:Elevation,lod:number){
  const x=f.length*door.center,h=floorAboveStairToe(f.x+f.u*x,f.z+f.v*x,f.u,f.v,elevation,door),w=door.width
  for(let i=0;i<=door.count;i++){
    const d=door.landing+tread*i,y=h-riser*i
    f.box(x,y-.8,w,.8,d,d+.04,0x9d9a92,true)
    if(!lod)f.box(x,y-.044,w,.046,d+.018,.07,0xbdb9ae)
  }
  f.panel(x,h,w-.5,2.62,.09,0x2b3134)
  const n=w>5?4:2,leaf=(w-.9)/n
  for(let i=0;i<n;i++){
    const at=x+(i-(n-1)/2)*leaf
    f.pane(at,h+.06,leaf-.1,2.4,.12,4+i%2,0xc4ced0)
    if(lod<2)f.box(at+leaf/2,h,.07,2.56,.15,.07,0xd9dcda)
  }
  // The yellow surround stands out from the wall as a deep portal.
  for(const side of [-1,1])f.box(x+side*(w/2-.13),h-.5,.52,3.72,.85,.86,yellow,true)
  f.box(x,h+2.62,w+.26,.64,.87,.88,yellow,true)
}

function facade(f:Face,side:'plaza'|'street'|'yard'|'rear',y:number,bottom:number,top:number,elevation:Elevation,lod:number){
  const w=f.length,m=w/2,base=y+3.9
  f.panel(m,bottom,w,base-bottom,0,side==='yard'?0x3a5b96:0x6f7f92)
  f.panel(m,base,w,top-base,0,panel)
  f.box(m,base-.12,w+.1,.2,.42,.44,0x8c8a80,true)
  f.box(m,top-.16,w+.1,.2,.4,.42,0x8c8a80,true)
  const n=Math.round(w/1.52),pitch=w/n
  for(let i=0;i<=n;i++)f.box(Math.min(w-.09,Math.max(.09,i*pitch)),base+.05,.17,top-base+.12,.4,.41,rib,true)
  // Tall glazing between the ribs on the first floor, a low band above.
  for(let i=0;i<n;i++){
    const x=pitch*(i+.5),blind=side==='rear'||(i*7+3)%11===0
    if(!blind)f.pane(x,base+.75,pitch-.2,3,.05,1+i%3*3,0x9fb0b6)
    f.panel(x,base+4.55,pitch-.18,.12,.045,dark)
    f.pane(x,base+7.15,pitch-.2,.95,.05,3+i%4,0x7c8c98)
    if(lod<2)f.panel(x,base+6.1,pitch-.18,.1,.045,dark)
  }
  const doors=side==='plaza'?silpoDoors:[]
  const free=(x:number,half:number)=>doors.every(s=>Math.abs(x-w*s.center)>s.width/2+half)
  const count=Math.round(w/3.05),bay=w/count
  for(let i=0;i<count;i++){
    const x=bay*(i+.5)
    if(!free(x,bay/2))continue
    const grade=elevation(f.x+f.u*x,f.z+f.v*x)
    const sill=Math.max(grade+.35,y-.9),h=base-.45-sill
    if(side==='plaza'||side==='street')fruit(f,x,sill,bay,h,i+(side==='street'?2:0),lod)
    else if(side==='yard')f.panel(x,sill,bay-.12,h,.04,i%4===2?0x8ea2c6:0x2f4f8c)
  }
  if(side==='yard')f.box(m,base-1,w,.86,.1,.11,orange)
}

function letters(f:Face,x:number,y:number,w:number,h:number,text:string,size:number,col:number,ink:number,d:number){
  f.box(x,y,w,h,d,.2,col,true)
  f.text(text,x,y+(h-size)/2,size,d+.02,ink)
}

function signs(f:Face,y:number,top:number,lod:number){
  const w=f.length,base=y+3.9
  // «Сільпо» is an oval board across the cornice.
  const x=w-6.2,cy=top-.35
  for(const [scale,d,col] of [[1,.62,0x252c6a],[.97,.66,0xf9f8ef]] as const){
    const at=(i:number):Vertex=>{const a=i*Math.PI/12
      return [x+3.35*scale*Math.cos(a),cy+1.12*scale*Math.sin(a)+.16*Math.cos(a),d]}
    for(let i=1;i<23;i+=2)f.poly(at(0),at(i),at(i+1),at(Math.min(24,i+2)),col)
  }
  shopMark(f,'silpo',x,cy-1.08,5.6,2.16,.7)
  letters(f,w-23,top-2.05,11.6,2.5,'МЕБЛІ СОВА',1.95,0xf0cf2f,0xc7332c,.62)
  for(const [s,a,h,col,ink] of [[8,6.2,2.9,0x8cc6e6,0xe4603f],[18,4.4,2.5,0x6f8a3a,0xf1e6b0],
    [27.5,5,2.7,0xcfe2ec,0x3c6ea0],[36,4.2,2.3,0x7c9a42,0xc23f34]] as const){
    f.box(w-s,base+.9,a,h,.5,.1,col,true)
    if(lod===2)continue
    f.panel(w-s-a*.22,base+1.25,a*.36,h-.75,.52,ink)
    f.panel(w-s+a*.22,base+1.9,a*.4,.3,.52,0xf5f2ea)
  }
}

function plaza(b:Batches,elevation:Elevation,lod:number){
  // Treads follow the falling street in one piece, without joints in height.
  const n=lod===2?2:6,step=stairLength/n
  const f=new Face(stairPoint(0,0),stairPoint(stairLength,0),b)
  const ends=Array.from({length:n+1},(_,i)=>stairEnds(i*step,elevation))
  const tones=[0xcac5b8,0xc3beb1,0xd0cbbf]
  for(let i=0;i<n;i++){
    const l=i*step,r=l+step
    const y=(k:number,share:number)=>ends[k][1]+(ends[k][0]-ends[k][1])*share
    const tread=(from:number,to:number,share:number,below:number,col:number)=>{
      const a=y(i,share),c=y(i+1,share),e=y(i,below)-(below?0:.3),g=y(i+1,below)-(below?0:.3)
      f.poly([l,a,to],[r,c,to],[r,c,from],[l,a,from],col)
      f.poly([l,e,to],[r,g,to],[r,c,to],[l,a,to],col,.78)
    }
    tread(-plazaApron,0,1,stairShare(.01),0x8b8a86)
    let d=0
    for(let k=0;k<upper+lower;k++){
      if(k===upper){
        const a=stairShare(d+.001),c=stairShare(d+ramp-.001)
        f.poly([l,y(i,c),d+ramp],[r,y(i+1,c),d+ramp],[r,y(i+1,a),d],[l,y(i,a),d],0xa39f95)
        d+=ramp
      }
      const next=k===upper+lower-1?0:stairShare(d+flightDepth+.01)
      tread(d,d+flightDepth,stairShare(d+flightDepth-.001),next,tones[k%3])
      d+=flightDepth
    }
  }
  // Cheek kerbs at both ends of the flights.
  for(const x of [.12,stairLength-.12]){
    const [top,foot]=stairEnds(x,elevation)
    f.box(x,foot-.5,.24,top-foot+.56,.1,.5,0xe4e1d8,true)
    f.box(x,foot-.5,.24,(top-foot)*.56+.52,flightDepth*upper+ramp,ramp+flightDepth*upper-.1,0xe4e1d8,true)
  }
  // Three stepped rings hold the dry flower bed in the middle of the plaza.
  const sides=lod===2?12:28
  for(const [k,r] of bed.radii.entries())for(let i=0;i<sides;i++){
    const at=(j:number):[number,number]=>{const a=-j*2*Math.PI/sides
      return [bed.p[0]+r*Math.cos(a),bed.p[1]+r*Math.sin(a)]}
    const g=new Face(at(i),at(i+1),b),h=elevation(...bed.p)
    g.box(g.length/2,h-.6,g.length+.03,.78+k*.11,.14,.36,[0xb9b5aa,0xaeaa9f,0xa39f94][k],true)
  }
}

export const place:Place={name:'silpo-kyiashka',buildings:[[silpoId,{facade({b,ring,y,bottom,top,lod,elevation}){
  for(const [i,a] of ring.entries()){
    const f=new Face(a,ring[(i+1)%ring.length],b)
    // Outward normal of a wall: east is the plaza, north is Кияшка.
    const side=f.v<-.9?'plaza':f.u<-.9?'street':f.v>.9?'yard':'rear'
    facade(f,side,y,bottom,top,elevation,lod)
    if(side!=='plaza')continue
    signs(f,y,top,lod)
    for(const door of silpoDoors)doorway(f,door,elevation,lod)
  }
  plaza(b,elevation,lod)
  return true
}}]]}
