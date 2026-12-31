import {museumId,eaves,ridge} from './scenery/technologyMuseumPlan.ts'
import {rake} from '../classicalParts.ts'
import {Face} from '../masonry.ts'
import type {Place} from './place.ts'

// Two rows of nine bays, four square piers and blue recessed strips.
// The colonnade sits inside the museum footprint, facing the park.
const wall=0xe3dfd6,blue=0x3057a5,stone=0xa9a39c,roof=0x6582a7,white=0xf4eee3
export const place:Place={name:'technology-museum',buildings:[[museumId,{shell:({b,ring,y,bottom,lod,cap})=>{
  const i=ring.findIndex(([x,z])=>Math.hypot(x-6222.6,z-3550.92)<.3)
  if(i<0)return false
  const front=new Face(ring[i],ring[(i+1)%ring.length],b)
  if(Math.abs(front.length-30.66)>.3)return false
  const top=y+eaves,base=y+.48,c=front.length/2
  for(let j=0;j<ring.length;j++){
    const f=new Face(ring[j],ring[(j+1)%ring.length],b),w=f.length
    f.panel(w/2,bottom,w,base-bottom,0,stone,b.basement)
    f.box(w/2,top-.32,w+.24,.32,.23,.3,white)
    if(j===i)continue
    f.panel(w/2,base,w,top-base,0,wall,b.stucco)
    const n=Math.round(w/3.6)
    if(w>7)for(let k=0;k<n;k++)for(const sill of [1.1,5.75])f.pane((k+.5)*w/n,y+sill,1.55,2.65,.04,2,0x485264)
  }
  const f=front
  for(const side of [-1,1]){
    f.panel(c+side*(c+6)/2,base,c-6,top-base,0,wall,b.stucco)
    for(const r of [8.86,11.84])f.panel(c+side*r,base+.28,.73,7.68,.04,blue)
    for(let k=0;k<6;k++)f.panel(c+side*(c-.4),base+.6+k*1.36,.8,.72,.04,blue)
    // Returns from the entrance wall to the colonnade.
    f.box(c+side*6,base,.27,top-base,.1,2.16,wall)
  }
  f.panel(c,base,12,top-base,-2,wall,b.stucco)
  for(let k=-4;k<=4;k++){
    const recessed=Math.abs(k)<2,x=c+(recessed?k*3.24:Math.sign(k)*(1.38+Math.abs(k)*2.99)),d=recessed?-1.96:.08
    for(const upper of [false,true]){
      const door=recessed&&!upper,sill=y+(upper?5.64:door?.49:1)
      f.pane(x,sill,door?1.65:1.48,door?3.18:2.26,d,2,0x424c61)
      if(lod!==2)f.box(x,sill-.1,2.12,.1,d+.15,.21,white)
    }
    if(lod!==2){
      f.panel(x,y+4.22,.78,.75,d,blue)
      if(!recessed){
        f.panel(x,y+8.42,.78,.74,d,blue)
        f.panel(x,y+.53,.78,.39,d,blue)
      }
    }
  }
  for(const offset of [-4.86,-1.62,1.62,4.86]){
    const x=c+offset
    f.box(x,base,.77,7.72,-.04,.94,stone)
    for(const h of [base,y+7.9])f.box(x,h,1.07,.32,0,1.1,white)
  }
  f.box(c,y+8.2,12.5,1.55,.25,2.45,wall)
  f.text('МУЗЕЙ ТЕХНІКИ',c,y+8.54,.96,.29,0x223667)
  f.poly([c-6.25,top,.26],[c+6.25,top,.26],[c,top+2.38,.26],[c,top+2.38,.26],wall)
  for(const s of [-1,1]){
    const a=s<0?c-6.45:c,h=s<0?top:top+2.3
    rake(f,a,h,a+6.45,s<0?top+2.3:top,.24,.45,.64,white)
  }
  if(lod<2){
    for(const x of [c-6,c+6])f.box(x,y+8.2,.16,1.53,.34,.13,white)
    f.box(c,y+8.05,12.82,.21,.38,2.52,white)
  }
  for(let j=0;j<3;j++)f.box(c,bottom,12,base-bottom-.16*j,.04+j*.33,2.1+j*.33,stone)
  cap(b,ring,top,roof)
  // Hip roof over the rectangular hall. The curved return keeps the flat cap.
  const e=top+.02,r=y+ridge
  f.poly([0,e,0],[2*c,e,0],[c,r,-9],[c,r,-9],roof)
  f.poly([2*c,e,0],[2*c,e,-45],[c,r,-33],[c,r,-9],roof,.85)
  f.poly([2*c,e,-45],[0,e,-45],[c,r,-33],[c,r,-33],roof,.77)
  f.poly([0,e,-45],[0,e,0],[c,r,-9],[c,r,-33],roof,.93)
  return true
}}]]}
