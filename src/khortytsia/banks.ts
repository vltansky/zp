import type {Area,City,Point} from '../types.ts'

export interface IslandBanks{
  sand:Point[]
  strands:(Point[]|null)[]
  rim:[Point,Point,Point[],'rock'?][]
}

// Keep the original OSM areas in the payload. The two workers resolve
// identical beaches before indexing water, collision, trees and trails.
export function withIslandBanks(city:City):City{
  if(!city.islandBanks)return city
  const {sand,strands,rim}=city.islandBanks
  const beaches=new Map(sand.map((p,i)=>[p.join(','),strands[i]]))
  const arcs=new Map(rim.map(([a,b,points])=>[a+';'+b,points]))
  function refine(ring:Point[]){
    const p:Point[]=[]
    for(let i=0;i<ring.length;i++){
      p.push(ring[i])
      const arc=arcs.get(ring[i]+';'+ring[(i+1)%ring.length])
      if(arc)p.push(...arc)
    }
    return p.length===ring.length?ring:p
  }
  const areas=city.areas.map((a):Area=>{
    if(a.type==='water')return {...a,p:refine(a.p),holes:a.holes?.map(refine)}
    if(a.type!=='sand')return a
    const strand=beaches.get(a.p[0].join(','))
    return strand===undefined?a:{...a,woodedShore:true,p:strand??a.p}
  })
  // Keep the strip between each mapped chord and its low rock lip.
  // Only the original bank controls the stable inland talus sequence.
  const rockShelves=rim.flatMap(([a,b,arc,kind])=>kind==='rock'?[[a,...arc,b]]:[])
  return {...city,islandBanks:undefined,areas,rockShelves}
}
