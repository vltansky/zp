import {inward} from '../../../classicalParts.ts'
import {markDoor} from '../../../doorways.ts'
import {flyFlag,stateFlag} from '../../../flagCloth.ts'
import {Face} from '../../../masonry.ts'
import type {Place} from '../../place.ts'
import {turned} from '../../../turnedForms.ts'
import {arch,archivolt,band,bays,gable,mass,sash,type Span} from './parts/massing.ts'
import {trident} from './parts/trident.ts'

// Dnipro central station from a street photo of the 2010s. Both wings mirror
// about the great arch; the mapped plan gives every setback.
const wall=0xd9d2c0,trim=0xe7e0cf,roof=0x6f6a63,base=0xa9a091,dark=0x39434a,shadow=0x9d9788
const centre=82.4
const H={link:11,order:11.2,cornice:13.6,attic:18.6,hall:23.4,tower:30}
type Lod=0|1|2

const span=(s:number,a:number,b:number):Span=>s>0?[centre+a,centre+b]:[centre-b,centre-a]

function glazedArch(f:Face,x:number,y:number,r:number,d:number,lod:Lod,rings:number){
  const seg=lod===2?8:16
  for(let k=0;k<seg;k++){
    const a=Math.PI*k/seg,b=Math.PI*(k+1)/seg
    f.glow([x,y,d],[x+r*Math.cos(a),y+r*Math.sin(a),d],[x+r*Math.cos(b),y+r*Math.sin(b),d],[x,y,d],0x5d6a70)
  }
  archivolt(f,x,y,r-.12,r+r*.1,d+.3,.4,trim,seg)
  if(lod===2)return
  for(let i=1-rings;i<rings;i++){
    const u=r*i/rings,h=Math.sqrt(r*r-u*u)
    f.box(x+u,y,i%2?.1:.17,h,d+.16,.12,trim)
  }
  for(let j=1;j<rings;j++){
    const v=r*j/rings
    f.box(x,y+v,2*Math.sqrt(r*r-v*v),j%2?.1:.17,d+.15,.1,trim)
  }
}

function hall(f:Face,y:number,lod:Lod){
  const d=-8,low=y-1.5
  mass(f,[centre-13.4,centre+13.4],d,-30,low,y+H.hall-2.4,wall,roof)
  mass(f,[centre-9,centre+9],d+.25,-29.8,y+H.hall-2.4,y+H.hall-.3,wall)
  band(f,[centre-13.3,centre+13.3],d,-30,y+H.hall-2.7,.55,.35,trim)
  band(f,[centre-9,centre+9],d+.25,-29.8,y+H.hall-.5,.4,.3,trim)
  gable(f,[centre-9.2,centre+9.2],d+.5,-30,y+H.hall-.1,1.7,wall,roof,.25)
  const g=new Face(inward(f,centre-13,d),inward(f,centre+13,d),f.batches),m=g.length/2,s=7.5,r=7.6
  glazedArch(g,m,y+s,r,.15,lod,6)
  archivolt(g,m,y+s,r+.9,r+1.5,.65,.6,trim,lod===2?8:20)
  archivolt(g,m,y+s,r+1.5,r+2.9,.35,.3,wall,lod===2?8:20)
  if(lod<2)for(let k=0;k<=22;k++){
    const a=Math.PI*k/22,c=Math.cos(a),n=Math.sin(a)
    g.poly([m+(r+1.55)*c+.05*n,y+s+(r+1.55)*n-.05*c,.4],[m+(r+2.85)*c+.05*n,y+s+(r+2.85)*n-.05*c,.4],
      [m+(r+2.85)*c-.05*n,y+s+(r+2.85)*n+.05*c,.4],[m+(r+1.55)*c-.05*n,y+s+(r+1.55)*n+.05*c,.4],shadow)
  }
  // Entrance storey under the arch: doors between short columns.
  g.panel(m,y,15.4,5.9,.12,dark)
  g.box(m,y+5.9,17.4,1.5,1.5,1.5,trim,true)
  for(const x of bays(m-7.7,m+7.7,7)){
    sash(g,x,y+.15,1.7,3.1,.2,lod,3);sash(g,x,y+3.5,1.7,2.1,.2,lod,8)
    if(lod===0)markDoor(g,'door',x,y,{name:'Вокзал'})
  }
  for(let i=0;i<8;i++)turned(g,[m-7.7+15.4*i/7,.95],[[.42,y],[.36,y+5.9]],lod===2?5:10,trim)
  trident(g,m,y+18.1,2.7,.5,0xb8860b)
  if(lod<2){
    f.box(centre,y+H.hall,.14,6.2,d-3,.14,0xd8d8d4,true)
    flyFlag(f,centre+.1,y+H.hall+6,d-3.05,2.7,1.8,stateFlag,lod)
  }
  const back=new Face(inward(f,centre+13.4,-30),inward(f,centre-13.4,-30),f.batches)
  glazedArch(back,back.length/2,y+8.2,6.4,.15,lod,5)
  for(const x of bays(4,back.length-4,7))sash(back,x,y+.3,1.9,4.6,.15,lod,5)
}

