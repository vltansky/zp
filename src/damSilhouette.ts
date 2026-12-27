import {gantryFrame,halfGauge,trackCentre} from './damGantry.ts'
import type {XYZ} from './bridgePlan.ts'
import type {World} from './geography.ts'
import type {Point} from './types.ts'
import {damFootprint} from './dniproHesFootprint.ts'
import {craneStations,eastPowerhouseId,spillwayFlow,spillwaySections,spillwayWay} from './dniproHesPlan.ts'
import type {Beam} from './spanSilhouette.ts'

// Flat boxes intersect every few metres at the bends. Adjacent bays share
// one transverse profile so the exposed spillway has no gaps or depth ties.
export function spillwayFace(w:World){
  const run=w.damCrossings.get(spillwayWay)
  if(!run)return []
  const tail=w.city.river?.levels[0]??14.5
  const sections=spillwaySections(run)
  const profiles=sections.map(({s,toe})=>{
    const top=run.top(s)
    const at=(t:number,y:number):XYZ=>run.pos(s,t,y-top)
    return [at(toe,tail-1.2),at(toe*.77,24),at(-7,38),at(-2.8,42.25),at(-4.2,top-1.14),at(-run.profile.half,top)]
  })
  return sections.slice(1).map((_,i)=>({
    left:profiles[i],right:profiles[i+1],flow:!!spillwayFlow(i+1)
  }))
}

export function damSilhouette(w:World){
  const run=w.damCrossings.get(spillwayWay)
  const parts:Beam[]=[]
  if(!run)return parts
  const tail=w.city.river?.levels[0]??14.5
  const sections=spillwaySections(run)
  for(const [i,{s}] of sections.entries()){
    const next=sections[i+1]
    if(!next)continue
    parts.push({p:run.pos(s,0,-.6),q:run.pos(next.s,0,-.6),h:1.2,width:21,color:0xb9afa1})
    for(const t of [-halfGauge,halfGauge]){
      const offset=run.profile.half+trackCentre+t
      parts.push({p:run.pos(s,offset,4.96),q:run.pos(next.s,offset,4.96),h:1.86,width:1.5,color:0xe0e1dc})
    }
  }
  for(const {s} of sections){
    const t=run.profile.half+trackCentre
    parts.push({p:run.pos(s,t-halfGauge-.8,2),q:run.pos(s,t+halfGauge+.8,2),h:4.1,width:3.32,color:0xaba395})
  }
  for(const s of craneStations){
    const {at,half,white,trim,cab,lattice}=gantryFrame(run,s)
    for(const t of [-halfGauge,halfGauge]){
      parts.push({p:at(-half-3.4,t,.39),q:at(half+3.4,t,.39),h:.78,width:.62,color:trim})
      for(const u of [-half,half])parts.push({p:at(u,t,.8),q:at(u,t,33),h:.88,width:.88,color:white})
    }
    // Bundle thin ties into wider strokes to keep the lattice legible across the river.
    lattice((p,q,size,color=white)=>parts.push({p,q,h:size*1.8,width:size*1.8,color}))
    parts.push({p:at(-3.7,-2.4,23.9),q:at(3.7,-2.4,23.9),h:3.2,width:10.4,color:cab},
      {p:at(-.5,-halfGauge-3.6,23.7),q:at(2.9,-halfGauge-3.6,23.7),h:2.4,width:2,color:cab},
      {p:at(-1.3,.8,29.4),q:at(2.1,.8,29.4),h:2.1,width:2.6,color:cab})
  }
  // Adjacent facade bands keep the glass and wall at disjoint heights.
  // A thin pane over a solid wall flickers in the horizon depth range.
  function hall(ring:Point[],west:boolean){
    const roof=west?41.8:37.2,color=west?0xa66c59:0xb6afa2
    const deck=tail+7.8,lower=deck+(west?2.6:2.2),upper=roof-(west?3.2:2.6)
    for(let i=0;i<ring.length;i++){
      const [x,z]=ring[i],[a,b]=ring[(i+1)%ring.length]
      const len=Math.hypot(a-x,b-z)
      if(len<.1)continue
      const strip=(lo:number,hi:number,tint:number,u=0,v=1)=>{
        const at=(t:number):XYZ=>[x+(a-x)*t,(lo+hi)/2,z+(b-z)*t]
        parts.push({p:at(u),q:at(v),h:hi-lo,width:3,color:tint})
      }
      strip(tail-1,deck,0x797368)
      strip(upper,roof+1,color)
      if(len<16){strip(deck,upper,color);continue}
      strip(deck,lower,color)
      const n=Math.max(2,Math.round(len/(west?18.5:11.6)))
      const edge=(west?1.4:.73)/len
      for(let k=0;k<n;k++){
        strip(lower,upper,0x455057,k/n+edge,(k+1)/n-edge)
        strip(lower,upper,color,Math.max(0,k/n-edge),k/n+edge)
      }
      strip(lower,upper,color,1-edge,1)
    }
  }
  hall(damFootprint.slice(44,50),true)
  const east=w.city.buildings.find(b=>b.id===eastPowerhouseId)
  if(east)hall(east.p,false)
  return parts
}
