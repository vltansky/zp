import type {Point,Road} from './types.ts'

// OSM has separate ways for the footpath and upper tracks. Only the road
// owns the physical deck. Span lengths are historical, offsets are estimates.
const profiles=[
  {id:31099264,ways:[553319425],first:62,span:205,count:1,centre:-2.65,half:10,curb:6.85},
  {id:57016216,ways:[28655485,782623318],first:47,span:140,count:4,centre:0,half:5.74,curb:3.51},
  {id:29499474,ways:[29499427,782612208],first:54,span:228,count:1,centre:0,half:5.74,curb:3.36},
]
type Profile=typeof profiles[number]
export type XYZ=[number,number,number]
type Segment={a:Point;u:number;v:number;start:number;len:number;end:number}
export class RiverBridge{
  length=0
  segments:Segment[]=[]
  profile:Profile
  ends:Point
  road:Road
  steel:boolean
  tracks:Road[]
  constructor(p:Profile,road:Road,ends:Point,tracks:Road[]){
    this.road=road;this.profile=p;this.ends=ends;this.steel=road.id===31099264;this.tracks=tracks
    for(let i=1;i<road.p.length;i++){
      const a=road.p[i-1],b=road.p[i],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz)
      if(len<.01)continue
      this.segments.push({a,u:dx/len,v:dz/len,len,start:this.length,end:this.length+len})
      this.length+=len
    }
  }
  top(s:number){return this.ends[0]+(this.ends[1]-this.ends[0])*s/this.length+.15}
  offset(s:number){
    // The island approach is centred on its four-lane street. Ease the
    // displaced sidewalk survey back to the road axis before the joint.
    return this.profile.centre*Math.max(0,Math.min(1,s/29,(this.length-s)/25))
  }
  pos(s:number,t:number,h=0):XYZ{
    const i=this.segments.findIndex(l=>s<=l.end),last=this.segments.length-1
    const e=this.segments[i<0?last:i],d=s-e.start,k=t+this.offset(s)
    // Intersect the two offset lines at each bend. The inner pavement and
    // outer rail must meet across the corner even on different segment lengths.
    const shift=(o:Segment)=>o?(e.v*o.u-e.u*o.v)/(1+e.u*o.u+e.v*o.v):0
    const a=shift(this.segments[i-1]),b=shift(this.segments[i+1])
    const along=d+k*(a+(b-a)*d/e.len)
    return [e.a[0]+along*e.u-k*e.v,this.top(s)+h,e.a[1]+along*e.v+k*e.u]
  }
  locate(x:number,z:number){
    let best=Infinity,s=0,t=0
    for(const e of this.segments){
      const dx=x-e.a[0],dz=z-e.a[1],a=dx*e.u+dz*e.v,b=dz*e.u-dx*e.v
      const d=b*b+Math.max(-a,0,a-e.len)**2
      if(d<best){best=d;s=e.start+a;t=b-this.offset(s)}
    }
    return {s,t}
  }
  floor(x:number,z:number){
    const {s,t}=this.locate(x,z)
    if(s<0||s>this.length||Math.abs(t)>this.profile.half)return
    return this.top(s)+(Math.abs(t)>this.profile.curb?.145:0)
  }
  blocked(x:number,z:number,r:number,driving=false){
    const {half,curb,span,first,count}=this.profile,{s,t}=this.locate(x,z),side=Math.abs(t)
    if(s<0||s>this.length||side>half+r)return false
    if(driving&&side>curb-r||side>=half-.1-r)return true
    if(this.steel){
      const light=6+Math.round((s-6)/16)*16
      return light>0&&light<this.length&&Math.abs(side-curb-.68)<r+.16&&Math.abs(s-light)<r+.16
    }
    // The paired portals are wider than the regular uprights. The walkway
    // runs outside the uprights, leaving the carriageway clear underneath.
    const bay=span/(span===140?12:20)
    const k=Math.round((s-first)/span)
    const portal=k>=0&&k<=count&&Math.abs(s-first-k*span)<2.12+r
    return Math.abs(side-3.98)<(portal?.54:.34)+r&&
      (portal||Math.abs(s-first-Math.round((s-first)/bay)*bay)<.39+r)
  }
}

export function indexBridges(bridges:Map<Road,Point>){
  const byId=new Map([...bridges.keys()].map(r=>[r.id,r]))
  const runs=new Map<number,RiverBridge>()
  for(const p of profiles){
    const road=byId.get(p.id)
    if(!road)continue
    const others=p.ways.map(id=>byId.get(id)).filter((r):r is Road=>!!r)
    const run=new RiverBridge(p,road,bridges.get(road)!,others.filter(r=>r.type==='rail'))
    runs.set(p.id,run)
    for(const other of others)runs.set(other.id,run)
  }
  return runs
}

type Elevation=(x:number,z:number)=>number

// Flatten the six cross-sections at the existing road anchors. Blend back
// into the DEM outside the deck. Both terrain workers use this same function.
export function bridgeApproaches(roads:Road[],ground:Elevation):Elevation{
  const patches=profiles.flatMap(p=>{
    const r=roads.find(o=>o.id===p.id&&o.bridge)
    if(!r)return []
    const last=r.p.length-1
    return [0,last].map(i=>{
      const [x,z]=r.p[i],[a,b]=r.p[i===0?1:last-1],d=Math.hypot(a-x,b-z)
      const u=(a-x)/d,v=(b-z)/d
      // Estimate a ramp to the dry bank eight 4 m terrain cells inland.
      // Fading directly to the steep DEM doubles the local slope at the seam.
      return {x,z,u,v,y:ground(x,z)+.087,bank:ground(x-u*32,z-v*32),half:p.half}
    })
  })
  return (x,z)=>{
    const base=ground(x,z)
    if(x> -1500)return base
    for(const e of patches){
      const dx=x-e.x,dz=z-e.z
      if(Math.abs(dx)>48||Math.abs(dz)>48)continue
      const along=dx*e.u+dz*e.v,across=Math.abs(dx*e.v-dz*e.u)
      const a=Math.max(0,along-4,across-e.half-3,-along-32)
      if(a>=10)continue
      const t=a/10
      const ramp=Math.min(1,Math.max(0,(-along-3)/29))
      const y=e.y+(e.bank-e.y)*ramp
      return y+(base-y)*t*t*(3-2*t)
    }
    return base
  }
}

// OSM splits the DniproHES carriageway over the channel. Its shared DEM
// sample is below the reservoir. Estimate one continuous grade between
// the two dry banks before the mesh and vehicle samplers read the ends.
export function joinHydroDeck(bridges:Map<Road,Point>){
  const roads=[...bridges.keys()]
  const a=roads.find(r=>r.id===810577360),b=roads.find(r=>r.id===368431594)
  if(!a||!b)return
  const length=(r:Road)=>r.p.reduce((s,[x,z],i)=>i?s+Math.hypot(x-r.p[i-1][0],z-r.p[i-1][1]):s,0)
  const l=length(a),r=length(b),first=bridges.get(a)!,last=bridges.get(b)!
  first[1]=last[0]=first[0]+(last[1]-first[0])*l/(l+r)
}
