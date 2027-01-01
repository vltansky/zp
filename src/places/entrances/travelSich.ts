import type {EntrancePlace,Solid} from '../place.ts'
import {tread} from '../../stairDimensions.ts'

export const house=163553733,bay={depth:1.56,width:12.6}
export const stair={edge:0,center:.22,width:3.24,landing:3,count:6,rise:0,flare:0}
export const beds:Solid[]=[-1,1].map(s=>[s*3.96,4.51,4.1,1.54])
const start=bay.depth,end=stair.landing+(stair.count-1)*tread

export const place:EntrancePlace={name:'travel-sich',toeAligned:[house],approaches:[[house,(_,push)=>{
  push(stair.edge,stair,[
    [0,start/2,bay.width,start],...beds,
    [-stair.width/2,(start+end)/2,.065,end-start],
    [stair.width/2,(start+end)/2,.065,end-start]
  ])
  return true
}]]}
