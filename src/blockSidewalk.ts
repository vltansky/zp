import {courtDrive} from './courtPlan.ts'
import type {Band} from './pavement.ts'
import type {Point,Road} from './types.ts'

export const unlined=new Set([courtDrive.id,31960621,36577543])

// Both the terrain paint and pedestrian graph must follow the same corners.
// Offsetting individual edges leaves gaps at the joins.
export function blockSidewalk(r:Road,dir:number){
  const path=r.p.map(([ax,az],j):Point=>{
    const [bx,bz]=r.p[Math.min(j+1,r.p.length-1)],[cx,cz]=r.p[Math.max(0,j-1)]
    const k=dir*(r.w/2+1.12)/(Math.hypot(bx-cx,bz-cz)||1)
    return [ax+(bz-cz)*k,az-(bx-cx)*k]
  })
  // At №79 the wall of 164673209 passes 1.36–1.10 m from the asphalt.
  // Follow the middle of that gap, tapering back outside the two corners.
  // The distances below are local to the surveyed 229 m segment.
  if(r.id===36577543&&dir===1&&r.w===7){
    const i=r.p.findIndex(([x,z])=>x===-764.67&&z===619.81)
    if(i>=0&&r.p[i+1]?.[0]===-908.53&&r.p[i+1][1]===798.49){
      const [x,z]=r.p[i],[u,v]=r.p[i+1],len=Math.hypot(u-x,v-z)
      const at=(s:number,gap:number):Point=>[
        x+((u-x)*s+(v-z)*(r.w/2+gap))/len,
        z+((v-z)*s-(u-x)*(r.w/2+gap))/len
      ]
      path.splice(i+1,0,at(156,1.12),at(159,.68),at(167,.56),at(170,1.12))
    }
  }
  return path
}

// Shared by street furniture and planting. Keep the short courtyard drive
// out of the public pedestrian graph, as in footPaths().
const bands=new WeakMap<Road,Band[]>()
const empty:Band[]=[]
export function blockBands(road:Road){
  if(!unlined.has(road.id)||road.w<=5)return empty
  const known=bands.get(road)
  if(known)return known
  const list=[-1,1].flatMap(side=>{
    const path=blockSidewalk(road,side)
    return path.slice(1).map((b,i)=>({a:path[i],b,width:1.56,ink:'#0a00a7'}))
  })
  bands.set(road,list)
  return list
}
