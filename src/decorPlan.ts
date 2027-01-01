import {isDrive,isRail,nearest,type Edge} from './geography.ts'

export type DecorKind='bench'|'tree'|'flowers'
export type DecorItem={kind:DecorKind;x:number;z:number;a:number}

const round=(v:number)=>Math.round(v*1000)/1000
export const newItem=(kind:DecorKind,x:number,z:number,a:number):DecorItem=>({kind,x:round(x),z:round(z),a:round(a)})

/** What an earlier visit saved. Anything malformed is dropped. */
export function parseDecor(raw:string|null):DecorItem[]{
  try{
    const list:unknown=JSON.parse(raw??'[]')
    if(!Array.isArray(list))return []
    return list.filter((i):i is DecorItem=>!!i&&['bench','tree','flowers'].includes(i.kind)&&[i.x,i.z,i.a].every(Number.isFinite)).slice(0,5)
  }catch{return []}
}
export const clampAdded=(items:DecorItem[],item:DecorItem,most:number)=>items.length<most?[...items,item]:items

/** A road, a track or the middle of a path keeps a thing of radius r away. */
export function roomFor(edges:readonly Pick<Edge,'a'|'b'|'r'>[],x:number,z:number,r:number):'road'|'path'|undefined{
  let path=false
  for(const {a,b,r:way} of edges){
    const [u,v]=nearest(x,z,a,b),d=Math.hypot(u-x,v-z)
    if(isRail(way)?d<way.w/2+1.6+r:isDrive(way)&&d<way.w/2+.3+r)return 'road'
    // A wide pavement may hold a bench along its side with a metre left to walk.
    if(!isDrive(way)&&!isRail(way)&&d<Math.min(way.w/2+r,.8+r))path=true
  }
  return path?'path':undefined
}
