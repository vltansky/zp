import {Face} from '../masonry.ts'
import {condenser} from '../fittings.ts'
import type {Place} from './place.ts'

const stone=0xe6deca,iron=0x403f3b
type Lod=0|1|2

function balcony(f:Face,x:number,y:number,w:number,lod:Lod){
  f.box(x,y-.19,w+.18,.19,1.12,1.16,stone,true)
  f.box(x,y+.86,w,.075,1.08,.09,iron,true)
  for(const sign of [-1,1]){
    const edge=x+sign*(w/2-.04)
    f.box(edge,y,.08,.86,1.08,.09,iron)
    f.box(edge,y+.86,.08,.075,1.08,1.08,iron,true)
    if(lod<2){
      f.box(x+sign*w*.32,y-.47,.18,.28,.72,.74,0xbeb49d)
      for(let j=1;j<=5;j++)f.box(edge,y,.038,.86,j*.18,.04,iron)
    }
  }
  const bars=Math.ceil(w/(lod===2?.32:.13))
  for(let j=1;j<bars;j++)f.box(x+w*(j/bars-.5),y,.036,.86,1.06,.043,iron)
  if(!lod)f.box(x,y+.61,w,.044,1.07,.049,iron)
}

// The high wing has two stacked loggias on Sobornyi and a single
// cantilevered balcony on the narrow Metalurhiv end (Denis mamontov, 2014).
function upperWall(f:Face,top:number,lod:Lod,end:boolean){
  const m=f.length/2
  f.panel(m,top-14.48,2*m,13.85,.028,0xfff5d7,f.batches.paint,6.7,.98)
  if(!lod)f.patina(m,top-1.52,2*m,.88,.054,0)
  for(let j=0;j<4;j++){
    const floor=top-14.28+j*3.5
    const window=(x:number,w:number,door=false)=>{
      const y=floor+(door?.1:.74),h=door?2.48:1.84
      f.roomWindow(x,y,w,h,.081,(j*3+Math.round(x))%12)
      if(lod===2)return
      for(const side of [-1,1])f.box(x+side*w/2,y,.07,h,.135,.11,stone)
      f.box(x,y-.08,w+.19,.08,.23,.22,stone,true)
      if(!lod)f.patina(x,y-.69,w+.28,.6,.045,2)
    }
    if(end){
      if(!j){
        window(m,1.5)
        f.box(m,floor+2.6,3.45,.27,.37,.38,stone,true)
      }else{
        for(const sign of [-1,1])window(m+sign*1.21,1.4,j===2&&sign===-1)
        if(j===2)balcony(f,m,floor,3.82,lod)
      }
      continue
    }
    const gallery=j>=2
    if(gallery){
      f.panel(m,floor,4.82,3.46,.059,0x655e54)
      balcony(f,m,floor,4.76,lod)
      for(const k of [-1,0,1]){
        f.box(m+k*2.33,floor,.29,3.5,1.16,.38,stone,true)
        f.box(m+k*2.33,floor+3.18,.43,.18,1.22,.51,stone,true)
      }
      f.box(m,floor+3.25,5.1,.23,1.23,1.27,stone,true)
    }
    for(const sign of [-1,1]){
      window(m+sign*1.13,1.61,gallery)
      const x=m+sign*5.61
      for(const side of [-1,0,1])window(x+side*1.32,1.03,j===2&&!side)
      if(j===2)balcony(f,x,floor,3.83,lod)
    }
  }
  if(end){
    for(const dx of [-1.09,0,1.09])f.panel(m+dx,top-1.23,.23,.44,.064,0x504e46)
    if(!lod)condenser(f,m,top-3.5,true)
  }else{
    f.box(m,top-11.12,5.12,.21,.41,.43,stone,true)
    f.box(m,top-7.53,5.22,.26,1.2,1.23,stone,true)
  }
}

// Wladoff, 28 August 2016. The open frame stands over the narrow end
// of the high wing facing Metalurhiv, not the continuous shop frontage.
export const place:Place={
  name:'sobornyi179',
  buildings:[[430220907,{
    // Keep the street-level shops and courtyard windows with their existing owners.
    upperBay:edge=>edge===1||edge===2,
    facade:({building,b,top,lod})=>{
      const f=new Face(building.p[3],building.p[2],b)
      const x=f.length/2,iron=0x55595b,blue=0x1c3554
      const main=new Face(building.p[2],building.p[1],b)
      upperWall(main,top,lod,false)
      upperWall(f,top,lod,true)
      for(const wall of [main,f]){
        const m=wall.length/2
        wall.box(m,top-.64,2*m+.48,.26,.24,.29,0xe2d8c3,true)
        wall.box(m,top-.38,2*m+.78,.36,.39,.46,0xf0e4cd,true)
        if(!lod)for(let u=.35;u<2*m;u+=.58)wall.box(u,top-.79,.19,.16,.19,.23,0xded3bd)
      }
      for(const offset of [-2.85,0,2.85]){
        f.box(x+offset,top-.04,.085,1.29,-.34,.085,iron,true)
        if(lod<2)f.box(x+offset,top,.15,.12,-.28,1.45,iron,true)
      }
      for(const y of [.77,1.21])f.box(x,top+y,6.78,.055,-.27,.079,iron,true)
      f.text('ТР',x-2.23,top+.75,1.69,-.2,blue)
      f.text('1558',x+1,top+1.22,1.69,-.2,blue)
      if(lod<2){
        f.text('РАДІО-ТАКСІ',x+1,top+.67,.65,-.19,0xa33829)
        for(const offset of [-.45,.51,1.48,2.45])
          f.box(x+offset,top+1.25,.044,1.12,-.35,.05,iron,true)
      }
      return false
    },
  }]]
}
