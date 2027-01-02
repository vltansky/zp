import {hipRoof} from '../hipRoof.ts'
import {Face} from '../masonry.ts'
import {block,centre,driveway,inset,post} from './entrances/chumachenka34.ts'
import type {Place} from './place.ts'

// The L-shaped forestry office needs a return at the east end of the ridge.
export const place:Place={name:'chumachenka',buildings:[[195056758,{
  facade({building,b,ring,top,lod}){
    if(building.roof==='hipped')hipRoof(b,ring,top,building.id,0x994836,lod,false)
    return false
  }
}],[block,{
  interiorPassage({building,b,elevation}){
    const drive=driveway(building)
    if(!drive)return
    const f=new Face(building.p[0],building.p[3],b)
    const base=elevation(...drive.front)-.25
    const roof=Math.max(elevation(...drive.front),elevation(...drive.back))+drive.clearance
    f.box(centre,base,post,roof-base,-inset,post,0xbcb6a8,true)
    return drive
  }
}]]}
