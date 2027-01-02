// Which walls of a house face a street. Only towns without a survey need it.
import {distance,inside,nearest} from './planar.ts'
import {clockwise} from './storefronts.ts'
import type {Building,City,Point,Road} from './types.ts'

const streets=new Set(['primary','secondary','tertiary','residential','unclassified','living_street','pedestrian','trunk'])
const cell=64,shortest=4

type Street={a:Point;b:Point;road:Road}
/** One edge of the clockwise ring and the streets it looks at. */
export type StreetSide={edge:number;length:number;roads:Road[]}

function grid<T>(){
  const cells=new Map<number,T[]>()
  return {
    add(l:number,t:number,r:number,b:number,value:T){
      for(let i=Math.floor(l/cell);i<=Math.floor(r/cell);i++)for(let j=Math.floor(t/cell);j<=Math.floor(b/cell);j++){
        const k=i*65536+j,list=cells.get(k)
        if(list)list.push(value)
        else cells.set(k,[value])
      }
    },
    at:(x:number,z:number)=>cells.get(Math.floor(x/cell)*65536+Math.floor(z/cell))??[],
  }
}

/** `setback` is the widest forecourt between the kerb and the wall, in metres. */
export function streetSides(city:City,near:readonly Building[],setback:number){
  const reach=setback+10,roads=grid<Street>(),houses=grid<Building>()
  for(const road of city.roads){
    if(!streets.has(road.type)||road.bridge)continue
    for(let i=1;i<road.p.length;i++){
      const a=road.p[i-1],b=road.p[i]
      roads.add(Math.min(a[0],b[0])-reach,Math.min(a[1],b[1])-reach,Math.max(a[0],b[0])+reach,Math.max(a[1],b[1])+reach,{a,b,road})
    }
  }
  for(const b of near){
    const xs=b.p.map(p=>p[0]),zs=b.p.map(p=>p[1])
    houses.add(Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs),b)
  }
  return (b:Building):StreetSide[]=>{
    const ring=clockwise(b.p),sides:StreetSide[]=[]
    for(const [edge,a] of ring.entries()){
      const end=ring[(edge+1)%ring.length],length=distance(a,end)
      if(length<shortest)continue
      const u=(end[0]-a[0])/length,v=(end[1]-a[1])/length
      const mid:Point=[(a[0]+end[0])/2,(a[1]+end[1])/2],out:Point=[mid[0]-v,mid[1]+u]
      const facing=roads.at(...mid).filter(s=>{
        const q=nearest(...mid,s.a,s.b),d=distance(q,mid)
        // The wall looks at the carriageway, not along it or away from it.
        return d<s.road.w/2+setback&&(q[0]-mid[0])*-v+(q[1]-mid[1])*u>.75*d
      })
      if(!facing.length||houses.at(...out).some(o=>o!==b&&inside(...out,o.p)))continue
      sides.push({edge,length,roads:facing.map(s=>s.road)})
    }
    return sides
  }
}
