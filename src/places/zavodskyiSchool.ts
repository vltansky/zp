import {Face} from '../masonry.ts'
import {schoolDoor} from '../schoolPorch.ts'
import type {Place} from './place.ts'
import {forecourt,school46} from './scenery/pavlokichkaskaPlan.ts'

const white=0xe9e8e1
// Three rows behind white piers in the December 2015 view. Infer the
// courtyard spacing from the street wing. The report places the portal.
export const place:Place={name:'zavodskyi-school',buildings:[[school46,{facade({building,b,bottom,y,top,elevation,lod}){
  const p=building.p
  if(p.length!==22)return false
  const rise=(top-y-.28)/3
  for(const [k,a] of p.entries()){
    const f=new Face(p[(k+1)%p.length],a,b),w=f.length
    f.panel(w/2,bottom,w,y+.86-bottom,0,0x767572,b.basement)
    f.panel(w/2,y+.86,w,top-y-.86,0,0xc3c4c7,b.brick)
    f.box(w/2,top-.22,w+.12,.22,.17,.21,white)
    const n=k===13?12:k===11?7:w<7?0:Math.floor(w/3.3)
    for(let j=0;j<n;j++){
      const x=(j+.5)*w/n
      if(j&&j%4===0&&n>=8)f.box(j*w/n,y+.86,.58,top-y-1.08,.19,.21,white)
      if(k===11&&j===3){
        const h=elevation(...forecourt(0,0))
        // Street photograph in #652: canopy about 3.2 door widths.
        schoolDoor(f,x,h,1.8,0x714837,2)
        f.box(x,h+3.05,5.76,.16,1.1,1.12,white)
        if(lod<2){
          f.box(x,h+2.51,2.7,.5,.14,.12,0x244838)
          f.text('ШКОЛА №46',x,h+2.62,.27,.18)
        }
      }
      for(let row=0;row<3;row++){
        if(k===11&&j===3&&!row)continue
        const sill=y+1.1+rise*row
        f.roomWindow(x,sill,2.42,1.99,.041,(j+row*3)%12,white)
        if(lod===0){
          for(const side of [-1,1])f.panel(x+side*.4,sill,.057,1.99,.055,white)
          f.box(x,sill-.08,2.53,.08,.14,.15,white)
        }
      }
    }
  }
  return true
}}]]}
