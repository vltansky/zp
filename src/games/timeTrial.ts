import {courses,gates} from './race.ts'

export const loop=gates({...courses[0],laps:1})
export const length=loop.at(-1)!.distance
// Use the existing arches closest to one and two thirds of the actual course.
const sectorGates=[1,2].map(n=>loop.reduce((a,b)=>
  Math.abs(b.distance-length*n/3)<Math.abs(a.distance-length*n/3)?b:a))
const key='zp-myru-lap-v1'
export type Sample={t:number;d:number;x:number;z:number;yaw:number}
type Pose=Pick<Sample,'x'|'z'|'yaw'>
export const grid={x:loop[0].a,z:loop[0].b,yaw:loop[0].yaw}
// A bump costs this many seconds on top of the speed it took.
export const bump=2
const initial=()=>({...grid,t:0,d:0})

function valid(data:unknown):data is Sample[]{
  if(!Array.isArray(data)||data.length<2||data.length>7250)return false
  let t=-1,d=0
  for(const p of data){
    if(!p||![p.x,p.z,p.yaw,p.t,p.d].every(Number.isFinite)||p.t<=t||p.d<d||
      p.t>360||Math.hypot(p.x-grid.x,p.z-grid.z)>500)return false
    t=p.t;d=p.d
  }
  return data[0].t===0&&data[0].d===0&&d===length
}

// A blocked or full store still allows retries against this session's best.
export class Records{
  best?:Sample[]
  saved=true
  private storage?:Storage
  constructor(storage=()=>localStorage){
    try{
      this.storage=storage()
      const data=JSON.parse(this.storage.getItem(key)??'null')
      if(valid(data))this.best=data
    }catch{this.saved=false}
  }
  save(samples:Sample[]){
    if(!valid(samples)||this.best&&this.best.at(-1)!.t<=samples.at(-1)!.t)return false
    this.best=samples
    try{this.storage?.setItem(key,JSON.stringify(samples));this.saved=!!this.storage}catch{this.saved=false}
    return true
  }
}

// The same recording is indexed two ways. Draw the car at the current
// time, but compare splits at the same distance along the course.
export function sampleAt(samples:Sample[],axis:'t'|'d',value:number){
  let lo=0,hi=samples.length-1
  while(hi-lo>1){
    const mid=(lo+hi)>>1
    if(samples[mid][axis]<value)lo=mid
    else hi=mid
  }
  const a=samples[lo],b=samples[hi],span=b[axis]-a[axis]
  const k=span?Math.max(0,Math.min(1,(value-a[axis])/span)):0
  const angle=b.yaw-a.yaw
  return {t:a.t+k*(b.t-a.t),x:a.x+k*(b.x-a.x),z:a.z+k*(b.z-a.z),
    yaw:a.yaw+k*Math.atan2(Math.sin(angle),Math.cos(angle))}
}

export class Lap{
  samples=[initial()]
  elapsed=0
  distance=0
  passed=0
  readonly splits:number[]=[]
  /** Why the lap can't count. A bump or a wide corner never ends it. */
  invalid:''|'car'|'jump'|'limit'=''
  hits=0
  /** Seconds in a row spent off the track. */
  astray=0
  private lost=false
  private hitAt=-Infinity
  delta?:number
  private last:Pose=grid
  get gate(){return loop[this.passed]}
  get penalty(){return this.hits*bump}
  /** Too long or too far off the track: the car goes back to it. */
  get stranded(){return this.lost||this.astray>4}
  // One crash can report several contacts, so they count as one.
  hit(){
    if(!this.elapsed||!this.gate||this.elapsed-this.hitAt<1.5)return false
    this.hits++
    // The pause goes into the recording too, so the shadow waits out its own bump.
    this.hitAt=this.elapsed+=bump
    this.samples.push({t:this.elapsed,d:this.distance,x:this.last.x,z:this.last.z,yaw:this.last.yaw})
    return true
  }
  /** Where a stranded car returns: as far as it got, with room to brake for the next gate. */
  rejoin(free:(pose:Pose)=>boolean):Pose{
    const g=this.gate??loop.at(-1)!
    for(let at=Math.max(0,Math.min(g.len-25,this.distance-g.distance+g.len));at>0;at-=5){
      const pose={x:g.a+g.u*at,z:g.b+g.v*at,yaw:g.yaw}
      if(free(pose))return pose
    }
    return {x:g.a,z:g.b,yaw:g.yaw}
  }
  resume(pose:Pose){
    this.last={x:pose.x,z:pose.z,yaw:pose.yaw}
    this.astray=0;this.lost=false
  }
  step(dt:number,pose:Pose,best?:Sample[]){
    const g=this.gate
    if(!g||dt<=0)return
    const {x,z,yaw}=pose,dx=x-this.last.x,dz=z-this.last.z
    const along=(x-g.a)*g.u+(z-g.b)*g.v
    const side=Math.abs((x-g.a)*g.v-(z-g.b)*g.u)
    const forward=dx*g.u+dz*g.v
    // A bisector across the intersection allows a normal racing line.
    // A straight gate, including the finish, requires crossing its plane.
    const a=g.yaw+g.turn/2,u=Math.sin(a),v=-Math.cos(a)
    const before=(this.last.x-g.x)*u+(this.last.z-g.z)*v
    const after=(x-g.x)*u+(z-g.z)*v
    const crossed=before<=0&&after>=0&&after>before&&Math.hypot(x-g.x,z-g.z)<9
    if(Math.hypot(dx,dz)>dt*58+1)this.invalid='jump'
    if(crossed){
      this.passed++
      if(g===sectorGates[this.splits.length]&&!this.invalid)this.splits.push(this.elapsed+dt*(-before/(after-before)))
    }
    // A corner taken wide can still be driven back. Every gate stays compulsory.
    const wide=Math.max(side-11,-12-along,along-g.len-12)
    this.astray=crossed||wide<=0?0:this.astray+dt
    this.lost=!crossed&&wide>25
    const fraction=this.gate?1:-before/(after-before)
    this.elapsed+=dt*fraction
    const projected=g.distance-g.len+Math.max(0,Math.min(g.len,along))
    this.distance=Math.max(this.distance,crossed?g.distance:Math.min(g.distance-.001,projected))
    this.delta=best&&!this.invalid&&side<9&&forward>=0&&projected>=this.distance-1
      ?this.elapsed-sampleAt(best,'d',this.distance).t:undefined
    if(this.elapsed>=360)this.invalid='limit'
    if(!this.invalid&&(crossed||this.elapsed-this.samples.at(-1)!.t>=.04999)){
      this.samples.push({t:this.elapsed,d:this.distance,x:this.last.x+dx*fraction,z:this.last.z+dz*fraction,yaw})
    }
    this.last={x,z,yaw}
  }
}
