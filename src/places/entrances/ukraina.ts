import type {World} from '../../geography.ts'
import {riser,tread} from '../../stairDimensions.ts'
import type {Elevation,Point} from '../../types.ts'
import type {EntrancePlace,Solid} from '../place.ts'

// Jobs Cafe, floor 1 bays 16 and 51. The short return faces the Silpo
// court. The terrace runs along the next wall, clear of rack n3843488663.
export const ukrainaId=60908531
export const midaStair={edge:6,center:.5,width:6.4,landing:1,count:4,rise:0,flare:0}
export const center=7.6,half=7.2,front=3.65,opening=1.2,steps=6,row=1.8
export const tables=[-5.35,-2.55,2.55,5.35]
export function level(x:number,z:number,u:number,v:number,height:Elevation){
  const toe=front+steps*tread
  return height(x-v*toe,z+u*toe)+steps*riser
}

export const place:EntrancePlace={name:'ukraina',approaches:[[ukrainaId,({p},push)=>{
  push(midaStair.edge,midaStair)
  // Original ring runs opposite to the render face, from the last point to p[0].
  const edge=p.length-1
  const length=Math.hypot(p[edge][0]-p[0][0],p[edge][1]-p[0][1])
  const deck={edge,center:center/length,width:2*half,landing:front,count:0,rise:0,floor:level}
  const solids:Solid[]=tables.map(x=>[x,row,1.86,.83])
  for(const s of [-1,1]){
    solids.push([s*half,front/2,.14,front],[s*(half+opening)/2,front,half-opening,.14],
      [s*opening,front+steps*tread/2,.12,steps*tread])
  }
  push(edge,deck,solids)
  push(edge,{...deck,width:2*opening,count:steps,flare:0})
  return false
}]]}

export function jobsTables(world:World){
  const deck=world.approaches.find(a=>a.buildingId===ukrainaId&&a.steps?.width===half*2)
  if(!deck)return []
  const {x,z,u,v,floor}=deck
  return tables.map(a=>({
    p:[x+a*u-row*v,z+a*v+row*u] as Point,angle:Math.atan2(v,u),floor,venue:'Jobs Cafe'
  }))
}
