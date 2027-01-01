import {storefront} from '../facades.ts'
import {Face} from '../masonry.ts'
import {displayGlass} from '../shopGlass.ts'
import {interiors} from '../retail.ts'
import {visibleFronts} from '../storefronts.ts'
import type {Place} from './place.ts'
import {zaitseva24} from './scenery/zaitsevaAtb.ts'

const sand=0xb9a588,frame=0x65594e,stone=0x9c9e95

// Three courses of small openings, with two continuous grey strips between
// them. The joints on the strips repeat twice as often as the openings.
function upper(f:Face,top:number,lod:number){
  const span=f.length-22,pitch=span/17
  for(const h of [11.45,5.8]){
    const y=top-h
    f.panel(f.length/2,y,span,3.38,.046,frame)
    f.panel(f.length/2,y+.14,span,3.1,.055,stone,f.batches.stucco,2)
    if(lod<2)for(let j=0;j<=34;j++)
      f.panel(11+j*pitch/2,y+.14,.087,3.1,.078,0x887f70)
  }
  for(let i=0;i<3;i++)for(let j=0;j<17;j++){
    const x=11+pitch*(j+.5),y=top-13.24+5.65*i
    f.panel(x,y,1.49,1.07,.045,frame)
    f.pane(x,y+.08,1.28,.91,.056,5,0x797b7c)
    // Projecting dark covers can be distinguished on the lower two rows.
    if(!lod&&((i===0&&[1,2,3,6,7,10,11].includes(j))||(i===1&&[3,4,5,6,8,9,10].includes(j))))
      f.box(x,y+.44,1.86,.89,.43,.45,0x62514a,true)
  }
}

export const place:Place={name:'zaitseva-atb',buildings:[[zaitseva24,{
  facade({building,b,ring,y,top,bottom,lod,elevation}){
    const start=building.p[3],row=visibleFronts(building)?.get(start)
    if(ring.length!==4||!row||top-y<21)return false
    for(const [i,a] of ring.entries()){
      const f=new Face(a,ring[(i+1)%4],b),w=f.length
      f.panel(w/2,bottom,w,top-bottom,0,sand,b.brick,2)
      f.panel(w/2,bottom,w,y+.65-bottom,.012,0x945f55,b.basement)
      f.box(w/2,top-.21,w,.21,.14,.16,frame)
      // The southwest return is visible down the side lane. The rear
      // is hidden behind other buildings in the available street views.
      if(a===building.p[0]){
        for(let j=0;j<7;j++)for(let k=0;k<6;k++){
          const x=3.8+j*2.9,h=top-17.9+k*2.91
          f.pane(x,h,1.28,1.58,.036,4,0x88827c)
          if(!lod)f.panel(x,h-.11,1.52,.11,.075,frame)
        }
      }
      if(a!==start)continue
      upper(f,top,lod)
      f.panel(w/2,y+4.14,w-22,5.43,.075,0xead9b5)
      f.panel(6.2,y+2.8,2.23,top-y-3.04,.035,frame)
      for(let j=0;j<7;j++)f.pane(6.2,top-20.2+j*2.9,1.56,1.87,.055,4,0x928b7f)
      const grade=(x:number)=>elevation(f.x+x*f.u,f.z+x*f.v)
      for(const [j,shop] of row.entries()){
        const ground=grade(shop.center)
        storefront(f,shop,ground,building.id+j,y+3.54-ground,lod===0)
      }
      // Continue the storefront glazing without adding any more tenants.
      for(const [left,right] of [[11,56.9],[68.8,w-11]]){
        const count=Math.round((right-left)/2.85),pitch=(right-left)/count
        const cell=interiors.indexOf(left===11?'books':'market')
        f.panel((left+right)/2,y+3.75,right-left,.38,.13,left===11?0x839f6a:0x235084)
        for(let j=0;j<count;j++){
          const x=left+(j+.5)*pitch,low=Math.max(y+.78,grade(x)+.44)
          const h=y+3.75-low,group=Math.min(3,count-j+j%3)
          displayGlass(f,x,low,pitch-.09,h,cell,[j%3,group,pitch*group],true,.07)
          f.panel(x-pitch/2,low,.09,h,.092,frame)
          f.panel(x,low-.1,pitch,.1,.09,frame)
        }
      }
    }
    return true
  }
}]]}
