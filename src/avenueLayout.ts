import {distance,isDrive,isRail,key,nearest,size,type World} from './geography.ts'
import {inCrossing} from './crossings.ts'
import {hasRetailWall,retailWall,units} from './sobornyiPlan.ts'
import {shopfronts,walls} from './storefronts.ts'
import type {Point} from './types.ts'

export type Artwork='ukrtelecom'|'travel'|'optics'
type Feature={p:Point;angle:number;kind:'tree'|'table'|Artwork;seed:number;canopy?:readonly [height:number,width:number]}
const plans=new WeakMap<World,Map<number,Feature[]>>()
export function cafeBay(unit:{name?:string},seed:number){
  return !unit.name&&seed%7===0
}

function plan(world:World){
  const pages=new Map<number,Feature[]>()
  // Furniture belongs to its midpoint tile, even across a boundary from
  // the wall. Resolve once after the city's shop index has been populated.
  const add=(feature:Feature)=>{
    const [x,z]=feature.p,k=key(Math.floor(x/size),Math.floor(z/size))
    const list=pages.get(k)??[]
    list.push(feature);pages.set(k,list)
  }
  const taken:Point[]=[]
  const clear=(p:Point,r:number)=>{
    const [x,z]=p,cell=world.near(x,z)
    return !world.wall(x,z,r)&&!world.wet(x,z)
      &&!cell.crossings.some(c=>inCrossing(c,x,z,r))
      &&!cell.covers.some(d=>d.kind==='bus_stop'&&distance(p,d.p[0])<5.6)
      &&!cell.edges.some(e=>(isDrive(e.r)||isRail(e.r)||e.r.footway==='crossing')&&
        distance(p,nearest(x,z,e.a,e.b))<e.r.w/2+r)
      &&!taken.some(q=>distance(p,q)<r+1.35)
  }
  for(const b of world.city.buildings){
    if(!hasRetailWall(b.id))continue
    for(const {a,end,length} of walls(b)){
      if(!retailWall(b,a,end))continue
      const angle=Math.atan2(end[1]-a[1],end[0]-a[0]),c=Math.cos(angle),s=Math.sin(angle)
      const at=(u:number,v:number):Point=>[a[0]+u*c-v*s,a[1]+u*s+v*c]
      // The 2017 street photo places the banner left of the travel office
      // on the square end of 133. Its exact distance along the wall is estimated.
      if(b.id===60908472){
        add({p:at(length-44,.57),angle,kind:'ukrtelecom',seed:b.id})
        add({p:at(length-1.17,.43),angle,kind:'travel',seed:b.id})
      }
      const row=units(b.id,length,shopfronts.get(b)?.get(a)??[])
      for(const [i,unit] of row.entries()){
        const seed=b.id+i,coffee=cafeBay(unit,seed),pizza=unit.name==='Мавра Піца'
        if(coffee||pizza){
          if(unit.w>5)for(const side of [-1,1]){
            const p=at(unit.x+side*unit.w*.32,2.41)
            if(clear(p,1.04)){add({p,angle,kind:'table',seed});taken.push(p)}
          }
        }
        if(b.id===60908472&&unit.name==='Оптика "Центральна"'){
          add({p:at(unit.x,.39),angle,kind:'optics',seed})
        }
      }
      const plaza=b.number==='158'||b.number==='160'
      for(let u=6,i=0;u<length-3;u+=plaza?11.7:13.4,i++){
        // Leave the travel office approach clear at the end of the row.
        const p=at(b.id===60908472&&length-u<9?u-3.4:u,plaza?10.3:5.91)
        if(row.some(t=>t.name&&Math.abs(t.x-u)<(t.shop?1.65:5.7))||!clear(p,1.32))continue
        add({p,angle,kind:'tree',seed:b.id+i});taken.push(p)
      }
    }
  }
  // Two crowns flank the driveway in Petishkin's May 2012 view. Their
  // centres are inferred from the perspective and the mapped pavement.
  const a=world.steel
  if(a)for(const [along,out,h,width] of [[-7.15,7.68,14.67,12.08],[13.15,7.94,15.31,11.24]]){
    const p:Point=[a.x+a.u*along-a.v*out,a.z+a.v*along+a.u*out]
    if(clear(p,1.05))add({p,angle:Math.atan2(a.v,a.u),kind:'tree',seed:along<0?191:193,canopy:[h,width]})
  }
  return pages
}

export function avenueLayout(world:World){
  let pages=plans.get(world)
  if(!pages){pages=plan(world);plans.set(world,pages)}
  return pages
}
