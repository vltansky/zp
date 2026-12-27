import {flyFlag} from '../flagCloth.ts'
import {Face,type Batches} from '../masonry.ts'
import type {Point} from '../types.ts'
import type {Place} from './place.ts'

// Zaporizhzhia regional museum, Troitska 29 (former Noble Assembly).
// Heights come from Commons photos (docs/places/trinity-museum.md); the
// plan, including the corner arc, is the OSM footprint.
const id=213121090
const granite=0xd8beb4,pink=0xb59a90,column=0xc8b0a6,stucco=0xbdb19f,trim=0xd2c6b0,shade=0x6d5a52,
  dome=0x8d989d,glassDark=0x39424a,door=0x5a3c2a
// Circle through the four arc vertices that agree within 0.5 m. The fifth
// arc vertex sits 3 m outside it, so that edge is drawn as wing.
const centre:Point=[5476.37,4064.78],radius=13.9
const arc=new Set(['5463.74,4071.81','5469.76,4077.02','5480.59,4077.82','5486.21,4074.61','5489.85,4068.21'])
const street=new Set(['5434.85,4034.96','5493.43,4063'])
const key=(p:Point)=>`${p[0]},${p[1]}`
const H={plinth:1.2,wing:15.5,order:6.5,cornice:17,attic:22.2,rise:3.2}

function arched(f:Face,x:number,y:number,w:number,h:number,lod:number){
  // Rectangular light plus a stepped head; the archivolt reads at mid range.
  f.box(x,y-.18,w+.5,.18,.22,.3,trim)
  f.pane(x,y,w,h,.02,3,0xd9e0e4)
  const steps=lod?2:4
  for(let i=0;i<steps;i++){
    const t=(i+1)/(steps+1),wide=w*Math.sqrt(1-t*t)
    f.panel(x,y+h+i*w/2/steps,wide,w/2/steps,.02,glassDark)
  }
  if(lod<2)f.box(x,y+h+w/2,.4,.32,.12,.14,trim)
}

function drumBay(f:Face,y:number,bottom:number,front:boolean,lod:number){
  const w=f.length,o=y+H.order
  // Rusticated ground storey.
  f.panel(w/2,bottom,w,y+H.order-bottom,0,granite,f.batches.basement,1.6)
  if(lod<2)for(let k=1;k<6;k++)f.box(w/2,y+k*1.08,w,.07,.03,.06,shade)
  f.box(w/2,o-.35,w+.2,.35,.32,.4,trim)
  // Main order: paired columns at each joint, arched windows between.
  f.panel(w/2,o,w,H.cornice-H.order,0,pink,f.batches.stucco,2.4)
  for(const x of [.45,w-.45])for(const s of [-.32,.32])
    f.box(x+s,o+.25,.46,H.cornice-H.order-1.25,.42,.42,trim,true)
  const span=front?2.7:Math.min(2.1,w-2.6)
  arched(f,w/2,o+.95,span,6.2-span/2+.9,lod)
  if(lod===0)for(const s of [-1,1])f.box(w/2+s*span/6,o+.95,.09,6.2,.08,.08,door)
  if(lod===0)for(const h of [2.2,4.4])f.box(w/2,o+.95+h,span,.09,.08,.08,door)
  f.box(w/2,y+H.cornice-1,w+.4,.55,.5,.6,trim)
  f.box(w/2,y+H.cornice-.45,w+.7,.45,.75,.85,trim)
  // Attic with window triplets; the front carries the lunette gable.
  f.panel(w/2,y+H.cornice,w,H.attic-H.cornice,0,stucco,f.batches.stucco,2.4)
  f.box(w/2,y+H.attic-.35,w+.3,.35,.35,.45,trim)
  if(!front){
    if(lod<2)for(const s of [-1,0,1])f.pane(w/2+s*.95,y+H.cornice+1.6,.62,1.5,.02,1,0xcfd6da)
    if(lod===0)f.box(w/2,y+H.cornice+3.2,2.7,.18,.15,.2,trim)
  }else{
    for(const s of [-1,0,1])f.pane(w/2+s*.95,y+H.cornice+1.6,.7,1.6,.02,1,0xcfd6da)
    // Round-topped attic gable with its lunette window.
    const g=w-.6,steps=lod===2?5:lod?10:20
    for(let i=0;i<steps;i++){
      const t=(i+.5)/steps
      f.panel(w/2,y+H.attic+i*g/2/steps,g*Math.sqrt(1-t*t),g/2/steps,0,stucco,f.batches.stucco,2.4)
      f.panel(w/2,y+H.attic+i*g/2/steps,g*Math.sqrt(1-t*t),g/2/steps,-.6,stucco,f.batches.stucco,2.4)
    }
    for(let i=0;i<4;i++){
      const t=(i+.5)/4
      f.panel(w/2,y+H.attic+.9+i*.35,2.6*Math.sqrt(1-t*t),.35,.03,glassDark)
    }
    if(lod<2)f.box(w/2,y+H.attic+.6,3.2,.25,.2,.25,trim)
    // Entrance portico, entablature lettering and the balcony over it.
    f.box(w/2,y,2.1,3.2,.05,.2,door)
    for(const s of [-1,1])f.box(w/2+s*1.55,y,.55,4,1.6,.55,column,true)
    f.box(w/2,y+4,4.1,.9,1.85,1.85,trim,true)
    f.text('МУЗЕЙ',w/2,y+4.18,.5,1.87,0x3d2f27)
    f.box(w/2,y+4.9,4.5,.2,2.1,2.1,trim)
    if(lod<2){
      f.box(w/2,y+5.85,4.4,.12,2.05,.1,trim)
      for(let i=0;i<=10;i++)f.box(w/2-2.1+i*.42,y+5.1,.12,.75,2.0,.12,trim)
      for(const s of [-1,1])f.box(w/2+s*2.15,y+5.1,.14,.87,2.05,2.05,trim)
    }
    f.box(w/2,y-.55,4.6,.55,2.4,2.4,granite,true)
  }
}

