import type {EntrancePlace,Solid} from '../place.ts'

export const zalk=228055325,edge=2
// Clockwise edge 3→2, centred on the square. Keep the five passages open.
export const axes=[-13,-7.8,-2.6,2.6,7.8,13],depth=3.35,plinth=24.5,stepWidth=4.6
export const place:EntrancePlace={name:'zalk',approaches:[[zalk,(_,push)=>{
  push(edge,undefined,[...axes.map((x):Solid=>[x,depth,1.58,1.58]),[0,plinth,stepWidth,stepWidth]])
  return true
}]]}
