import {distance,isDrive,isRail,key,nearest,size,type World} from './geography.ts'
import {inCrossing} from './crossings.ts'
import {hasRetailWall,retailWall,units} from './sobornyiPlan.ts'
import {shopfronts,walls} from './storefronts.ts'
import type {Point} from './types.ts'

export type Artwork='ukrtelecom'|'travel'|'optics'
type Feature={p:Point;angle:number;kind:'tree'|'table'|Artwork;seed:number;outdoor?:number;canopy?:readonly [height:number,width:number]}
// OSM outdoor_seating=yes plus Dumka, matched by business node in the city
// snapshot. Furniture counts and spacing are inferred, never survey points.
const outdoor=new Set([
  442489297,622290164,2431416232,4178423391,4258505969,4549720558,
  4809992724,4965892940,5518738829,5518743827,10115600317,10814902879,
  10814993885,11387291447,12855449784,13201059084,13201059110,13890784202,
  13890809901,14163628998,14182662055,14202160074,14276822880,14384443725,
  14384468615,14384523599
])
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
  for(const b of world.city.buildings){
    const venues=shopfronts.get(b)
    if(!venues&&b.id!==680080215)continue
    for(const {a,end,length} of walls(b)){
      const angle=Math.atan2(end[1]-a[1],end[0]-a[0]),c=Math.cos(angle),s=Math.sin(angle)
      const place=(u:number,v:number,node:number)=>{
        const p:Point=[a[0]+u*c-v*s,a[1]+u*s+v*c]
        const cell=world.near(...p)
        if(u<1.25||u>length-1.25||!clear(p,1.15)||
          cell.walks.some(d=>d.to&&distance(p,nearest(...p,d.p,d.to))<1.85)||
          cell.edges.some(e=>distance(p,nearest(...p,e.a,e.b))<e.r.w/2+1.05)||
          cell.items.some(i=>i.type==='bench'&&distance(p,i.p)<3))return
        add({p,angle,kind:'table',seed:node+Math.round(u),outdoor:node})
        taken.push(p)
      }
      if(b.id===680080215){
        // Both arches and the centre doors have independent through routes.
        if(a===b.p[14])for(const side of [-1,1])for(const u of [4.8,7.7,10.6])place(length/2+side*u,2.65,4178423391)
        continue
      }
      for(const {center,source} of venues?.get(a)??[]){
        if(!('node' in source)||!source.node||!outdoor.has(source.node))continue
        for(const side of [-1,1])place(center+side*2.18,2.51,source.node)
      }
    }
  }
  return pages
}

export function avenueLayout(world:World){
  let pages=plans.get(world)
  if(!pages){pages=plan(world);plans.set(world,pages)}
  return pages
}
