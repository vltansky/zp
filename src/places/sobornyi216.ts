import {Face} from '../masonry.ts'
import {fascia} from '../retail.ts'
import {buildingStyle} from '../buildingStyle.ts'
import {shopfronts} from '../storefronts.ts'
import type {Place} from './place.ts'

// One tenant, two faces. The avenue gets a measured shopfront in eraShops.
// The return has its own passport stair, so it needs only the hanging sign.
export const place:Place={name:'sobornyi-216',buildings:[[113812710,{
  facade:({building,b,y,lod,elevation})=>{
    const p=building.p
    const shop=shopfronts.get(building)?.get(p[0])?.find(s=>s.name==='Пижама всем')
    if(!shop||!('fascia' in shop.source)||!shop.source.fascia)return false
    const avenue=new Face(p[0],p[11],b),side=new Face(p[1],p[0],b)
    const grade=elevation(avenue.x+avenue.u*shop.center,avenue.z+avenue.v*shop.center)
    const {base,height,projection}=fascia(y+buildingStyle(building).rise+.1-grade)
    const level=grade+base,ink=0xfff6e5
    const width=5.78,center=side.length-width/2-.16
    side.box(center,level,width,height,.32,.34,shop.source.fascia.tone)
    side.text(shop.name,center,level+.04,height-.08,.34,ink,true)
    // The two posters flank the first window beside the staircase.
    if(lod<2){
      for(const [offset,tone] of [[.72,0x9d3344],[3.94,0x28767f]]){
        side.panel(side.length-offset,grade+.42,1.04,1.76,.22,0xe6dfd2)
        side.panel(side.length-offset,grade+.51,.94,.51,.23,tone)
        side.panel(side.length-offset,grade+1.08,.94,1.05,.23,0xb88974)
      }
    }
    const x=avenue.length-1.68
    avenue.box(x,level,2.72,height,projection+.05,.17,ink)
    if(lod<2)avenue.text('НОТАРІУС',x,level+.04,height-.08,projection+.07,0x88211d)
    return false
  }
}]]}
