import type {Point} from './types.ts'

type Bounds=[left:number,top:number,right:number,bottom:number]
export interface LandmarkWork {
  bounds:Bounds
  build:()=>Generator<void>|void
}

export function landmarkBounds(points:Point[],margin:number):Bounds{
  let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity
  for(const [x,z] of points){left=Math.min(left,x);top=Math.min(top,z);right=Math.max(right,x);bottom=Math.max(bottom,z)}
  return [left-margin,top-margin,right+margin,bottom+margin]
}

// The overhead map draws shadows up to 1050 m from its focus along each axis.
// A site farther away joins the sun maps when the camera comes closer.
const shadowRange=1600

export class LandmarkStream {
  revision=0
  /** Counts only landmarks close enough to throw a shadow on the picture. */
  casters=0
  private steps=new Map<LandmarkWork,Generator<void>>()
  private remaining:Set<LandmarkWork>
  constructor(work:LandmarkWork[]){this.remaining=new Set(work)}

  private near(x:number,z:number,reach:number){
    const pending:{work:LandmarkWork;distance:number}[]=[]
    for(const work of this.remaining){
      const [l,t,r,b]=work.bounds
      const distance=Math.hypot(Math.max(l-x,0,x-r),Math.max(t-z,0,z-b))
      if(distance<=reach)pending.push({work,distance})
    }
    return pending.sort((a,b)=>a.distance-b.distance)
  }

  private step(work:LandmarkWork,distance:number){
    let iterator=this.steps.get(work)
    if(!iterator){
      iterator=work.build()??undefined
      if(iterator)this.steps.set(work,iterator)
    }
    if(iterator&&!iterator.next().done)return false
    this.steps.delete(work)
    this.remaining.delete(work)
    this.revision++
    if(distance<=shadowRange)this.casters++
    return true
  }

  *prepare(x:number,z:number,reach:number){
    for(const {work,distance} of this.near(x,z,reach)){
      while(this.remaining.has(work)){this.step(work,distance);yield}
    }
  }

  load(x:number,z:number,reach:number,budget:number,prefetch=0){
    const queue=this.near(x,z,reach+prefetch)
    const end=performance.now()+budget,paced=Number.isFinite(budget)
    let next=0
    while(next<queue.length){
      if(this.step(queue[next].work,queue[next].distance)){
        next++
        // Mount at most one landmark per budgeted frame so GPU buffer uploads
        // and first-draw Metal PSO compiles do not stack into one flush spike.
        if(paced)break
      }
      if(performance.now()>=end)break
    }
    return next===queue.length||queue[next].distance>reach
  }
}