function wingWall(f:Face,y:number,bottom:number,isStreet:boolean,lod:number){
  const w=f.length,b=f.batches
  f.panel(w/2,bottom,w,y+H.plinth-bottom,0,granite,b.basement,1.6)
  f.panel(w/2,y+H.plinth,w,H.wing-H.plinth,0,stucco,b.stucco,2.4)
  f.box(w/2,y+H.plinth-.2,w,.2,.12,.15,trim)
  f.box(w/2,y+H.wing-.9,w+.3,.45,.35,.4,trim)
  f.box(w/2,y+H.wing-.45,w+.6,.45,.6,.7,trim)
  const n=Math.max(1,Math.floor(w/3.8))
  for(let i=0;i<n;i++){
    const x=w*(i+.5)/n
    for(const [floor,h] of [[2.1,2.6],[6.5,3],[11,2.4]] as const){
      f.pane(x,y+floor,1.45,h,.02,(i+floor|0)%6,0xdfe3e2)
      if(lod===2||!isStreet)continue
      f.box(x,y+floor-.22,1.85,.22,.18,.25,trim)
      if(floor===6.5){
        f.box(x,y+floor+h+.1,2,.22,.25,.3,trim)
        if(lod===0){
          f.poly([x-1.05,y+floor+h+.32,.25],[x+1.05,y+floor+h+.32,.25],[x,y+floor+h+.85,.25],[x,y+floor+h+.85,.25],trim)
          for(const s of [-1,1])f.box(x+s*.85,y+floor,.2,h,.12,.14,trim)
        }
      }else f.box(x,y+floor+h+.05,1.75,.2,.15,.2,trim)
    }
  }
  if(!isStreet)return
  // Balustraded parapet over the street wings.
  f.box(w/2,y+H.wing+.75,w,.16,.3,.4,trim)
  if(lod===2)f.box(w/2,y+H.wing,w,.75,.2,.3,trim)
  else for(let x=.25;x<w;x+=.42)f.box(x,y+H.wing,.15,.75,.25,.15,trim)
}

function domeCap(b:Batches,y:number,lod:number){
  const seg=lod===2?16:36,rings=lod===2?3:6
  const base=y+H.attic,rad=radius-.7,h=H.rise
  const sphere=(rad*rad+h*h)/(2*h),phi0=Math.asin(rad/sphere)
  const buf=b.plain,start=buf.positions.length/3
  // Base drum wall behind the arc rises above the wing roofs.
  for(let i=0;i<=seg;i++){
    const a=i/seg*Math.PI*2,c=Math.cos(a),s=Math.sin(a)
    for(const [r,v] of [[rad+.25,y+H.wing-.2],[rad+.25,base]] as const)
      buf.vertex(centre[0]+c*r,v,centre[1]+s*r,stucco,0,0)
  }
  for(let i=0;i<seg;i++){
    const a=start+i*2,c=a+2
    buf.indices.push(a,a+1,c,c,a+1,c+1)
  }
  const top=buf.positions.length/3
  for(let k=0;k<=rings;k++){
    const phi=phi0*(1-k/rings),r=sphere*Math.sin(phi),v=base+sphere*Math.cos(phi)-(sphere-h)
    for(let i=0;i<=seg;i++){
      const a=i/seg*Math.PI*2
      buf.vertex(centre[0]+Math.cos(a)*r,v,centre[1]+Math.sin(a)*r,k%2&&lod<2?0x87939a:dome,0,0)
    }
  }
  for(let k=0;k<rings;k++)for(let i=0;i<seg;i++){
    const a=top+k*(seg+1)+i,c=a+seg+1
    buf.indices.push(a,c,a+1,a+1,c,c+1)
  }
}

function flag(b:Batches,y:number,lod:number){
  const f=new Face([centre[0]-.1,centre[1]],[centre[0]+.1,centre[1]],b)
  const t=y+H.attic+H.rise
  f.box(.1,t-.2,.12,5,.06,.12,0x3c3f42,true)
  flyFlag(f,.1,t+4.75,0,2.2,1.4,[0x2f5fa8,0xf2c230],lod)
}

export const place:Place={name:'trinity-museum',buildings:[[id,{shell:({b,ring,y,bottom,lod,cap})=>{
  for(let i=0;i<ring.length;i++){
    const a=ring[i],c=ring[(i+1)%ring.length],f=new Face(a,c,b)
    if(arc.has(key(a))&&arc.has(key(c))){
      const mid:Point=[(a[0]+c[0])/2,(a[1]+c[1])/2]
      const facing=Math.abs(-f.v*(mid[0]-centre[0])+f.u*(mid[1]-centre[1]))/Math.hypot(mid[0]-centre[0],mid[1]-centre[1])
      drumBay(f,y,bottom,f.length>10&&facing>.98,lod)
    }else wingWall(f,y,bottom,street.has(key(a))||street.has(key(c)),lod)
  }
  cap(b,ring,y+H.wing,0x7f7d78)
  domeCap(b,y,lod)
  if(lod<2)flag(b,y,lod)
  return true
}}]]}
