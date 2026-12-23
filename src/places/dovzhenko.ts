import {cinema} from '../culture.ts'
import {strip} from '../fittings.ts'
import type {Face} from '../masonry.ts'
import type {Place} from './place.ts'

const cream=0xe9cb87,white=0xfaf7ed,ink=0x212838

// The centre opening is 145 px across for a 355 px bay on the 2015 view.
// The granite returns project beyond the yellow surround on both sides.
function portal(f:Face,x:number,y:number,i:number,lod:number){
  const central=Math.abs(i)<=1,frame=central?0xe6e4db:0x554e43
  const edge=central?cream:0x6e797d
  f.box(x,y,3.24,4.28,.28,.26,edge)
  f.box(x,y,2.56,3.94,.29,.04,0x423c37)
  for(const s of [-1,1]){
    f.box(x+s*1.53,y,.18,4.27,.39,.13,edge)
    f.box(x+s*1.72,y,.2,4.37,.42,.4,0x656764)
    f.box(x+s*1.72,y,.22,2.29,.46,.44,0x555e61)
  }
  f.box(x,y+3.95,3.24,.33,.39,.13,edge)
  if(!central)f.pane(x,y+2.15,2.48,1.74,.3,i+3,0x898c87)
  for(let j=-1;j<=1;j++){
    const u=x+j*.84
    f.panel(u,y+.035,.81,2.05,.305,frame)
    f.pane(u,y+.71,.69,1.29,.315,i+j+4,0x909998)
    // White wings on the red inserts in the left door glazing.
    if(i===-1&&j!==0){
      f.panel(u,y+.73,.66,1.25,.323,0xb34850)
      for(const s of [-1,1]){
        strip(f,u,y+1.19,u+s*.24,y+1.55,.327,.14,white)
        if(lod===0)for(let k=0;k<4;k++)
          strip(f,u+s*.14,y+1.35+k*.055,u+s*.27,y+1.39+k*.085,.33,.036,white)
      }
      f.panel(u,y+.74,.66,.14,.33,0xe1d9c9)
    }
    if(lod<2){
      f.panel(u,y+.1,.69,.54,.316,central?0xcaccc8:0x484138)
      f.box(u+.31,y+.94,.038,.3,.408,.088,0xa4a29a)
      for(const h of [.94,1.21])f.box(u+.36,y+h,.1,.034,.409,.04,white)
    }
  }
  f.box(x,y+2.08,2.52,.085,.34,.06,frame)
  f.box(x,y+.008,2.54,.035,.54,.32,0x525251)
}

function pier(f:Face,x:number,y:number){
  f.box(x,y,2.56,2.29,.235,.24,0x626a6c)
  f.panel(x,y+.02,2.56,2.26,.24,0x747e80,f.batches.basement,2.6)
  f.box(x,y+2.27,2.56,.055,.28,.12,0x4d5456)
  for(const h of [.53,1.14,1.82])f.panel(x,y+h,2.56,.017,.25,0x515759)
  for(const s of [-1,1])f.box(x+s*1.25,y+2.32,.08,2.1,.23,.21,0x877866)
}

// September 2015, looking across Sobornyi. The two outside doors are
// cropped. Only the three central transoms have confirmed lettering.
function formats(f:Face,x:number,y:number,i:number){
  f.box(x,y+2.165,2.52,1.775,.32,.025,ink)
  for(const [j,color] of [0x995067,0x694765,0x484668,0x354869].entries())
    f.panel(x,y+2.165+j*.21,2.52,.21,.33,color)
  if(i===0){
    f.panel(x+.30,y+3.36,1.48,.49,.34,white)
    f.panel(x+.30,y+3.4,1.4,.41,.35,ink)
    f.text('DOLBY',x+.30,y+3.4,.42,.36,white)
    for(const s of [-1,1]){
      const u=x-.79+s*.165
      f.panel(u,y+3.36,.29,.49,.35,white)
      f.panel(u+s*.086,y+3.45,.2,.37,.36,ink)
    }
    f.text('D I G I T A L',x,y+2.96,.285,.36,white)
    f.text('SURROUND EX',x,y+2.62,.29,.36,white)
  }else{
    f.text(i<0?'2D':'3D',x,y+2.98,1.03,.36,white)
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
  for(const [u,h,color] of [[x-3.1,2.35,0xf2d440],[x+3.1,2.35,0x418fab],[x+3.1,.73,0x423942]]){
    f.box(u,y+h,1.98,1.39,.315,.07,0x58514a)
    f.panel(u,y+h+.05,1.88,1.29,.33,color)
  }
  f.text('11',x-2.4,y+3.35,.3,.36,ink)
  for(let i=0;i<3;i++)f.panel(x-3.4,y+3.57-i*.084,1.14-i*.09,.036,.35,0x736239)
  strip(f,x-3.78,y+3.05,x-2.52,y+2.78,.35,.24,0xb49e41)
  strip(f,x+2.31,y+2.68,x+3.82,y+3.42,.35,.52,0xbd3945)
  strip(f,x+2.39,y+2.04,x+3.81,y+.96,.35,.47,0x923338)
  if(lod<2){
    // Olive roundel and ribbon on the yellow sheet. Keep the other two
    // designs abstract where the title and subject cannot be identified.
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6,b=(i+1)*Math.PI/6
      strip(f,x-3.12+.39*Math.cos(a),y+3.11+.39*Math.sin(a),x-3.12+.39*Math.cos(b),y+3.11+.39*Math.sin(b),.36,.056,0x817745)
    }
    strip(f,x-3.78,y+3.05,x-2.52,y+2.78,.37,.13,0xe6d382)
    for(const [u,v] of [[3.05,3.42],[3.52,3.48]]){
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
  for(let i=-2;i<=2;i++){
    portal(f,mid+i*6.19,y,i,lod)
    if(i<2)pier(f,mid+(i+.5)*6.19,y)
  }
  for(let i=-1;i<=1;i++)formats(f,mid+i*6.19,y,i)
  posters(f,mid,y,lod)
  // Open steel supports and the small fitting above the middle entrance.
  f.box(mid,y+4.29,.44,.2,.53,.25,0xbdb3a4)
  f.panel(mid,y+4.33,.14,.12,.54,0x6d6453)
  if(lod<2){
    for(const d of [.42,.88])f.box(mid,y+4.41,37.3,.05,d,.05,0x443932)
    for(let j=-20;j<=20;j++)f.box(mid+j*.91,y+4.4,.045,.06,.95,.92,0x433930)
  }
  f.box(mid,y+4.51,37.3,1.04,.93,1.06,0x736748,true)
  f.box(mid,y+4.46,37.42,.07,.98,1.12,0x473c2c,true)
  f.text('ДОВЖЕНКО',mid,y+4.4,1.28,1.02,white)
  for(const [u,label] of [[-9.4,'ЗАЛ'],[9.4,'КІНО']] as const){
    f.text(label,mid+u,y+4.72,.61,.96,cream)
    f.text(label,mid+u,y+4.75,.55,.98,0x982535)
  }
  return true
}}]]}
