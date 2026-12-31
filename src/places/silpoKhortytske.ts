import {shopMark} from '../chains.ts'
import {markDoor} from '../doorways.ts'
import {Face} from '../masonry.ts'
import {retailStyle} from '../retail.ts'
import {displayGlass} from '../shopGlass.ts'
import {dressing} from '../shopTrim.ts'
import {shopDoor,visibleFronts} from '../storefronts.ts'
import type {Place} from './place.ts'

const blue=0x2b5077,white=0xe6e4dc,yellow=0xe6ba4b,metal=0xa9b0b4
// Two floors around a high glazed entrance facing the parking aisle.
// The returns are unrecorded. Do not extend the tenant bands around them.
export const place:Place={name:'silpoKhortytske',buildings:[[432338037,{facade({building,ring,b,bottom,top,y,elevation,lod}){
  const fronts=visibleFronts(building)
  if(!fronts?.has(building.p[0]))return false
  for(const [i,a] of ring.entries()){
    const f=new Face(a,ring[(i+1)%ring.length],b),w=f.length
    f.panel(w/2,bottom,w,y+.38-bottom,0,0x737774,b.basement)
    f.panel(w/2,y+.38,w,top-y-.38,0,white)
    f.box(w/2,top-.19,w,.19,.15,.18,metal)
    const shop=fronts.get(a)?.[0]
    if(!shop)continue
    const x=shop.center,door=shopDoor(shop)
    const g=elevation(f.x+x*f.u-.5*f.v,f.z+x*f.v+.5*f.u)
    const h=top-g
    f.panel(x,g-.18,26,h+.18,.04,blue)
    for(const side of [-1,1]){
      for(let j=0;j<3;j++)f.panel(x+side*16.3,g+.45+j*(h-.8)/3,6.6,(h-.8)/6,.03,yellow)
      if(lod<2){
        for(let j=0;j<2;j++){
          const mid=x+side*27,base=g+1.1+j*h*.46
          f.pane(mid,base,2.53,2.4,.04,5,0x829097)
          f.panel(mid,base,.09,2.4,.08,white)
          f.panel(mid,base+1.17,2.53,.09,.08,white)
        }
        for(let j=0;j<5;j++)f.pane(x+side*(2.75+j*2.16),g+.32,2.06,3,.12,5,0x5d747b)
      }
    }
    if(lod<2)for(let j=-9;j<=9;j++)f.pane(x+j*1.32,g+h*.57,1.26,h*.21,.09,5,0x78858c)
    for(const n of [-2,-1,1,2])f.box(x+n*6.38,g,.36,h,.19,.2,white)
    f.box(x,g+3.72,13.5,.45,2.62,2.62,0x475e73)
    f.box(x,g+4.17,13.5,.1,2.66,2.66,metal)
    shopMark(f,'silpo',x,top-2.4,6.8,2.7,.33)
    if(lod===2)continue
    const {row,hours}=dressing(shop,building.id,true)
    displayGlass(f,x,g+.06,shop.width,3.21,retailStyle(shop.source,building.id).index,undefined,false,undefined,hours)
    for(const u of [x-shop.width/2,door-.68,door+.68,x+shop.width/2])f.box(u,g,.09,3.34,.36,.15,metal)
    f.box(x,g+3.27,shop.width,.09,.35,.12,metal)
    if(!lod)markDoor(f,'shop',door,g,{name:shop.name,row,span:[x-shop.width/2-door,x+shop.width/2-door]})
  }
  return true
}}]]}
