import {distance,inArea,nearest} from './geography.ts'
import type {Area,Point,Road} from './types.ts'

type Segment={a:Point;b:Point;r:Road}
const hard=new Set(['parking','pitch','sand','pedestrian','square','playground','water','flowerbed'])

// The forest flag marks the dense riparian survey. The coarser city
// samples also measure foliage, but only use them in public green space.
export function gardenPeak(x:number,z:number,areas:Area[],edges:Segment[]){
  const garden=areas.some(a=>a.type==='park'&&inArea(x,z,a))
  if(!garden&&!edges.some(({r,a,b})=>r.type==='pedestrian'&&/бульвар|алея/iu.test(r.name??'')&&
    distance([x,z],nearest(x,z,a,b))<=r.w/2+10))return false
  return !areas.some(a=>hard.has(a.type)&&inArea(x,z,a))
}
