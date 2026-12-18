import {curve} from './april.ts'
import type {Mouth} from './courtyardArch.ts'
import {opening,strip} from './fittings.ts'
import type {Face,Vertex} from './masonry.ts'
import {bayHalf,inner,outer} from './shevchenkoPlan.ts'

type Lod=0|1|2
// Соборний, 151 (Г. Вегман, 1950s). The central bay over the courtyard
// passage: a giant order of dark columns, a two-storey loggia, the coffered
// shell niche with oculi either side and a low pediment with ball finials.
// Proportions are scaled from Commons photographs 2013-2026 against the
// floor height. The niche depth and ornament are estimates. See docs/prospect.md.
const umber=0x67594e,dusk=0x3f362f,sand=0xd3b58a,tan=0xb59d80,glassDark=0x2e2a28

function column(f:Face,x:number,y:number,h:number,r:number,d:number,lod:Lod,full=false){
  const n=(lod===0?12:lod===1?8:6)*(full?2:1)
  // Half a shaft is enough against the wall; a free shaft goes all round.
  for(let i=0;i<n;i++){
    const at=(k:number,t:number):Vertex=>{
      const a=(full?2:1)*Math.PI*k/n,w=r*(1-.1*t)
      return [x-Math.cos(a)*w,y+t*h,d+Math.sin(a)*w]
    }
    f.poly(at(i,0),at(i+1,0),at(i+1,1),at(i,1),umber,.86+.14*Math.sin(Math.PI*(i+.5)/n))
  }
  f.box(x,y-.05,r*2.5,.45,d+r*1.25,r*2.5,dusk,true)
  f.box(x,y+h,r*2.4,.3,d+r*1.2,r*2.4,umber,true)
  f.box(x,y+h+.3,r*2.8,.2,d+r*1.4,r*2.8,tan,true)
}

// A half-disc of radial flutes. The wall has no real recess, so the shell
// is a shallow relief rising towards its hinge, shaded like the photographed niche.
function shell(f:Face,x:number,y:number,r:number,lod:Lod){
  const n=lod===2?8:18,hinge=.32
  for(let i=0;i<n;i++){
    const a=Math.PI*i/n,b=Math.PI*(i+1)/n
    const rim=(t:number,s:number):Vertex=>[x+Math.cos(t)*r*s,y+Math.sin(t)*r*s,.05+hinge*(1-s)]
    f.poly([x,y,.05+hinge],[x,y,.05+hinge],rim(a,1),rim(b,1),i%2?0x6f5b4e:0x56463d)
    if(lod<2)f.poly(rim(b,.55),rim(a,.55),rim(a,.6),rim(b,.6),0x4a3c35)
  }
  // Archivolt, coffer band and keystone.
  curve(f,x,y,r+.12,.08,.24,umber)
  curve(f,x,y,r+.45,.18,.36,tan)
  curve(f,x,y,r+.75,.24,.2,umber)
  f.box(x,y+r+.2,.7,.95,.42,.5,umber)
  if(lod===0)for(let i=1;i<12;i++){
    const a=Math.PI*i/12
    f.box(x+Math.cos(a)*(r+.45),y+Math.sin(a)*(r+.45)-.12,.22,.24,.26,.12,dusk)
  }
}

function oculus(f:Face,x:number,y:number,lod:Lod){
  curve(f,x,y,.25,.04,.5,glassDark,0,2*Math.PI)
  curve(f,x,y,.62,.12,.32,umber,0,2*Math.PI)
  if(lod<2)curve(f,x,y,.8,.08,.1,tan,0,2*Math.PI)
}

function finial(f:Face,x:number,y:number){
  f.box(x,y,.7,.55,.5,.7,umber,true)
  f.box(x,y+.55,.5,.12,.42,.5,tan,true)
  f.box(x,y+.67,.36,.5,.36,.36,umber,true)
  f.box(x,y+.8,.5,.24,.42,.5,umber,true)
}

// Dark cornice with modillions on every wall of an ensemble house and, on
// walls with shops or the passage, the dark brown shop storey (2014 photos).
export function ensembleFront(f:Face,spans:readonly [number,number][],y:number,rise:number,top:number,lod:Lod,storey:boolean){
  const w=f.length
  if(storey){
    for(const [u,span] of spans)f.panel(u,y-.4,span,rise+.35,.02,0x5a463b)
    f.box(w/2,y+rise-.05,w,.42,.24,.3,umber)
    f.box(w/2,y+2*rise+.02,w,.16,.16,.2,tan)
  }
  f.box(w/2,top-.62,w+.3,.62,.78,.86,umber)
  f.box(w/2,top-.86,w+.2,.24,.42,.5,tan)
  if(lod===0)for(let x=.5;x<w;x+=.85)f.box(x,top-.95,.18,.3,.66,.5,dusk)
}

