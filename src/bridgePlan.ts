import type {Point,Road} from './types.ts'

// Below this gap a deck is the actor's own floor, so a car on a ramp or a
// walker on its kerb keeps riding it. A street under a raised deck sits lower.
export const underDeck=2.5

// OSM has separate ways for the footpath and upper tracks. Only the road
// owns the physical deck. Span lengths are historical, offsets are estimates.
const archTaper={start:29,end:25}
const arch={id:31099264,ways:[553319425],first:62,span:205,count:1,centre:-2.65,half:10,curb:6.85}
const profiles=[
  arch,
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
  private minX=Infinity
  private maxX=-Infinity
  private minZ=Infinity
  private maxZ=-Infinity
  constructor(p:Profile,road:Road,ends:Point,tracks:Road[]){
    this.road=road;this.profile=p;this.ends=ends;this.steel=road.id===31099264;this.tracks=tracks
    const pad=p.half+Math.abs(p.centre)+2
    for(let i=0;i<road.p.length;i++){
      const [px,pz]=road.p[i]
      if(px-pad<this.minX)this.minX=px-pad
      if(px+pad>this.maxX)this.maxX=px+pad
      if(pz-pad<this.minZ)this.minZ=pz-pad
      if(pz+pad>this.maxZ)this.maxZ=pz+pad
    }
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
    return this.profile.centre*Math.max(0,Math.min(1,s/archTaper.start,(this.length-s)/archTaper.end))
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
  railTop(s:number){return this.top(Math.max(0,Math.min(this.length,s)))+7.54}
  // An actor on the bank under the span keeps the bank. Probes without a
  // height still get the deck.
  under(s:number,previous?:number){return previous!==undefined&&previous<this.top(s)-underDeck}
  floor(x:number,z:number,previous?:number){
    if(x<this.minX||x>this.maxX||z<this.minZ||z>this.maxZ)return
    const {s,t}=this.locate(x,z)
    if(s<0||s>this.length||Math.abs(t)>this.profile.half||this.under(s,previous))return
    if(this.tracks.length&&previous!==undefined&&previous>=this.railTop(s)-.45)return this.railTop(s)
    return this.top(s)+(Math.abs(t)>this.profile.curb?.145:0)
  }
  // What stops the chase camera on the street level of a two-level bridge: the
  // railway slab with its girders overhead and the rows of uprights. A row counts
  // as one wall, so the camera does not dart in and out at every upright.
  hides(x:number,z:number,y:number,from:number){
    if(!this.tracks.length)return false
    const {s,t}=this.locate(x,z),side=Math.abs(t)
    if(s<0||s>this.length||side>6.2)return false
    const h=y-this.top(s)
    if(h<0||h>7.54)return false
    return h>5.5||Math.abs(side-3.98)<.6&&Math.abs(from-3.98)>.6
  }
  blocked(x:number,z:number,r:number,driving=false,previous?:number){
    if(x+r<this.minX||x-r>this.maxX||z+r<this.minZ||z-r>this.maxZ)return false
    const {half,curb,span,first,count}=this.profile,{s,t}=this.locate(x,z),side=Math.abs(t)
    if(s<0||s>this.length||side>half+r)return false
    // Under the span only the piers reach the ground.
    if(this.under(s,previous)){
      const k=Math.max(0,Math.min(count,Math.round((s-first)/span)))
      return Math.abs(s-first-k*span)<2.12+r
    }
    // On the continuous upper slab only the catwalk railing bounds the
    // railway. Street kerbs and masonry uprights belong to the lower level.
    if(this.tracks.length&&previous!==undefined&&previous>=this.railTop(s)-.45)return side>=5.84-.04-r
    if(driving&&side>curb-r||side>=half-.1-r)return true
    if(this.steel){
      const light=archLamps.first+Math.round((s-archLamps.first)/archLamps.step)*archLamps.step
      return light>0&&light<this.length&&Math.abs(side-half+archLamps.inset)<r+.16&&Math.abs(s-light)<r+.16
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

export const trimmedWalk=new WeakMap<Road,number>()

// The mapped Arch Bridge sidewalk starts 19 m past the abutment, outside
// the rail. Its asphalt approach continues onto the bank under the deck.
// Match the modelled walk to the deck bends and both ends of the offset
// taper. Leave the source points and the onward island path intact.
export function alignArchWalk(roads:Road[]){
  const span=roads.find(r=>r.id===arch.id)
  if(!span)return
  const i=roads.findIndex(r=>r.id===arch.ways[0]),j=roads.findIndex(r=>r.id===426007142)
  if(i<0||j<0)return
  const walk=roads[i],approach=roads[j]
  const [x,z]=walk.p[0]
  if(approach.p[0][0]!==x||approach.p[0][1]!==z)return
  const [u,v]=approach.p[1]
  const length=Math.hypot(u-x,v-z)
  if(length<40)return
  const deck=new RiverBridge(arch,span,[0,0],[])
  const t=-(arch.curb+arch.half)/2
  const stations=[0,archTaper.start,...deck.segments.slice(1).map(e=>e.start),deck.length-archTaper.end,deck.length]
  const p=stations.reverse().map((s):Point=>{
    const [a,,b]=deck.pos(s,t)
    return [a,b]
  })
  p.push(span.p[0])
  roads[i]={...walk,p}
  // Return to the surveyed path within 12 m of the abutment. Measure the
  // cut so that fittings farther down the island keep their stations.
  const reach=Math.hypot(p[0][0]-x,p[0][1]-z)+12
  const knot:Point=[x+(u-x)*reach/length,z+(v-z)*reach/length]
  const link={...approach,p:[p[0],knot,...approach.p.slice(1)]}
  trimmedWalk.set(link,reach-Math.hypot(knot[0]-p[0][0],knot[1]-p[0][1]))
  roads[j]=link
}

// Painted railings of the Arch Bridge and the DniproHES road, 2016 street
// panoramas: blue and yellow lengths change over at the lamp posts.
export const railPaint={yellow:0xd6ae4c,blue:0x3f8db8}
// Two posts were measured, 116 m and 285 m from the north bank. The 34 m step
// between them is the count that keeps the colours seen beside both.
export const archLamps={first:14,step:34,inset:.34}
// The downstream (west) side runs in the opposite order to the east side.
export function archRailPaint(s:number,side:number){
  const k=Math.floor((s-archLamps.first)/archLamps.step)
  return (k&1)===(side>0?1:0)?railPaint.blue:railPaint.yellow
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

// Tiny OSM bridge=true junction stubs on dry land at the Khortytsia fork of
// First Preobrazhensky Bridge. They sit flush with the road and should not
// sprout elevated bridge boxes or guardrails across the approach fork.
export const preobWestStubs=new Set([57016211,782612212])

// Modern Dnipro river bridges rendered by modernBridges.ts instead of the
// generic street.ts overpass slab (guardrail collision stays at r.w/2+1.59).
export const modernBridgeIds=new Set([890160610,102420750,102420751])

// Flatten the six cross-sections at the existing road anchors and blend
// inland with a smooth S-curve so approaches never kink at the landing seam.
// Both terrain workers use this same function.
export function bridgeApproaches(roads:Road[],ground:Elevation):Elevation{
  const patches=profiles.flatMap(p=>{
    const r=roads.find(o=>o.id===p.id&&o.bridge)
    if(!r)return []
    const last=r.p.length-1
    return [0,last].map(i=>{
      const [x,z]=r.p[i],[a,b]=r.p[i===0?1:last-1],d=Math.hypot(a-x,b-z)
      const u=(a-x)/d,v=(b-z)/d
      // Sample the dry bank 52 m inland and blend linear + smoothstep so both
      // ends ease gently without steepening the middle of the hill beyond ~18%.
      // Keep the landing 1.5 cm below top(0)=ground+.15 to eliminate the 6.3 cm curb step.
      return {x,z,u,v,y:ground(x,z)+.135,bank:ground(x-u*52,z-v*52),half:p.half}
    })
  })
  return (x,z)=>{
    const base=ground(x,z)
    if(x> -1500)return base
    for(const e of patches){
      const dx=x-e.x,dz=z-e.z
      if(Math.abs(dx)>74||Math.abs(dz)>74)continue
      const along=dx*e.u+dz*e.v,across=Math.abs(dx*e.v-dz*e.u)
      const a=Math.max(0,along-4,across-e.half-3.5,-along-52)
      if(a>=14)continue
      const t=a/14
      const u=Math.min(1,Math.max(0,(-along-2)/50))
      // C1 parabolic-linear-parabolic highway vertical transition curve: zero
      // slope kink at both ends with lower peak grade than cubic smoothstep.
      const ramp=u<.2?3.125*u*u:u>.8?1-3.125*(1-u)*(1-u):1.25*u-.125
      const y=e.y+(e.bank-e.y)*ramp
      return y+(base-y)*t*t*(3-2*t)
    }
    return base
  }
}

// OSM terminates the New Zaporizhzhia Cable-Stayed Bridge (890160610) at two
// over-water joints shared with its four approach viaducts. Sampling raw DEM
// at those joints drops the deck to 18-19 m and plunges the Khortytsia ramps
// underground. Lift both shared joints to navigable Dnipro bridge clearance.
export function joinCableBridgeDeck(bridges:Map<Road,Point>){
  const byId=new Map([...bridges.keys()].map(r=>[r.id,r]))
  const main=byId.get(890160610)
  if(!main)return
  const westY=43.5,eastY=41.2
  bridges.set(main,[westY,eastY])
  for(const id of [97232881,889621706]){
    const r=byId.get(id),ends=r&&bridges.get(r)
    if(ends)ends[1]=westY
  }
  for(const id of [263983536,306539904]){
    const r=byId.get(id),ends=r&&bridges.get(r)
    if(ends)ends[0]=eastY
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
