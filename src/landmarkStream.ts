import type {Point} from './types.ts'

type Bounds=[left:number,top:number,right:number,bottom:number]
export interface LandmarkWork {
  bounds:Bounds
  build?:()=>Generator<void>|void
  /** Optional async loader started only when the camera enters reach.
   * Resolves to replacement works (for a lazy district chunk) or void
   * (when `build` becomes ready to run). */
  load?:()=>Promise<LandmarkWork[]|void>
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
  private loading=new Map<LandmarkWork,'pending'|'ready'|'failed'>()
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

  private step(work:LandmarkWork,distance:number):'done'|'more'|'pending'{
    if(work.load){
      const state=this.loading.get(work)
      if(!state){
        this.loading.set(work,'pending')
        void work.load().then(expanded=>{
          if(!this.remaining.has(work))return
          if(Array.isArray(expanded)){
            this.remaining.delete(work)
            this.loading.delete(work)
            for(const child of expanded)this.remaining.add(child)
          }else this.loading.set(work,'ready')
        },error=>{
          console.error('landmark chunk',error)
          this.loading.set(work,'failed')
          this.remaining.delete(work)
        })
        return 'pending'
      }
      if(state==='pending')return 'pending'
      if(state==='failed'){
        this.remaining.delete(work)
        this.loading.delete(work)
        return 'done'
      }
    }
    let iterator=this.steps.get(work)
    if(!iterator){
      iterator=work.build?.()??undefined
      if(iterator)this.steps.set(work,iterator)
    }
    if(iterator&&!iterator.next().done)return 'more'
    this.steps.delete(work)
    this.loading.delete(work)
    this.remaining.delete(work)
    this.revision++
    if(distance<=shadowRange)this.casters++
    return 'done'
  }

  // Whether everything within r of a point has been built.
  settled(x:number,z:number,r:number){
    for(const {bounds:[l,t,right,b]} of this.remaining)
      if(x>l-r&&x<right+r&&z>t-r&&z<b+r)return false
    return true
  }
  *prepare(x:number,z:number,reach:number){
    for(const {work,distance} of this.near(x,z,reach)){
      while(this.remaining.has(work)){
        // Async chunk loaders cannot settle inside a synchronous finish() loop;
        // start the fetch now and let load() build them once resolved.
        if(this.step(work,distance)==='pending')break
        yield
      }
    }
  }

  load(x:number,z:number,reach:number,budget:number,prefetch=0){
    const queue=this.near(x,z,reach+prefetch)
    const end=performance.now()+budget,paced=Number.isFinite(budget)
    let next=0,waiting=false
    while(next<queue.length){
      const status=this.step(queue[next].work,queue[next].distance)
      if(status==='done'){
        next++
        // Mount at most one landmark per budgeted frame so GPU buffer uploads
        // and first-draw Metal PSO compiles do not stack into one flush spike.
        if(paced)break
      }else if(status==='pending'){
        if(queue[next].distance<=reach)waiting=true
        next++
      }
      if(performance.now()>=end)break
    }
    return !waiting&&(next===queue.length||queue[next].distance>reach)
  }
}
