import {distance,isDrive,nearest,type Edge,type World} from './geography.ts'

/** Leaves reach this part of a crown's nominal width on each side of the stem. */
const leafReach=.37
/** How far leaves may hang over a carriageway, short of the trolley wires. */
const overRoad=2.4
const steps=[1.42,1.3,1.18,1.08]

// Width of a kerbside crown that closes the row where there is room. It never
// grows into a wall, a balcony or the middle of a carriageway, and never shrinks.
export function openCrown(w:Pick<World,'wall'>,edges:readonly Edge[],x:number,z:number,width:number){
  const kerb=Math.min(Infinity,...edges.filter(e=>isDrive(e.r)).map(e=>distance([x,z],nearest(x,z,e.a,e.b))-e.r.w/2))
  for(const step of steps){
    const reach=width*step*leafReach
    // A balcony or a sill stands up to 1.2 m proud of the wall.
    if(reach<=kerb+overRoad&&!w.wall(x,z,reach+1.2,undefined,false,undefined,false))return width*step
  }
  return width
}
