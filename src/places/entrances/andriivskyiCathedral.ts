import type {Building,Elevation,Point} from '../../types.ts'
import type {Staircase} from '../../entrances.ts'
import type {EntrancePlace} from '../place.ts'

export const cathedralId=163207054
export const bellTowerId=1159883186

/** One level floor for the whole church, just clear of the highest ground at its walls. */
export const cathedralFloor=(p:readonly Point[],height:Elevation)=>Math.max(...p.map(q=>height(...q)))+.12

// Door axes on the OSM walls. The treads outside the west portico and the west
// transept door are photographed; the fence and shrubs hide the foot of the
// others, so their flights only carry the same floor down to the local ground.
const doors:readonly {at:Point;width:number;landing:number;count:number}[]=[
  {at:[6618.7,2640.9],width:6.6,landing:.9,count:3},
  {at:[6646.1,2662.0],width:6.6,landing:.9,count:8},
  {at:[6653.5,2629.7],width:6.6,landing:.9,count:1},
  {at:[6631.4,2652.8],width:3.2,landing:.8,count:6},
  {at:[6635.0,2634.9],width:3.2,landing:.8,count:1},
  {at:[6637.9,2657.2],width:2.4,landing:.9,count:6}
]

/** The nearest wall to each door, so a reordered outline keeps its steps. */
export const cathedralStairs=({p}:Building):Staircase[]=>doors.map(({at,width,landing,count})=>{
  let edge=0,center=.5,best=Infinity
  for(const [i,b] of p.entries()){
    const a=p[(i+1)%p.length],dx=b[0]-a[0],dz=b[1]-a[1]
    const k=Math.max(0,Math.min(1,((at[0]-a[0])*dx+(at[1]-a[1])*dz)/(dx*dx+dz*dz)))
    const d=Math.hypot(a[0]+dx*k-at[0],a[1]+dz*k-at[1])
    if(d<best){best=d;edge=i;center=k}
  }
  return {edge,center,width,landing,count,rise:0,flare:0,floor:(_x,_z,_u,_v,height)=>cathedralFloor(p,height)}
})

export const place:EntrancePlace={name:'andriivskyi-cathedral',
  approaches:[[cathedralId,(b,push)=>{
    for(const stair of cathedralStairs(b))push(stair.edge,stair)
    return true
  }]]
}
