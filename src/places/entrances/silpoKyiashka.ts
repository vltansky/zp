import {silpoId} from '../../kyiashkaPlaza.ts'
import type {Staircase} from '../../entrances.ts'
import type {EntrancePlace} from '../place.ts'

// Both doors are on the plaza side. The 2016 panorama shows the wide yellow
// frame 4.4 m from the street corner and the second one near the far end.
const length=55.62
export const silpoDoors:Staircase[]=[
  {edge:2,center:1-4.4/length,width:7,landing:1.5,count:4,rise:0},
  {edge:2,center:4.6/length,width:4.2,landing:1.2,count:2,rise:0},
]
export const place:EntrancePlace={name:'silpo-kyiashka',toeAligned:[silpoId],
  approaches:[[silpoId,(_,push)=>{
    for(const door of silpoDoors)push(door.edge,door)
    return true
  }]]}
