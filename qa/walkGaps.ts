import {forecourt} from '../src/culturePlan.ts'
import {frontCourt} from '../src/civicPlan.ts'
import {restaurantCourt} from '../src/restaurantCourt.ts'
import {inArea} from '../src/geography.ts'
import type {Area,Point} from '../src/types.ts'

type Gap={start:Point;middle:Point;length:number;entrance:boolean}

// Four-metre intervals straddle bends without restarting at every vertex.
// Only count complete intervals. Short remainders cannot extend a gap.
export function walkGaps(path:Point[],empty:(p:Point)=>boolean){
  const gaps:Gap[]=[]
  let samples:Point[]=[],offset=2
  function flush(){
    if(samples.length>=6){
      const mid=Math.floor((samples.length-1)/2)
      const a=samples[mid],b=samples[samples.length-1-mid]
      // A protected apron can cross just one end. Keep the complete gap
      // for inspection without recommending furniture across the doors.
      const entrance=samples.some(([x,z])=>forecourt(x,z)||frontCourt(x,z)||restaurantCourt(x,z))
      gaps.push({entrance,start:samples[0],middle:[(a[0]+b[0])/2,(a[1]+b[1])/2],length:samples.length*4})
    }
    samples=[]
  }
  for(let i=1;i<path.length;i++){
    const [x,z]=path[i-1],dx=path[i][0]-x,dz=path[i][1]-z
    const length=Math.hypot(dx,dz)
    if(!length)continue
    while(offset<=length){
      const p:Point=[x+dx*offset/length,z+dz*offset/length]
      if(empty(p))samples.push(p)
      else flush()
      offset+=4
    }
    offset-=length
  }
  if(offset>2)samples.pop()
  flush()
  return gaps
}

// Preserve every candidate. A wide mapped apron can contain a tagged
// sidewalk, so use its surrounding surface before the centreline tag.
export function gapContext([x,z]:Point,footway:string|undefined,areas:Area[]){
  if(areas.some(a=>a.type==='pedestrian'&&!a.use&&
    [[0,0],[4,0],[-4,0],[0,4],[0,-4]].every(([u,v])=>inArea(x+u,z+v,a))))return 'apron'
  return footway==='sidewalk'?'sidewalk':'walk'
}

type Section={road:number;anchor:string;middle:Point;length:number}

// A shifted start on the same pavement is not another visit. Keep the
// 45 m separation across sweeps, even when the list is re-ranked.
export function nextGaps<T extends Section>(candidates:T[],history:Point[]){
  const selected:T[]=[]
  for(const row of candidates.toSorted((a,b)=>b.length-a.length||a.road-b.road)){
    const near=([x,z]:Point)=>Math.hypot(x-row.middle[0],z-row.middle[1])<45
    if(history.some(near))continue
    if(selected.some(s=>s.anchor===row.anchor||s.road===row.road||near(s.middle)))continue
    selected.push(row)
  }
  return selected
}
