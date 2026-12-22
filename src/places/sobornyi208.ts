import {Face} from '../masonry.ts'
import type {Place} from './place.ts'

// Fotobus 1500089. The narrow MIG print occupies the strip of plaster
// between the last two windows, above the green fascia at Zelinskoho.
export const place:Place={name:'sobornyi-208',buildings:[[49046997,{
  facade:({building,b,elevation,lod,top})=>{
    const f=new Face(building.p[0],building.p[7],b)
    const x=f.length-f.length/Math.round(f.length/3.741)
    const y=Math.max(elevation(...building.p[7]),top-14.391-3.536)
    const cream=0xfff6df,orange=0xdc712b
    f.box(f.length-3.06,y+3.58,6.12,.35,.42,.38,0x158236)
    f.box(x,y+3.99,2.12,5.35,.31,.22,0x676866)
    f.panel(x,y+4.04,2.03,5.24,.33,0x85c8ec)
    f.panel(x,y+4.08,2.03,1.95,.341,0xd4e1da)
    f.panel(x-.42,y+8.46,1.01,.54,.35,orange)
    f.text('МИГ',x-.42,y+8.49,.46,.36,cream,true)
    f.text('Начни день',x,y+7.17,.325,.36,orange)
    f.text('с МИГом!',x,y+6.76,.35,.36,orange)
    f.panel(x+.14,y+4.1,1.62,.8,.35,0xb66121)
    if(!lod){
      f.panel(x+.14,y+4.8,1.62,.12,.36,orange)
      for(const side of [-1,1])f.box(x+side*.77,y+4.18,.18,1.06,.37,.052,0xbf5d26)
      for(let i=0;i<5;i++)f.panel(x-.18,y+5.45+i*.069,.83,.024,.36,0xa6a7a0)
    }
    return false
  }
}]]}
