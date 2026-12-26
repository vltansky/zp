import type {World} from './geography.ts'
import type {Point} from './types.ts'
import {damFootprint} from './dniproHesFootprint.ts'
import {craneStations,eastPowerhouseId,spillwaySections,spillwayWay} from './dniproHesPlan.ts'
import type {Beam} from './spanSilhouette.ts'

// Match the near spillway's gate pitches, crest, wet apron and machine halls.
// At two kilometres the narrow piers still separate the dark openings.
export function damSilhouette(w:World){
  const run=w.damCrossings.get(spillwayWay)
  const parts:Beam[]=[]
  if(!run)return parts
  const tail=w.city.river?.levels[0]??14.5
  const sections=spillwaySections(run)
  for(const [i,{s,toe}] of sections.entries()){
    const next=sections[i+1]
    parts.push({p:run.pos(s,-6,24-run.top(s)),q:run.pos(s,-6,1.5),h:3.4,width:15,color:0xc0b7aa})
    if(!next)continue
    const band=(t:number,y:number,h:number,width:number,color:number)=>{
      parts.push({p:run.pos(s,t,y-run.top(s)),q:run.pos(next.s,t,y-run.top(next.s)),h,width,color})
    }
    band(-3,(tail+42.25)/2,42.25-tail+1,24,0x827c74)
    band((toe+next.toe)*.36,tail+4,9,12,0x585652)
    band(-4,46,8,10,0x333c40)
    band(0,run.top(s)-.95,2.1,21,0xb9afa1)
  }
  for(const s of craneStations){
    for(const k of [-7,7])parts.push({p:run.pos(s+k,8),q:run.pos(s+k,8,14),h:2,width:4,color:0x414348})
    parts.push({p:run.pos(s-10,8,14),q:run.pos(s+10,8,14),h:3,width:10,color:0x54545a})
  }
  function hall(ring:Point[],roof:number,color:number){
    for(let i=0;i<ring.length;i++){
      const [x,z]=ring[i],[a,b]=ring[(i+1)%ring.length]
      if(Math.hypot(a-x,b-z)<.1)continue
      for(const [y,h,width,tint] of [[(roof+tail)/2,roof-tail+1,3,color],
        [(roof+22)/2,roof-27,3.6,0x455057],[roof,2,4,0xbfb6a9]]){
        parts.push({p:[x,y,z],q:[a,y,b],h,width,color:tint})
      }
    }
  }
  hall(damFootprint.slice(44,50),41.8,0xa66c59)
  const east=w.city.buildings.find(b=>b.id===eastPowerhouseId)
  if(east)hall(east.p,37.2,0xb6afa2)
  return parts
}
