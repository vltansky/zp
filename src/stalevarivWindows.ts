import type {Face} from './masonry.ts'
import {condenser} from './fittings.ts'
import {displayGlass} from './shopGlass.ts'
import type {Frontage} from './storefronts.ts'

const porcelain=0xf5f0df,rose=0xe39891,iron=0x343132

// A narrow frame in front of one continuous room avoids a separate
// interior and reflection probe per sash.
function opening(f:Face,x:number,y:number,w:number,h:number,frame:number,door=false){
  for(const s of [-1,1]){
    f.box(x+s*(w/2+.04),y,.08,h,.39,.15,frame)
    f.box(x,y+(s===1?h:0),w+.16,.08,.39,.15,frame)
  }
  f.box(x,y+h,w+.3,.055,.47,.21,iron)
  if(!door)return
  f.box(x,y+h-.34,w,.086,.39,.15,frame)
  f.box(x,y,w,.21,.39,.15,frame)
  f.box(x+w*.34,y+.78,.038,.37,.44,.07,0xc4c3b6)
}

// Domik archive, 29 March 2016. Read the two doors left to right,
// aligning the tile courses, base and jambs across the shop boundary.
export function twelve(f:Face,front:Frontage,y:number,near:boolean){
  const {center:x,width:w,name}=front,books=name==='Одиссей'
  const left=x-w/2,right=x+w/2,white=0xe1ddd2
  f.box(x,y-.64,w+.22,3.48,.23,.255,white)
  f.box(x,y-.64,w+.22,.99,.34,.24,rose)
  displayGlass(f,x,y+.34,w,2.01,books?4:3)
  for(const [a,b] of [[left,x-2.16],[x-1.16,x-.55],[x+.55,right]] as const)
    f.panel((a+b)/2,y+.34,b-a,2.1,.29,white)
  f.panel(x-1.66,y+.34,1,.19,.31,rose)
  f.panel(x-1.66,y+2.13,1,.26,.31,white)
  opening(f,x-1.66,y+.53,1,1.6,iron)
  opening(f,x,y+.34,1.09,1.98,porcelain,true)
  for(let i=0;i<3;i++)f.box(x,y-.34,2.47-i*.32,.44+i*.12,1.26-i*.3,.38,0x95857d)
  for(const s of [-1,1])f.box(x+s*.71,y+.34,.18,2.22,.41,.18,rose)
  if(books){
    f.box(x,y+2.52,1.84,.28,.53,.4,porcelain)
    f.text('КНИГИ',x,y+2.016,.24,.4,0x147795,true)
    f.panel(x+1.63,y+.36,1.57,2.14,.33,0xf0e7d2)
    f.text('ОДИССЕЙ',x+1.63,y+2.06,.28,.35,0xcc3c58,true)
    f.text('КНИЖНЫЙ САЛОН',x+1.63,y+1.88,.145,.35,0x9b395a)
    if(!near)return
    for(const [i,c] of [0x94a74b,0xc46e42,0x6e482e,0x978449].entries()){
      const a=x+1.62+(i%2?.08:-.08),h=y+.51+i*.203
      f.panel(a,h,1.08,.195,.36,c)
      f.panel(a+(i%2?.06:-.06),h+.033,.94,.129,.377,porcelain)
    }
    f.text('ОДИССЕЙ',x,y+2.55,.19,.55,0x9b395a)
  }else{
    f.box(x,y+2.24,2.27,.58,.71,.53,iron)
    for(const h of [2.26,2.75])f.panel(x,y+h,2.28,.035,.73,porcelain)
    f.text('ГРАЦИЯ',x,y+2.33,.36,.74,porcelain,true)
    f.panel(x,y+2,1.53,.26,.5,porcelain)
    f.text('САЛОН',x,y+2.04,.168,.52,iron)
  }
  if(near&&!books){
    f.panel(x+1.86,y+.35,1.47,1.8,.34,0x886f65)
    f.panel(x+1.86,y+.42,1.31,1.65,.35,0xdcb9a0)
    f.panel(x+1.86,y+1.23,.98,.053,.37,0xaf776a)
    f.text('ГРАЦИЯ',x+1.86,y+1.41,.24,.38,0x723740)
  }
  if(near)for(let i=0;i<11;i++)for(const s of [-1,1])
    f.panel(x+s*2.63,y+.42+i*.18,.66,.012,.305,0xc1b7ad)
}

// Fan-shaped treads of Уик-энд. Each tread owns its outer riser
// and the flat top behind it, including the short straight landing.
function roundedSteps(f:Face,x:number,y:number){
  for(let j=0;j<3;j++){
    const r=1.58-.18*j,h=y+.115*(j+1),d=1.41-.26*j
    for(let i=0;i<12;i++){
      const a=i*Math.PI/12,b=(i+1)*Math.PI/12
      const l=x-r*Math.cos(a),m=x-r*Math.cos(b),p=.31+d*Math.sin(a),q=.31+d*Math.sin(b)
      f.poly([l,h-.13,p],[m,h-.13,q],[m,h,q],[l,h,p],0x91877c)
      f.poly([l,h,p],[m,h,q],[m,h,.28],[l,h,.28],0xc1b8a9)
    }
  }
}

