import type {City} from '../types.ts'
import type {Barrier,Disc,Height} from './plan.ts'
import {plan as belvederes} from './plans/belvederes.ts'
import {plan as horseTheatre} from './plans/horseTheatre.ts'
import {plan as museumGreen} from './plans/museumGreen.ts'
import {plan as sanctuaries} from './plans/sanctuaries.ts'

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
