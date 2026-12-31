import {hipRoof} from '../hipRoof.ts'
import type {Place} from './place.ts'

// The L-shaped forestry office needs a return at the east end of the ridge.
export const place:Place={name:'chumachenka',buildings:[[195056758,{
  facade({building,b,ring,top,lod}){
    if(building.roof==='hipped')hipRoof(b,ring,top,building.id,0x994836,lod,false)
    return false
  }
}]]}
