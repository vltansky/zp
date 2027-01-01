import {Face} from '../masonry.ts'
import type {Place} from './place.ts'

// Only the street side is documented. Keep the ground floor and yard in
// the regular door and window pass, including the existing roof collision.
export const place:Place={name:'pavlokichkaskaTower',buildings:[[82509789,{
  upperBay:edge=>edge===1,
  facade({b,building:{p},y,top,lod}){
    const f=new Face(p[2],p[1],b),w=f.length,rise=(top-y-.66)/14
    const base=y+rise,brick=0xc5b59d,trim=0xebe6d9
    for(const x of [w*.25,w*.75]){
      f.box(x,base,5.8,top-base,.73,.75,brick)
      f.panel(x,base,5.8,top-base,.76,brick,b.brick)
      for(let j=1;j<14;j++){
        const h=y+rise*j+.77
        for(const dx of [-.93,.93]){
          f.pane(x+dx,h,1.26,1.55,.79,6,0x999997)
          if(!lod)f.panel(x+dx,h,.062,1.55,.81,trim)
        }
      }
    }
    for(const [x,width,n] of [[w/8-1.45,w/4-2.9,3],[w/2,w/2-5.8,6],[w*7/8+1.45,w/4-2.9,3]]){
      f.box(x,base,width,top-base,.42,.44,trim)
      const step=width/n
      for(let j=1;j<14;j++){
        const h=y+rise*j
        f.panel(x,h+.09,width-.12,.87,.44,j%3===1?0xc8c2b8:0xd8d5ca)
        for(let i=0;i<n;i++){
          const a=x-width/2+(i+.5)*step
          f.pane(a,h+1,step-.11,rise-1.17,.46,(i+j)%7,0x949ea2)
          if(!lod)f.panel(a,h+1,.057,rise-1.17,.48,trim)
        }
      }
    }
    return false
  }
}]]}
