import {cinema} from '../culture.ts'
import {strip} from '../fittings.ts'
import type {Face} from '../masonry.ts'
import type {Place} from './place.ts'

const cream=0xe9cb87,white=0xfaf7ed,ink=0x212838

// September 2015, looking across Sobornyi. The two outside doors are
// cropped. Only the three central transoms have confirmed lettering.
function formats(f:Face,x:number,y:number,i:number){
  f.box(x,y+2.19,3.35,1.94,.32,.11,ink)
  for(const [j,color] of [0x995067,0x694765,0x484668,0x354869].entries())
    f.panel(x,y+2.19+j*.24,3.35,.24,.33,color)
  if(i===0){
    f.panel(x+.36,y+3.36,1.69,.55,.34,white)
    f.panel(x+.36,y+3.4,1.61,.47,.35,ink)
    f.text('DOLBY',x+.36,y+3.4,.48,.36,white)
    for(const s of [-1,1]){
      const u=x-.94+s*.21
      f.panel(u,y+3.36,.37,.55,.35,white)
      f.panel(u+s*.086,y+3.45,.2,.37,.36,ink)
    }
    f.text('D I G I T A L',x,y+2.96,.33,.36,white)
    f.text('SURROUND EX',x,y+2.62,.32,.36,white)
  }else{
    f.text(i<0?'2D':'3D',x,y+3.03,1.16,.36,white)
    if(i<0){
      // Upper half of a disc cut off at the door head.
      for(let j=0;j<12;j++){
        const a=j*Math.PI/12,b=(j+1)*Math.PI/12
        f.poly([x+.15*Math.cos(a),y+2.2+.15*Math.sin(a),.35],[x+.86*Math.cos(a),y+2.2+.86*Math.sin(a),.35],
          [x+.86*Math.cos(b),y+2.2+.86*Math.sin(b),.35],[x+.15*Math.cos(b),y+2.2+.15*Math.sin(b),.35],
          [0x75a9cc,0xb4d6df,0x5389ac,0x91bbc9][Math.floor(j/3)])
      }
    }else{
      f.panel(x,y+2.63,2.06,.1,.35,ink)
      for(const s of [-1,1]){
        const u=x+s*.51
        f.poly([u-.34,y+2.34,.36],[u+.34,y+2.34,.36],[u+.46,y+2.69,.36],[u-.46,y+2.69,.36],0x202638)
        strip(f,u-.18,y+2.4,u+.21,y+2.62,.37,.06,0x5486b1)
      }
    }
  }
}

// Only large colour fields and a few marks survive at this resolution.
function posters(f:Face,x:number,y:number,lod:number){
  for(const [u,h,color] of [[x-3.1,2.46,0xf2d440],[x+3.1,2.46,0x418fab],[x+3.1,.73,0x423942]]){
    f.box(u,y+h,1.98,1.48,.315,.19,0x58514a)
    f.panel(u,y+h+.05,1.88,1.38,.33,color)
  }
  f.text('11',x-2.4,y+3.55,.3,.36,ink)
  for(let i=0;i<3;i++)f.panel(x-3.4,y+3.73-i*.084,1.14-i*.09,.036,.35,0x736239)
  strip(f,x-3.78,y+3.05,x-2.52,y+2.78,.35,.24,0xb49e41)
  strip(f,x+2.31,y+2.68,x+3.82,y+3.68,.35,.52,0xbd3945)
  strip(f,x+2.39,y+2.04,x+3.81,y+.96,.35,.47,0x923338)
  if(lod<2){
    // Olive roundel and ribbon on the yellow sheet. Keep the other two
    // designs abstract where the title and subject cannot be identified.
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6,b=(i+1)*Math.PI/6
      strip(f,x-3.12+.39*Math.cos(a),y+3.11+.39*Math.sin(a),x-3.12+.39*Math.cos(b),y+3.11+.39*Math.sin(b),.36,.056,0x817745)
    }
    strip(f,x-3.78,y+3.05,x-2.52,y+2.78,.37,.13,0xe6d382)
    for(const [u,v] of [[3.05,3.52],[3.52,3.61]]){
      f.panel(x+u,y+v,.17,.19,.36,0x362432)
      strip(f,x+u-.06,y+2.69,x+u,y+v,.36,.29,0x242235)
    }
    for(let i=0;i<6;i++){
      strip(f,x+2.42+i*.1,y+1.87,x+3.09,y+1.15,.36,.064,0xbda99e)
      strip(f,x+3.77-i*.1,y+1.87,x+3.09,y+1.15,.36,.064,0x917872)
    }
  }
  for(const h of [2.61,.88])f.panel(x+3.1,y+h,1.4,.075,.37,white)
}

export const place:Place={name:'dovzhenko',buildings:[[60908465,{replace:({b,building,elevation,lod,cap})=>{
  const {facade:f,mid,y}=cinema(b,building,elevation,lod,cap)
  for(let i=-1;i<=1;i++)formats(f,mid+i*6.19,y,i)
  posters(f,mid,y,lod)
  f.box(mid,y+4.51,37.3,1.04,.93,1.06,0x736748,true)
  f.box(mid,y+4.46,37.42,.07,.98,1.12,0x473c2c,true)
  f.text('ДОВЖЕНКО',mid,y+4.4,1.28,1.02,white)
  for(const [u,label] of [[-9.4,'ЗАЛ'],[9.4,'КІНО']] as const){
    f.text(label,mid+u,y+4.72,.61,.96,cream)
    f.text(label,mid+u,y+4.75,.55,.98,0x982535)
  }
  return true
}}]]}
