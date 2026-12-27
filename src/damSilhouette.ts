import {powerhousePlan,intakeStart,intakeEnd,intakeStep} from './powerhousePlan.ts'
import {gantryFrame,halfGauge,trackCentre} from './damGantry.ts'
import type {XYZ} from './bridgePlan.ts'
import type {World} from './geography.ts'
import {damFootprint} from './dniproHesFootprint.ts'
import {craneStations,spillwayFlow,spillwaySections,spillwayWay} from './dniproHesPlan.ts'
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
  const {cx,cz,roof,monitor}=powerhousePlan(damFootprint.slice(44,50),tail,true)
  if(monitor){
    const at=(d:number,h:number):XYZ=>[cx+d*Math.cos(monitor.yaw),roof+h,cz-d*Math.sin(monitor.yaw)]
    const {glass,cap}=monitor
    parts.push({p:at(-glass/2,1.75),q:at(glass/2,1.75),h:2.8,width:8.8,color:0x557483},
      {p:at(-cap/2,3.3),q:at(cap/2,3.3),h:.5,width:9.6,color:0x494d4f})
  }
  // The intake covers the eastern bays. Keep the upper wall solid behind
  // the hall instead of exposing the spillway arches through its roofline.
  for(let s=intakeStart;s<intakeEnd;s+=intakeStep){
    const height=run.top(s+intakeStep/2)-tail-3
    const at=(station:number):XYZ=>run.pos(station,-23.5,tail+2+height/2-run.top(station))
    parts.push({p:at(s),q:at(s+intakeStep),h:height,width:32,color:0xa7a093})
  }
  for(let s=intakeStart;s<=intakeEnd;s+=intakeStep){
    const y=(run.top(s)+29)/2
    const at=(d:number):XYZ=>run.pos(d,-37.5,y-run.top(d))
    parts.push({p:at(s-1.1),q:at(s+1.1),h:run.top(s)-31,width:8.5,color:0x8e877a})
  }
  return parts
}
