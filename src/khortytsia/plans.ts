import type {City,Point} from '../types.ts'
import type {Barrier,Disc,Height} from './plan.ts'
import {cliff,lighthouse,mamay,oak,plan as belvederes,pysanka,ring,steppe} from './plans/belvederes.ts'
import {at as stairAt,legs as stairLegs} from './plans/belvederesStairs.ts'
import {hangar,inHangar,mill,plan as horseTheatre,yardRing} from './plans/horseTheatre.ts'
import {amulets,barrels,cannons,carts,courtBenches,flagstones,koloCross,lanterns,logSeats,millstones,plan as museumGreen,pots,stelae,trailBenches,vendorCart,woodpiles,anvil,type Prop} from './plans/museumGreen.ts'
import {plan as sanctuaries} from './plans/sanctuaries.ts'
import {settings as sanctuarySettings} from './plans/sanctuaryStones.ts'
import {ship as tryhlavShip} from './plans/tryhlav.ts'

export type IslandRegionId='belvederes-north'|'belvederes-south'|'belvederes-oak'|'horseTheatre'|'museumGreen'|'sanctuaries'
const propPoint=([x,z]:Prop):Point=>[x,z]
// Tight per-region bounds keep Khortytsia's 3D builder chunk unloaded at the
// starter courtyard (every box is >2.4 km away) while triggering on approach.
export const islandRegions:{id:IslandRegionId;points:Point[];margin:number}[]=[
  {id:'belvederes-north',points:[cliff.p,mamay.p,lighthouse.p],margin:21},
  {id:'belvederes-south',points:[ring.p,steppe.p,pysanka.a,pysanka.b,...stairLegs.flatMap(leg=>[stairAt(leg,0),stairAt(leg,leg.feet.at(-1)!)])],margin:17},
  {id:'belvederes-oak',points:[oak.p],margin:20},
  {id:'horseTheatre',points:[...yardRing,mill.p,inHangar(0,-10),inHangar(0,10),inHangar(hangar.length,-10),inHangar(hangar.length,10)],margin:12},
  {id:'museumGreen',points:[
    ...[...carts,...cannons,...barrels,...logSeats,...lanterns,millstones,pots,anvil,...woodpiles,vendorCart,...courtBenches,...amulets,koloCross,...stelae,...trailBenches].map(propPoint),
    ...flagstones
  ],margin:16},
  {id:'sanctuaries',points:[...sanctuarySettings.map(s=>s.centre),[tryhlavShip.x,tryhlavShip.z]],margin:18},
]

const plans=[belvederes,horseTheatre,museumGreen,sanctuaries]
const cleared=plans.flatMap(p=>p.clear??[]),paved=plans.flatMap(p=>p.paved??[])
const within=(discs:readonly Disc[],x:number,z:number)=>{
  for(const [u,v,r] of discs)if((x-u)**2+(z-v)**2<r*r)return true
  return false
}
// The island lies west and south of these lines. Most of the city leaves here.
const island=(x:number,z:number)=>x< -1700||z>2200
export const islandClear=(x:number,z:number)=>island(x,z)&&within(cleared,x,z)
export const islandPaved=(x:number,z:number)=>island(x,z)&&within(paved,x,z)

export function islandFloor(x:number,z:number,y:number,height:Height){
  if(!island(x,z))return y
  for(const plan of plans){
    const floor=plan.floor?.(x,z,height)
    if(floor!==undefined)return floor
  }
  return y
}

export function islandBarriers(city:City,line:Barrier){
  for(const plan of plans)plan.barriers?.(line,city)
}

export function paintIsland(g:CanvasRenderingContext2D,x:number,z:number,size:number){
  for(const plan of plans){
    if(!plan.paint||!plan.paved?.some(([u,v,r])=>u+r>x-1&&u-r<x+size+1&&v+r>z-1&&v-r<z+size+1))continue
    g.save();plan.paint(g);g.restore()
  }
}