export function weekend(f:Face,front:Frontage,y:number,near:boolean){
  const {center:x,width:w}=front,oak=0x845122
  f.box(x,y-.48,w,3.4,.23,.27,0xf1e5be)
  f.box(x,y-.53,w,.93,.31,.22,0x766055)
  displayGlass(f,x,y+.34,w,2.01,6)
  for(const s of [-1,1]){
    f.panel(x+s*1.26,y+.34,1.22,2.12,.29,0xf1e5be)
    f.panel(x+s*3.26,y+.34,1.1,2.12,.29,0xf1e5be)
    f.panel(x+s*2.29,y+.34,.89,.54,.31,0xefe2bb)
    f.panel(x+s*2.29,y+2.19,.89,.2,.31,0xefe2bb)
    opening(f,x+s*2.29,y+.88,.79,1.31,oak)
  }
  opening(f,x,y+.34,1.19,2.02,oak,true)
  roundedSteps(f,x,y)
  f.box(x,y+2.39,3.38,.47,.96,.99,0xe29415)
  for(const s of [-1,1]){
    f.panel(x+1.377*s,y+2.39,.627,.47,.97,0xbe2618)
    f.text('КАФЕ',x+1.377*s,y+2.54,.177,.99,0xffe486)
  }
  f.text('УИК-ЭНД',x,y+2.422,.436,1,porcelain,true)
  if(!near)return
  condenser(f,x+1.42,y+1.75,true)
  f.panel(x+2.29,y+.99,.77,1.12,.35,0x41251c)
  f.text('БИЗНЕС-ЛАНЧ',x+2.29,y+1.74,.109,.39,0xffd89b)
  f.text('20 грн',x+2.29,y+1.26,.141,.39,0xffd89b)
  for(let i=0;i<14;i++)f.panel(x+(i%2?1:-1)*(1+i*.19),y+.1,.23,.14,.34,i%3?0x867463:0x93795c)
}

// The programme and reviews establish the addresses, while the widths,
// timber screens and shade structures are interpretations of the period.
export function dining(f:Face,front:Frontage,y:number,near:boolean,asia:boolean){
  const {center:x,width:w}=front,left=x-w/2,right=x+w/2,door=left+.816
  const wood=asia?0x722526:0x392922,light=asia?0xffce6a:0xe2c498
  f.box(x,y-.61,w,3.3,.235,.26,wood)
  displayGlass(f,x,y+.23,w-.24,2,6)
  opening(f,door,y+.23,1.18,2,wood,true)
  const n=asia?4:3,span=(w-1.68)/n
  for(let i=0;i<n;i++){
    const a=left+1.57+(i+.5)*span
    opening(f,a,y+.43,span-.15,1.79,wood)
    f.panel(a,y+.22,span,.25,.34,wood)
    if(!near)continue
    if(asia){
      for(const s of [-1,1])f.panel(a+s*span*.3,y+.48,.03,1.71,.36,wood)
      for(const h of [.77,1.83,2.02])f.panel(a,y+h,span,.034,.37,wood)
    }else{
      for(let j=0;j<7;j++)f.panel(a,y+1.55+j*.09,span-.1,.052,.34,0x876449)
      f.lightStrip(a,y+1.38,span*.66,.021,.35,0xffb967)
    }
  }
  for(let i=0;i<2;i++)f.box(door,y-.31,1.8+i*.2,.54-i*.115,1.19+i*.31,.98,0x736254)
  f.box(x,y+2.25,w,.61,.67,.71,wood)
  f.text(front.name,x,y+2.31,.48,.7,light,true)
  if(asia){
    f.text('4 СТИХИИ',x+1.65,y+2.43,.22,.7,light)
    f.poly([left,y+2.85,1.02],[right,y+2.85,1.02],[right,y+3,.14],[left,y+3,.14],0x433533)
    f.box(x,y+2.78,w,.08,1.03,.11,0x9f2b24)
    for(const s of [-1,1]){
      const a=x+s*(w/2-.32)
      f.box(a,y+1.7,.38,.5,.92,.36,0xc2351d)
      for(const h of [1.64,2.18])f.box(a,y+h,.28,.063,.88,.26,0x462f25)
      if(near)f.box(a,y+2.24,.023,.58,.77,.023,iron)
    }
  }else{
    for(const h of [2.26,2.81])f.panel(x,y+h,w,.03,.695,light)
    if(near)for(const s of [-1,1])for(let i=0;i<8;i++)f.box(x+s*(1.6+i*.28),y-.32,.25,.74,.4,.26,i%2?0x774f32:0x916745)
  }
}
