import {ShapeUtils,Vector2} from 'three'
import type {World} from './geography.ts'
import type {Building} from './types.ts'
import {shopfronts} from './storefronts.ts'
import {pavedRuns} from './retail.ts'

type Apron={x:number;z:number;angle:number;start:number;width:number;depth:number}

// Both the surface mask and the planting survey must follow shop bays.
// The walkway can extend much further into the yard than the storefront.
export function shopPaving(w:World,b:Building):Apron[]{
  const fronts=shopfronts.get(b)
  if(!fronts)return []
  const v=b.p.map(([x,z])=>new Vector2(x,z))
  const ring=ShapeUtils.isClockWise(v)?b.p:b.p.slice().reverse()
  const result:Apron[]=[]
  for(const [a,stores] of fronts){
    const j=ring.indexOf(a),end=ring[(j+1)%ring.length]
    const angle=Math.atan2(end[1]-a[1],end[0]-a[0])
    const add=(start:number,width:number,depth:number)=>result.push({x:a[0],z:a[1],angle,start,width,depth})
    if(stores.length>1){
      for(const [start,end] of pavedRuns(stores))add(start,end-start,2.73)
      if(b.id===47497952&&a===b.p[0])add(0,Math.hypot(end[0]-a[0],end[1]-a[1]),5.6)
    }
    for(const shop of stores){
      const width=shop.width+.45
      add(shop.center-width*.5,width,2.73)
      const u=shop.center-shop.width/2+.816
      const h=w.street(a[0]+u*Math.cos(angle),a[1]+u*Math.sin(angle))
      if(h.edge&&h.d<11)add(u-.8,1.53,h.d)
    }
  }
  return result
}
