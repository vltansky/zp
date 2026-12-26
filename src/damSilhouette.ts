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
  }
  for(const s of craneStations){
    for(const k of [-7,7])parts.push({p:run.pos(s+k,8),q:run.pos(s+k,8,14),h:2,width:4,color:0x414348})
    parts.push({p:run.pos(s-10,8,14),q:run.pos(s+10,8,14),h:3,width:10,color:0x54545a})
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
