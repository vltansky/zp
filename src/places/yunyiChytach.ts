import {Face} from '../masonry.ts'
import type {Place} from './place.ts'

// Library node 1533128848 projects onto the middle of the south wall.
// The sign's size and colours are estimates. Keep the flats above it.
export const place:Place={name:'yunyiChytach',buildings:[[163552852,{facade({building,b,y,lod}){
  const p=building.p
  if(lod===2||p.length!==8)return false
  const f=new Face(p[7],p[6],b),x=f.length/2
  f.box(x,y+2.69,7.3,.69,.14,.14,0x224f67)
  f.text('БІБЛІОТЕКА ЮНИЙ ЧИТАЧ',x,y+2.79,.49,.16,0xfff2ce)
  return false
}}]]}
