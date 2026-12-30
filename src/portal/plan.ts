import {frame} from '../centre/frame.ts'
import type {Barrier} from '../khortytsia/plan.ts'
import type {City,Point} from '../types.ts'

// Three rings on Привокзальна площа, beside the main entrance of Запоріжжя I. The
// portals are invented: no such object stood here. See docs/places/town-portals.md.

/** Rotation about Y. The rings stand along the station front and face the square. */
export const facing=-1.335
const centre:Point=[5761,6087]
/** s runs to the right of someone looking at the rings, t comes out towards them. */
const at=frame(centre,[Math.cos(facing),-Math.sin(facing)])
export const spot=(s:number,t:number)=>at(s,t)
export const rings=[-10.2,-3.4,3.4] as const
export const base={width:3.4,depth:1.3}
export const board={width:1.12,forward:.35}
/** Where a visitor steps out, and how close a walker must come to step in. */
export const step=2.3
const reach=3.3

const present=({buildings}:City)=>buildings.some(b=>b.id===156580012)
export function portalBarriers(city:City,line:Barrier){
  if(!present(city))return
  const half=base.width/2-base.depth/2
  for(const s of rings)line(spot(s-half,0),spot(s+half,0),base.depth/2)
  line(spot(-board.width/2,board.forward),spot(board.width/2,board.forward),.07)
}
export const portalPoints=(city:City)=>present(city)?[spot(rings[0]-1.7,0),spot(rings[2]+1.7,0)]:[]

/** Which ring a walker stands in front of. */
export function ringAt(x:number,z:number){
  const dx=x-centre[0],dz=z-centre[1],c=Math.cos(facing),n=Math.sin(facing)
  const s=dx*c-dz*n,t=dx*n+dz*c
  if(t<=.3||t>=reach)return -1
  return rings.findIndex(r=>Math.abs(s-r)<1.7)
}
/** Heading of a visitor who has just stepped out. */
export const outward=Math.PI-facing
