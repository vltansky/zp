import {displayGlass} from '../shopGlass.ts'
import {Face} from '../masonry.ts'
import type {BuildingHooks,Place} from './place.ts'
import {row} from './scenery/fortechnaKiosks.ts'

// Approximate bay boundaries from the winter view. No tenant names or ads.
const cream=0xeee4cd,blue=0x4f76aa,red=0xad4945
const colours=[0xceac55,blue,blue,blue,blue,blue,cream,cream,red,cream,red]
const kiosks:BuildingHooks={facade({b,ring,bottom,top,elevation,lod}){
  for(const [i,a] of ring.entries()){
    const f=new Face(a,ring[(i+1)%ring.length],b),w=f.length
    f.panel(w/2,bottom,w,top-bottom,0,cream)
    f.box(w/2,top-.18,w+.1,.19,.12,.13,0x847e71,true)
    if(i!==0)continue
    const span=w/colours.length
    for(const [j,tint] of colours.entries()){
      const x=span*(j+.5),h=elevation(f.x+x*f.u,f.z+x*f.v)
      f.panel(x,bottom,span-.08,top-.44-bottom,.025,tint)
      f.box(x,top-.86,span-.06,.43,.26,.28,j>0&&j<6?red:cream,true)
      const closed=j===0||j===3
      f.panel(x,h+.84,span-.49,1.31,.05,cream)
      if(closed)f.panel(x,h+.9,span-.6,1.19,.072,0xb9b6af)
      else{
        displayGlass(f,x,h+.9,span-.6,1.19,0,undefined,false,.072)
        f.panel(x,h+.9,.065,1.2,.09,cream)
        if(!lod)f.box(x,h+.8,span-.36,.1,.35,.38,cream,true)
      }
    }
  }
  return true
}}

export const place:Place={name:'fortechna-kiosks',buildings:[[row.id,kiosks]]}
