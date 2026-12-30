import {behindBanner} from '../sobornyiAds2016.ts'
import {blade} from '../septemberBlade.ts'
import {Face} from '../masonry.ts'
import {sobornyi155} from '../quarter20.ts'
import {displayGlass} from '../shopGlass.ts'
import type {Point} from '../types.ts'
import {shopStart,shopWidth,shopDepth} from './entrances/sobornyi155.ts'
import type {Place} from './place.ts'

// The return at Myru 13 has a flat glazed projection. Prospekt's terrace
// lies at the opposite end of the block and belongs to the cafe catalogue.
export const place:Place={name:'sobornyi-155',buildings:[[sobornyi155,{
  covered:behindBanner,
  facade:({b,building,elevation,lod})=>{
    // Frame 147. Six separate white boxes and a green cross under them.
    const front=new Face(building.p[2],building.p[1],b),at=15.37
    const level=elevation(front.x+front.u*at,front.z+front.v*at)+2.52
    const enamel=blade(front,at,level,.7,3.42,0x533930,.62)
    const reverse=new Face([enamel.x+.7*enamel.u,enamel.z+.7*enamel.v],[enamel.x,enamel.z],b)
    for(const side of [enamel,reverse])for(let i=0;i<7;i++){
      const h=level+.025+(6-i)*.48
      side.panel(.35,h,.65,.438,.069,0xf1ead6)
      if(i<6)side.text('АПТЕКА'[i],.35,h+.012,.41,.079,0x912e36)
      else{
        side.panel(.35,h+.14,.38,.13,.079,0x15684c)
        side.panel(.35,h+.015,.13,.38,.08,0x15684c)
      }
    }
    const f=new Face(building.p[1],building.p[0],b)
    const point=(s:number,d:number):Point=>[f.x+s*f.u-d*f.v,f.z+s*f.v+d*f.u]
    const end=shopStart+shopWidth,c=shopStart+shopWidth/2
    const y=elevation(...point(c,shopDepth)),base=Math.min(y,elevation(...point(shopStart,shopDepth)),elevation(...point(end,shopDepth)))-.6
    f.box(c,base,shopWidth-.12,y+3.23-base,shopDepth-.06,shopDepth,0x4b4540)
    f.box(c,base,shopWidth,y+.46-base,shopDepth,shopDepth,0x813d35)
    f.box(c,y+3.22,shopWidth+.3,.22,shopDepth+.16,shopDepth+.2,0x9b9789)
    const corners=[point(shopStart,0),point(shopStart,shopDepth),point(end,shopDepth),point(end,0)]
    for(let i=0;i<3;i++){
      const wall=new Face(corners[i],corners[i+1],b)
      const count=i===1?10:2,span=wall.length/count
      for(let j=0;j<count;j++){
        const x=(j+.5)*span
        displayGlass(wall,x,y+.46,span-.09,2.76,0,undefined,false,-.025)
        if(lod<2)wall.box(x-span/2+.045,y+.46,.09,2.76,.02,.09,0xbbb8af)
      }
      if(lod<2)wall.panel(wall.length/2,y+2.68,wall.length,.065,.021,0xb3b1a7)
    }
    return false
  },
}]]}
