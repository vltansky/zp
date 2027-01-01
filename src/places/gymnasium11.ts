import {Face} from '../masonry.ts'
import {steps} from '../facades.ts'
import {gymnasium11,gymnasium11Stair} from '../edu/oldTown.ts'
import type {Place} from './place.ts'

const ivory=0xead9b6,salmon=0xd4a28c,ochre=0xbf9373,base=0x966d63
// Five bays across the bevel, with a balcony between the two middle floors.
function portico(f:Face,y:number,h:number,lod:number){
  const m=f.length/2,w=f.length,step=w/6,cornice=h-4.18,balcony=y+4.45
  steps(f,gymnasium11,y-gymnasium11Stair.rise,0x976656)
  f.box(m,y,2.76,3.1,.18,.2,ivory)
  f.panel(m,y,2.24,2.89,.19,0x51372d)
  if(!lod){
    f.panel(m,y,.052,2.89,.2,0x996a44)
    f.panel(m,y+2.53,2.17,.31,.21,0x40392d)
  }
  for(const i of [-2,-1,0,1,2]){
    const x=m+i*step
    if(i)f.pane(x,y+.6,2.3,2.55,.06,2,0xb8b9ac)
    for(const sill of [balcony+.34,cornice-3.28,cornice+.94])
      f.pane(x,sill,2.22,2.36,.06,2,0xbbc2bc)
    if(lod<2){
      f.panel(x,balcony+3.14,1.57,1.18,.05,ochre)
      f.panel(x,balcony+3.26,1.34,.94,.07,salmon)
    }
  }
  f.box(m,balcony-.46,w+.2,.47,.35,.38,ivory)
  f.box(m,balcony-.28,step*3.56,.36,1.27,1.29,ochre)
  f.box(m,balcony+.08,step*3.56,.24,1.27,.22,ivory)
  f.box(m,balcony+.72,step*3.56,.17,1.29,.24,ivory)
  for(let j=-10;j<=10;j++)f.panel(m+j*step/6,balcony+.3,.15,.44,1.23,ivory)
  for(const i of [-1.5,-.5,.5,1.5]){
    const x=m+i*step
    f.box(x,balcony,.62,cornice-balcony,.87,.68,0xe0bd95,true)
    if(lod<2){
      f.box(x,cornice-.71,.86,.3,1,.98,ivory)
      f.box(x,cornice-.41,1.18,.27,1.08,1.1,ivory)
    }
  }
  f.box(m,cornice-.19,w+.28,.33,1.24,1.27,ochre)
  f.box(m,cornice+.14,w+.17,.38,.96,.98,ivory)
  if(!lod)for(let j=-13;j<=13;j++)f.box(m+j*w/28,h-.63,.27,.36,.46,.5,ivory)
}

export const place:Place={name:'gymnasium11',buildings:[[gymnasium11,{
  facade:({ring,b,bottom,y,top,lod,building})=>{
    const floor=y+gymnasium11Stair.rise,storey=(top-floor)/4
    for(const [i,a] of ring.entries()){
      const next=ring[(i+1)%ring.length],f=new Face(a,next,b),w=f.length
      const front=next===building.p[gymnasium11Stair.edge]
      const wall=front?ivory:0x756457
      f.panel(w/2,bottom,w,floor-bottom,0,base,b.brick)
      f.panel(w/2,floor,w,top-floor,0,wall,b.paint)
      f.box(w/2,top-.27,w+.38,.28,.48,.5,ochre)
      if(front){
        f.panel(w/2,floor,w,4.1,.01,salmon)
        if(lod<2)for(const side of [-1,1]){
          const edge=w/2+side*(w/2-.83)
          f.panel(edge,floor,1.66,4.08,.025,ivory)
          for(let k=1;k<4;k++)f.panel(edge,floor+k,1.66,.067,.035,ochre)
          f.panel(edge,floor+4.4,1.42,top-floor-8.66,.03,0xe3bd99)
        }
        portico(f,floor,top,lod)
        continue
      }
      if(w<2)continue
      for(let j=0;j<4;j++){
        const n=Math.max(1,Math.floor(w/3.1)),bay=w/n
        const level=floor+j*storey
        f.panel(w/2,level+storey-.63,w,.49,.03,0xd5be9d)
        if(lod===0&&w>40)for(let k=1;k<8;k++)f.panel(w/2,level+k*.46,w,.056,.016,0x483b32)
        for(let k=0;k<n;k++)f.pane((k+.5)*bay,level+.79,Math.min(1.92,bay*.64),2.39,.05,(k+j)%4,0xb5afa1)
      }
    }
    return true
  }
}]]}
