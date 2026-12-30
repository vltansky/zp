import {Face} from '../masonry.ts'
import type {Place} from './place.ts'
import {behindBanner} from '../sobornyiAds2016.ts'

// Соборний, 161 and 177, Металургів, 15: blank masonry behind the wall cloths
// of August 2016 (docs/places/sobornyi-ads-2016.md). №155 has its own place.
export const place:Place={name:'avenueBanners',buildings:[
  [162939770,{covered:behindBanner}],
  [163559967,{covered:behindBanner,facade:({building,b,y,top,lod})=>{
    const f=new Face(building.p[4],building.p[3],b),m=f.length/2
    const stone=0xe6d4b4
    f.box(m,top-.43,2*m+.68,.42,.34,.38,stone,true)
    // The paired stair windows and relief are owned by lavrovPortal.
    for(const side of [-1,1])for(let j=0;j<4;j++){
      const x=m+side*(m-1.65)
      f.box(x,y+4.03+j*3.56,3.28,.084,.09,.12,stone)
    }
    const x=2.63
    f.box(x,y+3.8,.86,6.87,.49,.52,0x8c2524,true)
    if(lod<2)for(const [i,c] of [...'ЛОМБАРД'].entries())f.text(c,x,y+9.68-i*.94,.88,.51,0xffe6a3)
    return false
  }}],
  [163559989,{covered:behindBanner,facade:({building,b,top,lod})=>{
    const f=new Face(building.p[1],building.p[0],b),x=8.8
    for(const dx of [-4,0,4])f.box(x+dx,top-.08,.09,2.18,-.59,.12,0x534e4a,true)
    for(const h of [.59,1.94])f.box(x,top+h,9.1,.064,-.5,.1,0x534e4a,true)
    if(lod<2)f.text('ТАКСІ 7000',x,top+.46,1.62,-.46,0xb72e22)
    return false
  }}],
]}
