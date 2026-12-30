import {continueOutside} from './subwayExits.ts'
import {distance,type World} from './geography.ts'
import {subways,Walkway} from './underpass.ts'
import type {FootEdge,Step} from './footPaths.ts'
import type {Point,Road} from './types.ts'

type Flight=Walkway['stairs'][number]
const lane=.87
function trafficLane(world:World,w:Walkway,a:Flight,b:Flight,reverse:boolean){
  const s=w.plan
  const gallery=(u:number)=>s.point(reverse?s.length-u:u,reverse?-lane:lane)
  const points:Point[]=[a.point(a.end,-lane)]
  // Fillet the two inside corners. A straight chord across a right angle
  // cuts the tiled wall, while a hard pivot freezes the gait at the turn.
  function corner(f:Flight,exit:boolean){
    const sign=exit?1:-1
    const approach=f.point(2.42,sign*lane)
    const along=gallery(exit?s.length-2.54:2.54)
    const from=exit?along:approach,to=exit?approach:along
    const [u]=f.local(...along)
    const bend=f.point(u,sign*lane)
    for(let i=0;i<=8;i++){
      const t=i/8,r=1-t
      const axis=(k:number)=>from[k]*r*r+2*r*t*bend[k]+to[k]*t*t
      points.push([axis(0),axis(1)])
    }
  }
  if(s.straight)points.push(a.point(.32,-lane),gallery(1.15),gallery(s.length-1.15),b.point(.32,lane))
  else{corner(a,false);corner(b,true)}
  points.push(b.point(b.end,lane))
  points.push(...continueOutside(world,b,lane))
  return points
}

function route(world:World,walk:Walkway,a:Flight,b:Flight){
  const p=[...trafficLane(world,walk,a,b,false),...trafficLane(world,walk,b,a,true)]
  p.push(p[0])
  const r:Road={type:'footway',p,w:1.4,id:walk.plan.id}
  const chain:FootEdge[]=[]
  let start=0
  for(let i=1;i<p.length;i++){
    const len=distance(p[i-1],p[i])
    chain.push({a:p[i-1],b:p[i],len,r,start,total:0,source:'subway',crossing:walk})
    start+=len
  }
  // Explicit successors isolate this walk from surface edges with the
  // same map coordinates. A loop keeps both ends populated after arrival.
  for(const [i,e] of chain.entries()){
    e.total=start
    e.access={edge:chain[(i+1)%chain.length],sign:1,at:0}
  }
  return (fraction:number):Step=>{
    const m=start*fraction
    const edge=chain.find(e=>e.start+e.len>m)!
    return {edge,sign:1,at:m-edge.start}
  }
}

export function crossingStarts(world:World){
  const starts:{step:Step;seed:number}[]=[]
  for(const s of subways){
    const walk=new Walkway(s,world.height)
    for(let j=0;j<s.flights.length;j+=2){
      const at=route(world,walk,walk.stairs[j],walk.stairs[j+1])
      // The shorter circus turnaround moves the return leg earlier.
      // Keep its third start outside the opposite route's 4.5 m spawn gap.
      const phases=s.straight?[.037,.141,.286,.43,.566,.755,.848]:j===0?[.038,.217,.425,.665]:[.08,.332,.557,.802]
      for(const [i,phase] of phases.entries()){
        starts.push({step:at(phase),seed:Math.imul(s.id^((i+1)*17+j),0x9e3779b9)>>>0})
      }
    }
  }
  return starts
}
