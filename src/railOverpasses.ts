import {distance,isDrive,type Edge} from './geography.ts'
import type {Point,Road} from './types.ts'

export type RailApproach={startLift:number;startRamp:number;endLift:number;endRamp:number}

// Underside of a rail bridge slab in bridgeDeck.ts sits 0.79 m below deckTop,
// while deckTop adds 0.14 m above World.deck() -> underside = deck - 0.65 m.
const slabUnderDeck=.65
// Minimum vertical headroom below the bridge slab: clears 6.12 m trolleybus
// contact wires on wired streets, buses/trucks on roads, and farm tracks.
const trolleyMin=6.2,roadMin=4.5,trackMin=3.8
const trolleyClear=6.5,roadClear=5.2,trackClear=4.3

export function segCross(a:Point,b:Point,c:Point,d:Point){
  const rx=b[0]-a[0],rz=b[1]-a[1],sx=d[0]-c[0],sz=d[1]-c[1]
  const den=rx*sz-rz*sx
  if(Math.abs(den)<1e-9)return
  const qx=c[0]-a[0],qz=c[1]-a[1]
  const t=(qx*sz-qz*sx)/den,u=(qx*rz-qz*rx)/den
  if(t>=0&&t<=1&&u>=0&&u<=1)return {x:a[0]+t*rx,z:a[1]+t*rz,t}
}

function roadLength(r:Road){
  let total=0
  for(let i=1;i<r.p.length;i++)total+=distance(r.p[i],r.p[i-1])
  return total
}

function unitDir(r:Road):Point{
  const a=r.p[0],b=r.p[r.p.length-1],d=distance(a,b)||1
  return [(b[0]-a[0])/d,(b[1]-a[1])/d]
}

function midpoint(r:Road):Point{
  const a=r.p[0],b=r.p[r.p.length-1]
  return [(a[0]+b[0])/2,(a[1]+b[1])/2]
}

function boxOf(p:Point[]){
  let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity
  for(const [x,z] of p){
    if(x<x0)x0=x;if(x>x1)x1=x
    if(z<z0)z0=z;if(z>z1)z1=z
  }
  return [x0,z0,x1,z1] as const
}

