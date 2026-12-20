import {inside} from './geography.ts'
import type {Point} from './types.ts'

// The corner of OSM way 92417267 anchors the survey. U follows the avenue
// towards 169. V increases into the block, away from the carriageway.
export const pintaBuilding=92417267
const origin:Point=[344.01,-227.35]
const U:Point=[.7732,.6342],V:Point=[-.6342,.7732]
export const at=(u:number,v:number):Point=>[origin[0]+U[0]*u+V[0]*v,origin[1]+U[1]*u+V[1]*v]
export const yawU=-Math.atan2(U[1],U[0])
export const local=([x,z]:Point):Point=>{
  const dx=x-origin[0],dz=z-origin[1]
  return [dx*U[0]+dz*U[1],dx*V[0]+dz*V[1]]
}

// Avenue terrace from the 2016 panorama. Its ends and depth are estimates
// from the visible bays and pavement. The undated aerial shows a different roof.
export const pavilion={from:-29,to:-7.5,depth:5.4,eave:3.05,ridge:3.72,deck:.04}
export const avenueDoor={from:-17.1,to:-14.2}
export const hallDoor={u:-15.65,width:2.45}
export const stair={u:-5.15,width:2.45,depth:4.3,rise:1.65}
export const plazaBoard:Point=[19.1,-8.45]
export const pintaTables:Point[]=[[-24,-2.7],[-20,-2.7],[-11,-2.7]]

// This pin was mapped in January 2017. The Yandex panorama of 15 Aug 2016
// (25.9 m away, about 108 px per metre at full zoom) shows three square
// steps about 3.8 m across, a round basin about 2 m wide and a dry vase on
// a column, its rim about 1.4 m up. Sizes are estimates from that one view.
export const fountain:Point=[346.35,-217.03]
export const fountainSteps=[3.8,3.3,2.8],fountainRise=.2,fountainBasin=1
const fountainRadius=fountainSteps[0]/2
export const pintaFountain=(x:number,z:number)=>Math.hypot(x-fountain[0],z-fountain[1])<.5

type Rect=[u0:number,u1:number,v0:number,v1:number]
const rect=([u0,u1,v0,v1]:Rect):Point[]=>[at(u0,v0),at(u1,v0),at(u1,v1),at(u0,v1)]
// The open forecourt connects the avenue, stair and set-back frontage.
// Keep the tree pockets behind the plaza where the panorama loses sight of them.
export const walks:Rect[]=[
  [-30,43,-7.1,-5.4],
  [pavilion.to,43,-5.4,10],
  [-1,12,10,31],
  [12,31,17,20],
  [25,31,10,17],
  [25,31,20,31]
]
export const walkPolygons=walks.map(rect)
export const pintaPaved=(x:number,z:number)=>walkPolygons.some(p=>inside(x,z,p))

// Estimated trunks and two seats behind the open forecourt. The tree layer
// separately owns the mapped large crown at 348.8,-204.8.
export const gardenTrees:[number,number,number,number][]=[
  [-24,-8.4,10,1],[-8.4,-8.4,11,1],[4.9,-8.4,10,1],
  [7.5,24,12,4],[15.1,22.2,12,1],[22,24,11,1],[34,14,10,4]
]
export const gardenSeats:Point[]=[[15,20.6],[21,20.6]]

// Use the same footprint for the visual rails and the collision runs so a
// rebuilt cell cannot close a door or open a path through the stair base.
export function pintaBarriers(line:(a:Point,b:Point,r:number)=>void){
  const {depth,from,to}=pavilion
  const run=(u0:number,v0:number,u1:number,v1:number,r=.12)=>line(at(u0,v0),at(u1,v1),r)
  run(from,-depth,avenueDoor.from,-depth)
  run(avenueDoor.to,-depth,to,-depth)
  run(from,0,from,-depth)
  run(to,0,to,-depth)
  for(const [u,v] of pintaTables)run(u-.95,v,u+.95,v,.82)
  run(stair.u,-stair.width/2,stair.u,-stair.depth+stair.width/2,stair.width/2)
  run(plazaBoard[0]-.47,plazaBoard[1],plazaBoard[0]+.47,plazaBoard[1],.32)
  line(fountain,fountain,fountainRadius+.12)
}
