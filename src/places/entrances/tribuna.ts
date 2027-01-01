import type {World} from '../../geography.ts'
import {riser,tread} from '../../stairDimensions.ts'
import type {Elevation} from '../../types.ts'
import type {EntrancePlace,Solid} from '../place.ts'

// Frame 72, September 2015. From the NW corner of the avenue face.
// The 2016 panorama locates the open white parasol near the SE end.
export const tribuna=164041875,centre=36.6,front=5.8,half=2.4,opening=.71
export const tables=[-1.35,1.35],row=3.75
export function level(x:number,z:number,u:number,v:number,height:Elevation){
  return height(x-v*(front+3*tread),z+u*(front+3*tread))+3*riser
}

export const place:EntrancePlace={name:'tribuna',approaches:[[tribuna,({p},push)=>{
  const length=Math.hypot(p[3][0]-p[0][0],p[3][1]-p[0][1])
  const deck={edge:3,center:centre/length,width:half*2,landing:front,count:0,rise:0,floor:level}
  const solids:Solid[]=[[0,.68,half*2,1.36]]
  for(const x of tables){
    const side=Math.sign(x)
    solids.push([side*half,front/2,.13,front],[side*(half+opening)/2,front,half-opening,.15],
      [x,row,1.86,.79])
  }
  // Two support widths. Only the central gap extends down to the pavement.
  push(3,deck,solids)
  push(3,{...deck,width:opening*2,count:3,flare:0})
  return true
}]]}

// Keep the chairs on the same horizontal surface as the visible tables.
export function deckTables(world:World){
  const deck=world.approaches.find(a=>a.buildingId===tribuna)
  if(!deck)return []
  const {x,z,u,v,floor}=deck
  return tables.map(offset=>({
    p:[x+u*offset-v*row,z+v*offset+u*row] as [number,number],
    angle:Math.atan2(v,u),floor,venue:'TRIBUNA'
  }))
}