function wing(f:Face,y:number,s:number,lod:Lod){
  const low=y-1.5,porch=-4.6,pier=span(s,13,21.2)
  // The attic over the long hall, set back behind the colonnade roof.
  const body=span(s,13,49),walls=mass(f,body,porch,-30.1,low,y+H.attic,wall,roof)
  band(f,body,porch,-30.1,y+H.attic-.55,.55,.35,trim)
  const entabl=span(s,13,49.3),mid=(entabl[0]+entabl[1])/2,wide=entabl[1]-entabl[0]
  f.box(mid,y+H.order,wide,H.cornice-H.order-.5,.25,.25-porch,wall,true)
  f.box(mid,y+H.cornice-.5,wide+1.4,.5,.95,.95-porch,trim,true)
  f.box(mid,y+H.order+.75,wide+.24,.16,.37,.37,trim)
  f.box(mid,low,wide,1.75,.3,.3-porch,base)
  // Tower: solid corner below, two stepped caps above with a blind frame.
  mass(f,pier,-.9,-20,y+H.cornice,y+H.tower-1,wall,roof)
  band(f,pier,-.9,-20,y+22.4,.7,.6,trim)
  band(f,pier,-.9,-20,y+H.tower-2.3,.3,.3,trim)
  band(f,pier,-.9,-20,y+H.tower-1.1,1.1,.7,trim)
  const solid=span(s,17.3,22.2)
  f.box((solid[0]+solid[1])/2,y,solid[1]-solid[0],H.order,-.35,4.2,wall)
  const tower=new Face(inward(f,pier[0],-.9),inward(f,pier[1],-.9),f.batches),w=tower.length
  if(lod<2){
    for(const x of [1.1,w-1.1])tower.box(x,y+14.5,1.1,7.9,.16,.2,trim)
    tower.box(w/2,y+24.3,w-2.2,2.6,.12,.14,trim)
    tower.panel(w/2,y+24.6,w-2.8,2,.14,wall)
  }
  const sides=lod===2?6:14
  const shaft=(t:number,d:number)=>{
    const at:readonly [number,number]=[centre+s*t,d]
    turned(f,at,[[.95,y+.25],[.95,y+.5],[.8,y+.7],[.78,y+4],[.66,y+H.order-1],[.66,y+H.order-.75],[.98,y+H.order-.2],[.98,y+H.order]],sides,trim)
  }
  for(let i=0;i<8;i++)shaft(23.6+i*3.52,-.75)
  for(const [t,d] of [[14.3,-.75],[14.3,-4.2],[14.3,-7.6]])shaft(t,d)
  // Two storeys of glazing behind the columns, then lunettes in the attic.
  const inner=new Face(inward(f,body[0],porch),inward(f,body[1],porch),f.batches)
  const at=(t:number)=>s>0?t-13:36-(t-13)
  for(let i=0;i<7;i++){
    const x=at(25.36+i*3.52)
    sash(inner,x,y+5.6,1.9,3.9,.15,lod,i)
    arch(inner,x,y+.6,1.9,3.9,.1,dark,lod===2?4:8)
    if(lod<2)inner.box(x,y+5.3,2.5,.22,.3,.3,trim)
  }
  for(const t of [27,40])glazedArch(inner,at(t),y+14.8,2,.12,lod,3)
  if(lod===0)markDoor(inner,'door',at(28.88),y,{name:'Вокзал'})
  const letters='ВОКЗАЛ'
  const name=new Face(inward(f,Math.min(centre+s*26,centre+s*44),porch-.8),inward(f,Math.max(centre+s*26,centre+s*44),porch-.8),f.batches)
  for(const [i,c] of [...letters].entries()){
    const x=name.length*(i+.5)/letters.length
    name.text(c,x,y+H.attic+.35,2.5,0,0xf4f4f0,true)
    if(lod<2)name.box(x,y+H.attic,.08,2.6,-.06,.08,0x8d8f8e,true)
  }
  const [,right,back,left]=walls,end=s>0?right:left
  for(const x of bays(1.5,back.length-1.5,9)){sash(back,x,y+1,2,3.6,.12,lod,2);sash(back,x,y+6.2,2,3.2,.12,lod,4)}
  for(const x of bays(2,end.length-2,5))sash(end,x,y+13,1.4,2.4,.12,lod,6)
}

