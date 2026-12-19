import type {Batch} from './street.ts'
import type {World} from './geography.ts'
import type {Seat} from './types.ts'
import {dome} from './detailPlay.ts'
import {at,gardenTrees,gardenSeats,plazaBoard,yawU} from './pintaPlan.ts'

// These trees and seats are owned by the forecourt cell. The open paved
// frontage shown in 2016 does not get the old formal garden furniture.
export function pintaGarden(batch:Batch,w:World,lod:number,inside:(x:number,z:number)=>boolean,
  bench:(x:number,z:number,a:number,seat?:Seat)=>void,tree:(x:number,z:number,h:number,species:number,clearance?:number)=>void){
  for(const [u,v,h,species] of gardenTrees){
    const p=at(u,v)
    if(inside(...p))tree(...p,h,species,2.6)
  }
  const billboard=at(...plazaBoard)
  if(inside(...billboard)){
    const [x,z]=billboard,y=w.height(x,z)
    batch.block(x,y+1.35,z,1.13,2.7,.45,0x8b8880,yawU)
    batch.block(x,y+3.88,z,5.5,2.35,.19,0x6c7374,yawU)
    batch.block(x,y+3.85,z,5.32,2.14,.225,0x7198ae,yawU)
    batch.block(x,y+4.77,z,5.31,.32,.235,0x943d36,yawU)
  }
  if(lod>=2)return
  // The panorama shows red paver bands across the open paving. Stamp them
  // in short runs so they follow the slope without a new surface material.
  for(let v=-6;v<10;v++){
    const p=at(14.8,v+.5)
    if(inside(...p))batch.block(p[0],w.height(...p)+.016,p[1],1,.055,.26,0xa78977,yawU+Math.PI/2)
  }
  for(let u=15;u<36;u++){
    const p=at(u+.5,9.8)
    if(inside(...p))batch.block(p[0],w.height(...p)+.016,p[1],1,.055,.26,0xa78977,yawU)
  }
  for(const [u,v,r] of [[-6.8,-8.1,.41],[-5.4,-8.6,.52],[-2.7,-8.05,.28]]){
    const p=at(u,v)
    if(inside(...p))batch.block(p[0],w.height(...p)+r*.17,p[1],r*2,r,r*1.4,0x8a806a,yawU,dome)
  }
  for(const [u,v] of gardenSeats){
    const p=at(u,v)
    if(inside(...p)&&!w.wall(...p,.7))bench(...p,Math.atan2(.6342,-.7732),{backrest:true})
  }
}
