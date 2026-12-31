import {markDoor} from '../doorways.ts'
import {storefront} from '../facades.ts'
import {Face} from '../masonry.ts'
import {roofline} from '../roofline.ts'
import type {BuildingHooks,Place} from './place.ts'
import {flats} from './scenery/tenisnaPlan.ts'

// Both long walls facing Tenisna are retail at grade. The residential
// entrance moves to the yard. Bay widths and door positions are estimates.
const mixed:BuildingHooks={facade({b,building,ring,top,y,bottom,lod,elevation}){
  const levels=building.levels
  if(ring.length!==4||levels!==3)return false
  roofline(b,building,ring,top,0x8b7d6e)
  const trim=0xe1dacf
  for(const [i,a] of ring.entries()){
    const f=new Face(a,ring[(i+1)%4],b),w=f.length
    const front=a===building.p[0],yard=a===building.p[2]
    const grade=(x:number)=>elevation(f.x+f.u*x,f.z+f.v*x)
    f.panel(w/2,bottom,w,y+.48-bottom,0,0x746c63,b.basement)
    f.panel(w/2,y+.48,w,top-y-.48,0,building.number?0xb7977c:0xb7a088,b.brick)
    f.box(w/2,top-.23,w+.21,.26,.24,.25,trim)
    const count=yard||front?9:3
    for(let j=0;j<count;j++){
      const x=w*(j+.5)/count
      for(let row=front?1:0;row<levels;row++){
        if(yard&&!row&&j===4)continue
        const h=y+row*(top-y)/levels+.97
        f.roomWindow(x,h,1.54,1.68,.041,(j+i+row*3)%12,trim)
        if(!lod)f.box(x,h-.06,1.71,.07,.18,.19,trim)
      }
    }
    if(yard){
      const h=grade(w/2)
      markDoor(f,'stair',w/2,h)
      f.panel(w/2,h,1.54,2.43,.042,0x4b5652)
      f.box(w/2,h+2.45,2.22,.14,.98,1.04,0x615b55)
      if(!lod)f.box(w/2+.55,h+.82,.05,.39,.127,.066,trim)
    }
    if(front){
      const span=(w-.6)/5
      for(let k=0;k<5;k++){
        const center=.3+(k+.5)*span
        storefront(f,{center,width:span-.25,name:'',unsigned:true,source:building},grade(center),building.id+k,3.32,lod===0)
      }
    }
  }
  return true
}}

export const place:Place={name:'tenisna-flats',buildings:flats.map(id=>[id,mixed] as const)}
