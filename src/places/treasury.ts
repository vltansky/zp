import {Face} from '../masonry.ts'
import type {Place} from './place.ts'

// The two runs meeting on the corner carry the 166 and 168 plaques.
// The cafe and its terrace below them retain their surveyed frontage.
const glass=0x57616a,stone=0xc4b69b,frame=0x393439
export const place:Place={name:'treasury',buildings:[[112577422,{
  upperBay:edge=>edge===10||edge===11,
  facade({b,building:{p},y,top,lod}){
    const rise=(top-y-.66)/7
    for(const edge of [10,11]){
      const f=new Face(p[edge+1],p[edge],b),w=f.length
      const count=Math.round(w/1.86),span=w/count
      f.panel(w/2,y+rise,w,top-y-rise,.16,stone)
      for(let j=1;j<7;j++){
        const sill=y+j*rise+.56
        f.panel(w/2,sill,w,1.89,.19,lod===2?glass:frame)
        if(lod===2)continue
        for(let i=0;i<count;i++)f.pane((i+.5)*span,sill+.07,span-.093,1.74,.205,4+(i+j)%4,0x8c99a3)
        f.panel(w/2,sill+.45,w,.052,.219,frame)
      }
      f.panel(w/2,top-.19,w,.19,.18,0x655f58)
      f.panel(w/2,y+rise-.19,w,.19,.18,0x643a33)
    }
    return false
  }
}]]}
