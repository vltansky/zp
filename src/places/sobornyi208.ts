import {metalYardGround} from '../metalYards.ts'
import {Face} from '../masonry.ts'
import type {Place} from './place.ts'

// The 2015 awning sits above the existing stair terrace. Sample the same
// deck as the player so the cafe door meets the walkable upper landing.
function cafe(f:Face,grade:Parameters<typeof metalYardGround>[3],lod:number){
  const x=f.length-6.1,px=f.x+x*f.u-f.v,pz=f.z+x*f.v+f.u
  const floor=metalYardGround(px,pz,grade(px,pz),grade)
  const left=f.length-11.3,right=f.length-2.25,mid=(left+right)/2
  const wood=0x56362a,linen=0xf1d7a6,h=floor+2.53
  f.box(x,floor,1.94,2.44,.28,.24,wood)
  for(const side of [-1,1]){
    const u=x+side*.45
    f.pane(u,floor+.28,.77,1.98,.295,4)
    if(!lod)f.box(x+side*.093,floor+.94,.036,.39,.35,.055,0xc5ac71)
  }
  f.poly([left,h,2.58],[right,h,2.58],[right,h+.58,.11],[left,h+.58,.11],linen)
  f.poly([left,h+.58,.11],[right,h+.58,.11],[right,h,2.58],[left,h,2.58],0xd6b78b)
  f.box(mid,h-.31,right-left,.33,2.6,.09,linen,true)
  f.box(x,h-.43,4.4,.55,2.66,.11,wood,true)
  f.text('МИСЛИВЕЦЬ',x,h-.38,.42,2.68,0xffe4ab,true)
  for(const u of [left+.05,right-.05]){
    f.box(u,floor,.072,2.56,2.42,.072,wood,true)
    f.box(u,h-.29,.1,.3,2.56,2.46,linen,true)
  }
}

// Fotobus 1500089. The narrow MIG print occupies the strip of plaster
// between the first two windows at Zelinskoho, as the August 2016 panorama
// shows it. The green fascia runs over the grocery on both walls.
export const place:Place={name:'sobornyi-208',buildings:[[49046997,{
  facade:({building,b,elevation,lod,top})=>{
    cafe(new Face(building.p[1],building.p[0],b),elevation,lod)
    const avenue=new Face(building.p[0],building.p[7],b),f=new Face(building.p[7],building.p[6],b)
    const x=3.5
    const y=Math.max(elevation(...building.p[7]),top-14.391-3.536)
    const cream=0xfff6df,orange=0xdc712b
    avenue.box(avenue.length-10.2,y+3.58,20.4,.35,.42,.38,0x3f9a2f)
    f.box(12.9,y+3.58,25.8,.35,.42,.38,0x3f9a2f)
    f.box(x,y+3.99,1.68,5.35,.31,.22,0x676866)
    f.panel(x,y+4.04,1.6,5.24,.33,0x85c8ec)
    f.panel(x,y+4.08,1.6,1.95,.341,0xd4e1da)
    f.panel(x-.28,y+8.46,.9,.54,.35,orange)
    f.text('МИГ',x-.28,y+8.49,.42,.36,cream,true)
    f.text('Начни день',x,y+7.17,.25,.36,orange)
    f.text('з МИГом!',x,y+6.76,.27,.36,orange)
    f.panel(x+.04,y+4.1,1.4,.8,.35,0xb66121)
    if(!lod){
      f.panel(x+.04,y+4.8,1.4,.12,.36,orange)
      for(const side of [-1,1])f.box(x+side*.65,y+4.18,.18,1.06,.37,.052,0xbf5d26)
      for(let i=0;i<5;i++)f.panel(x-.1,y+5.45+i*.069,.83,.024,.36,0xa6a7a0)
    }
    return false
  }
}]]}
