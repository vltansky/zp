import {distance,inArea,nearest} from './geography.ts'
import {branchSite,type Stem} from './woodland.ts'
import type {Area,Point,Road} from './types.ts'

type Segment={a:Point;b:Point;r:Road}
const hard=new Set(['parking','pitch','sand','pedestrian','square','playground','water','flowerbed'])

// The forest flag marks the dense riparian survey. The coarser city
// samples may support low shrubs only in public green space.
export function gardenPeak(x:number,z:number,areas:Area[],edges:Segment[]){
  const garden=areas.some(a=>a.type==='park'&&inArea(x,z,a))
  if(!garden&&!edges.some(({r,a,b})=>r.type==='pedestrian'&&/бульвар|алея/iu.test(r.name??'')&&
    distance([x,z],nearest(x,z,a,b))<=r.w/2+10))return false
  return !areas.some(a=>hard.has(a.type)&&inArea(x,z,a))
}


// The coarse grid describes crown tops, not roots. Outside public gardens
// require an existing tree on the same page so no branch outlives its trunk.
export function yardBranch(x:number,z:number,h:number,areas:Area[],stems:Stem[],avenue:Stem[]){
  if(h<7)return null
  const point=branchSite(x,z,h,stems,avenue)
  if(!point||areas.some(a=>hard.has(a.type)&&(inArea(x,z,a)||inArea(...point,a))))return null
  return point
}