// The end facing the square: a two-storey base, four free giant columns
// through the upper three floors in front of a dark loggia, entablature and
// pediment, as on the 2010 and 2014 Commons views. Column spacing is estimated.
export function cornerPortico(f:Face,y:number,rise:number,top:number,lod:Lod){
  const m=f.length/2,base=y+2*rise+.15,near=lod===0
  f.box(m,y-.6,f.length+.1,1.25,.12,.2,umber)
  f.box(m,base-.25,f.length+.3,.4,.5,.6,umber)
  f.panel(m,base+.15,12.6,top-base-.75,.03,dusk)
  for(let j=0;j<3;j++)for(const k of [-1,1]){
    const sill=base+.6+j*rise
    opening(f,m+k*3.8,sill,1.5,j===2?1.6:2.1,31+j+k,near)
    if(j<2)f.box(m+k*3.8,sill-.1,2.6,.12,.9,.95,tan)
  }
  for(const u of [-5.7,-1.9,1.9,5.7]){
    f.box(m+u,base+.15,1.25,.45,2.05,1.25,dusk,true)
    column(f,m+u,base+.6,top-base-1.45,.5,1.42,lod,true)
  }
  f.box(m,top-.85,13.8,.62,2.25,2.3,umber)
  f.box(m,top-.23,14.2,.3,2.45,2.5,tan)
  f.box(m,top+.07,14.4,.22,2.55,2.6,umber)
  const peak=2.6,span=7.2,d=2.5
  f.poly([m-span,top+.29,d-.1],[m+span,top+.29,d-.1],[m,top+.29+peak,d-.1],[m,top+.29+peak,d-.1],sand)
  f.poly([m+span,top+.29,-.4],[m-span,top+.29,-.4],[m,top+.29+peak,-.4],[m,top+.29+peak,-.4],tan)
  for(const s of [-1,1]){
    const ridge:Vertex=[m,top+.6+peak,d+.2],eave:Vertex=[m+s*(span+.3),top+.32,d+.2]
    const backRidge:Vertex=[m,top+.6+peak,-.5],backEave:Vertex=[m+s*(span+.3),top+.32,-.5]
    strip(f,m+s*(span+.3),top+.32,m,top+.6+peak,d+.2,.4,umber)
    if(s<0)f.poly(eave,ridge,backRidge,backEave,umber)
    else f.poly(ridge,eave,backEave,backRidge,umber)
  }
}

export function exedra(f:Face,m:Mouth,y:number,rise:number,top:number,lod:Lod){
  const x=m.x,near=lod===0
  const order=y+2*rise+.2
  // Dark surround which makes the passage read as the tall portal.
  f.panel(x,m.ceiling,5.2,order-m.ceiling,.05,dusk)
  opening(f,x,y+rise+1.35,1.5,1.8,5,near)
  for(const s of [-1,1]){
    for(const u of [inner,outer]){
      column(f,x+s*u,y-.1,order-y-.4,.42,.42,lod)
      // Pilaster behind the shaft.
      f.box(x+s*u,y,1.1,order-y,.14,.18,umber)
    }
  }
  // Entablature of the giant order.
  f.box(x,order,bayHalf*2,.55,.95,1.05,umber)
  f.box(x,order+.55,bayHalf*2+.3,.22,1.15,1.25,tan)
  f.box(x,order+.77,bayHalf*2+.5,.2,1.25,1.35,umber)
  // Two-storey loggia, recessed and dark, with ornamental pilasters.
  const loggia=order+1,spring=y+4*rise+.35
  f.panel(x,loggia,5.4,spring-loggia,.025,dusk)
  for(let j=0;j<2;j++){
    const sill=loggia+.5+j*rise
    opening(f,x,sill,1.4,1.85,11+j,near)
    f.box(x,sill-.12,3.2,.14,.6,.7,umber)
    if(lod<2)for(let k=-6;k<=6;k++)f.box(x+k*.24,sill-.02,.05,.9,.58,.05,umber)
  }
  for(const s of [-1,1]){
    const u=x+s*3.25
    f.box(u,loggia-.2,.85,spring-loggia+.2,.3,.36,umber)
    if(lod<2)for(let v=loggia+.3;v<spring-.6;v+=.9)f.box(u,v,.5,.45,.36,.1,tan)
    f.box(u,spring-.3,1.15,.3,.42,.48,tan)
  }
  f.box(x,spring-.32,7.6,.32,.5,.56,umber)
  shell(f,x,spring,2.7,lod)
  for(const s of [-1,1])oculus(f,x+s*5,spring+1.2,lod)
  // Low pediment over the bay, standing on the main cornice.
  const span=bayHalf+1.4,peak=2.6,base=top
  f.poly([x-span,base,.1],[x+span,base,.1],[x,base+peak,.1],[x,base+peak,.1],sand)
  f.poly([x+span,base,-.5],[x-span,base,-.5],[x,base+peak,-.5],[x,base+peak,-.5],tan)
  for(const s of [-1,1]){
    strip(f,x+s*(span+.4),base+.05,x,base+peak+.35,.75,.42,umber)
    const end=x+s*span,ridge:Vertex=[x,base+peak+.56,.75],eave:Vertex=[end+s*.4,base+.26,.75]
    const backRidge:Vertex=[x,base+peak+.56,-.55],backEave:Vertex=[end+s*.4,base+.26,-.55]
    if(s<0)f.poly(eave,ridge,backRidge,backEave,umber)
    else f.poly(ridge,eave,backEave,backRidge,umber)
    finial(f,x+s*(span+.2),base)
  }
  if(lod===0)for(let i=1;i<14;i++){
    const t=i/14
    for(const s of [-1,1])f.box(x+s*span*(1-t),base+peak*t-.12,.14,.16,.48,.3,dusk)
  }
}
