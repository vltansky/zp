import {shopMark} from '../chains.ts'
import {storefront} from '../facades.ts'
import {Face} from '../masonry.ts'
import {interiors} from '../retail.ts'
import {displayGlass} from '../shopGlass.ts'
import {shopfronts} from '../storefronts.ts'
import type {BuildingHooks,Place} from './place.ts'

const blue=0x204981,white=0xe5e5db
// Original way indices, as used by shopfronts. Only reproduce a second
// sign on a return where the existing site plan calls for one.
export function atbHall(vertices:number,entryStart:number,returnStart:number,returnSign:boolean):BuildingHooks{
  return {facade({building,b,ring,bottom,top,elevation,lod}){
    const shops=shopfronts.get(building)
    const entry=shops?.get(building.p[entryStart])?.[0]
    if(!entry||shops?.size!==1||building.p.length!==vertices)return false
    for(const [i,a] of ring.entries()){
      const f=new Face(a,ring[(i+1)%ring.length],b),w=f.length,x=w/2
      f.panel(x,bottom,w,top-bottom,0,white)
      f.box(x,top-.96,w+.05,.96,.18,.21,blue)
      f.box(x,top-.09,w+.07,.11,.22,.25,white)
      const door=a===building.p[entryStart],avenue=a===building.p[returnStart]
      if(!door&&!avenue)continue
      const y=elevation(f.x+f.u*x,f.z+f.v*x)
      if(door)storefront(f,entry,y,building.id,3.5,lod===0)
      else if(returnSign)shopMark(f,'atb',x,top-1.45,w,1.63,.25)
      const spans=door?[[.42,entry.center-entry.width/2],[entry.center+entry.width/2,w-.42]]:[[.42,w-.42]]
      for(const [l,r] of spans){
        const count=Math.max(1,Math.round((r-l)/1.83)),span=(r-l)/count
        f.box((l+r)/2,y+.25,r-l,.21,.27,.31,blue)
        f.box((l+r)/2,y+2.51,r-l,.41,.27,.31,blue)
        for(let j=0;j<count;j++){
          const at=l+(j+.5)*span
          displayGlass(f,at,y+.46,span-.08,2.05,interiors.indexOf('market'),[j,count,r-l])
          if(!lod)f.panel(at,y+2.05,span,.058,.29,blue)
        }
        for(let j=0;j<=count;j++)f.box(l+j*span,y+.4,.075,2.15,.29,.31,blue)
      }
    }
    return true
  }}
}
export const place:Place={name:'metalurhiv-atb',buildings:[[381310947,atbHall(9,2,4,true)]]}