// Lift railway bridge spans whose DEM-sampled abutments sit too low to clear
// crossed roads or tracks, harmonize parallel multi-track spans, and build
// smooth embankment ramps for the connecting non-bridge railway tracks.
export function liftRailOverpasses(
  roads:Road[],
  bridges:Map<Road,[number,number]>,
  height:(x:number,z:number)=>number,
  ground:(x:number,z:number)=>number
){
  const railBridges=roads.filter(r=>r.bridge&&r.type==='rail'&&bridges.has(r))
  const lower=roads.filter(r=>!r.bridge&&(isDrive(r)||r.type==='track')).map(r=>({r,box:boxOf(r.p)}))
  const needed=new Map<Road,number>()

  for(const br of railBridges){
    const ends=bridges.get(br)!
    const total=roadLength(br)
    if(total<.1)continue
    const [bx0,bz0,bx1,bz1]=boxOf(br.p)
    let sum=0,maxNeed=-Infinity
    for(let i=1;i<br.p.length;i++){
      const a=br.p[i-1],b=br.p[i],len=distance(a,b)
      for(const {r:dr,box:[x0,z0,x1,z1]} of lower){
        if(x1<bx0||x0>bx1||z1<bz0||z0>bz1)continue
        for(let j=1;j<dr.p.length;j++){
          const h=segCross(a,b,dr.p[j-1],dr.p[j])
          if(!h)continue
          const f=(sum+len*h.t)/total
          const cur=ends[0]+(ends[1]-ends[0])*f
          const roadY=ground(h.x,h.z)
          const minClear=dr.trolley?trolleyMin:isDrive(dr)?roadMin:trackMin
          if(cur-slabUnderDeck-roadY>=minClear)continue
          const clear=dr.trolley?trolleyClear:isDrive(dr)?roadClear:trackClear
          const need=roadY+clear+slabUnderDeck
          if(cur<need)maxNeed=Math.max(maxNeed,need)
        }
      }
      sum+=len
    }
    if(maxNeed>-Infinity)needed.set(br,maxNeed)
  }

  // Parallel tracks of the same overpass (e.g. Khortytsia, Metalurhiv, Kosmichna)
  // share one deck elevation so girders and abutments align cleanly.
  const lifted=[...needed.keys()]
  const visited=new Set<Road>()
  for(const seed of lifted){
    if(visited.has(seed))continue
    const group=[seed],queue=[seed]
    visited.add(seed)
    while(queue.length){
      const cur=queue.pop()!,cm=midpoint(cur),cd=unitDir(cur)
      for(const other of lifted){
        if(visited.has(other))continue
        const om=midpoint(other),od=unitDir(other)
        if(distance(cm,om)<26&&Math.abs(cd[0]*od[0]+cd[1]*od[1])>.88){
          visited.add(other);group.push(other);queue.push(other)
        }
      }
    }
    const target=Math.max(...group.map(r=>needed.get(r)!))
    for(const r of group){
      const [y0,y1]=bridges.get(r)!
      bridges.set(r,[Math.max(y0,target),Math.max(y1,target)])
    }
  }

  // Collect lifted abutment anchors so connecting non-bridge rail tracks ramp
  // smoothly down to terrain instead of dropping off a cliff at the abutment.
  const anchors:{x:number;z:number;deckTop:number}[]=[]
  for(const br of lifted){
    const [y0,y1]=bridges.get(br)!
    const p0=br.p[0],p1=br.p[br.p.length-1]
    if(y0+.14-height(...p0)>.3)anchors.push({x:p0[0],z:p0[1],deckTop:y0+.14})
    if(y1+.14-height(...p1)>.3)anchors.push({x:p1[0],z:p1[1],deckTop:y1+.14})
  }

  const approaches=new Map<Road,RailApproach>()
  if(!anchors.length)return approaches

  const drivable=lower.filter(x=>isDrive(x.r))
  // Clamp an approach ramp before any level road crossing along that track.
  const maxRampFrom=(r:Road,fromStart:boolean,want:number)=>{
    let limit=want,acc=0
    const pts=fromStart?r.p:[...r.p].reverse()
    for(let i=1;i<pts.length&&acc<limit;i++){
      const a=pts[i-1],b=pts[i],len=distance(a,b)
      const [ax0,az0,ax1,az1]=boxOf([a,b])
      for(const {r:dr,box:[x0,z0,x1,z1]} of drivable){
        if(x1<ax0||x0>ax1||z1<az0||z0>az1)continue
        for(let j=1;j<dr.p.length;j++){
          const h=segCross(a,b,dr.p[j-1],dr.p[j])
          if(h)limit=Math.min(limit,Math.max(8,acc+len*h.t-dr.w*.5-6))
        }
      }
      acc+=len
    }
    return limit
  }

  for(const r of roads){
    if(r.bridge||r.type!=='rail'||r.p.length<2)continue
    const p0=r.p[0],p1=r.p[r.p.length-1]
    const a0=anchors.find(a=>Math.hypot(a.x-p0[0],a.z-p0[1])<1.2)
    const a1=anchors.find(a=>Math.hypot(a.x-p1[0],a.z-p1[1])<1.2)
    if(!a0&&!a1)continue
    const total=roadLength(r)
    const startLift=a0?Math.max(0,a0.deckTop-height(...p0)):0
    const endLift=a1?Math.max(0,a1.deckTop-height(...p1)):0
    if(startLift<=.25&&endLift<=.25)continue
    const startRamp=startLift>.25?maxRampFrom(r,true,Math.min(total,Math.min(72,Math.max(24,startLift*11)))):0
    const endRamp=endLift>.25?maxRampFrom(r,false,Math.min(total,Math.min(72,Math.max(24,endLift*11)))):0
    approaches.set(r,{startLift,startRamp,endLift,endRamp})
  }
  return approaches
}

export function railElevation(
  approach:RailApproach|undefined,
  height:(x:number,z:number)=>number,
  e:Edge,
  t:number
){
  const x=e.a[0]+(e.b[0]-e.a[0])*t,z=e.a[1]+(e.b[1]-e.a[1])*t
  const base=height(x,z)
  if(!approach)return base
  const s=e.start+e.len*t,sEnd=e.total-s
  let lift=0
  if(approach.startLift>0&&approach.startRamp>0&&s<approach.startRamp){
    const u=1-s/approach.startRamp
    lift=Math.max(lift,approach.startLift*u*u*(3-2*u))
  }
  if(approach.endLift>0&&approach.endRamp>0&&sEnd<approach.endRamp){
    const u=1-sEnd/approach.endRamp
    lift=Math.max(lift,approach.endLift*u*u*(3-2*u))
  }
  return base+lift
}