function link(f:Face,y:number,s:number,lod:Lod){
  const front=s>0?-11.3:-6.7,back=s>0?-26:-23.6,at=span(s,48.9,65.4)
  const walls=mass(f,at,front,back,y-1.5,y+H.link,wall,roof)
  const g=walls[0],n=5
  f.box((at[0]+at[1])/2,y-1.5,at[1]-at[0],2.3,front+.15,.15,base)
  f.box((at[0]+at[1])/2,y+5.4,at[1]-at[0],.25,front+.2,.2,trim)
  f.box((at[0]+at[1])/2,y+H.link-.5,at[1]-at[0],.6,front+.6,.6,trim,true)
  // A low pitched roof parallel with the front.
  const m=(front+back)/2,top=y+H.link+2
  f.poly([at[0],y+H.link+.1,front+.6],[at[1],y+H.link+.1,front+.6],[at[1],top,m],[at[0],top,m],roof)
  f.poly([at[1],y+H.link+.1,back-.3],[at[0],y+H.link+.1,back-.3],[at[0],top,m],[at[1],top,m],roof)
  for(const w of [g,walls[2]])for(const [i,x] of bays(1,w.length-1,n).entries()){
    arch(w,x,y+1.2,1.5,3.1,.12,dark,lod===2?4:8)
    sash(w,x,y+6.9,1.5,2.3,.12,lod,i)
    if(lod<2)w.box(x,y+6.6,2,.18,.25,.25,trim)
  }
}

function pavilion(f:Face,y:number,s:number,lod:Lod){
  const at=span(s,65.2,82.4),back=s>0?-32.5:-30.2,mid=(at[0]+at[1])/2,eave=14.2
  const walls=mass(f,at,-.5,back,y-1.5,y+eave,wall,roof)
  gable(f,at,-.6,back,y+eave,2.6,wall,roof,.5)
  f.box(mid,y+eave-.5,at[1]-at[0],.5,-.05,.5,trim,true)
  for(const c of [at[0]+1.9,at[1]-1.9])for(const d of [0,back+4]){
    mass(f,[c-1.9,c+1.9],d,d-4,y-1.5,y+15.4,wall)
    band(f,[c-1.9,c+1.9],d,d-4,y+12.6,.45,.35,trim)
    band(f,[c-1.9,c+1.9],d,d-4,y+15,.7,.45,trim)
  }
  const g=new Face(inward(f,at[0],-.5),inward(f,at[1],-.5),f.batches),m=g.length/2
  glazedArch(g,m,y+7.2,3.6,.12,lod,4)
  archivolt(g,m,y+7.2,4.1,4.6,.35,.3,trim,lod===2?8:14)
  g.panel(m,y+.2,7,4.2,.1,wall)
  for(const x of bays(m-4,m+4,3)){
    sash(g,x,y+.15,1.9,3.5,.16,lod,4)
    if(lod===0)markDoor(g,'door',x,y,s>0?{name:'Каси'}:undefined)
  }
  g.box(m,y+4.2,9.4,.3,1.4,1.4,trim,true)
  if(s>0)g.text('КАСИ',m,y+4.9,1.35,.5,0x394043)
  for(const w of [walls[1],walls[3]])for(const [i,x] of bays(4.5,w.length-4.5,5).entries()){
    arch(w,x,y+1.2,1.8,3.6,.12,dark,lod===2?4:8)
    sash(w,x,y+7.2,1.7,2.8,.12,lod,i)
  }
}

export const place:Place={name:'dnipro-station',buildings:[[32202196,{replace({b,building:{p},elevation,lod}){
  const f=new Face(p[14],p[1],b)
  const y=(elevation(...p[14])+elevation(...p[1])+elevation(...inward(f,centre,0)))/3
  hall(f,y,lod)
  for(const s of [-1,1]){wing(f,y,s,lod);link(f,y,s,lod);pavilion(f,y,s,lod)}
  return true
}}]]}
