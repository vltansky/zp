import {collectFootways} from './places/place.ts'
import * as entrances from './places/entrances/index.ts'
import {sobornyi153Drives} from './places/entrances/sobornyi153.ts'
import type {Building,City,Point} from './types.ts'
import type {CourtArch} from './courtyardArchPlan.ts'

type Survey=readonly [road:number,half:number,rise:number]
const ways=new Map<number,Survey[]>([
  [164362733,[[664585087,1.91,5.75],[664585090,1.91,5.75]]],
  [47497964,[[763046198,2.17,4.64]]],
  [112577461,[[763046206,2.14,4.68]]],
  [115537723,[[763046208,2.1,4.46]]],
  [168892931,[[763046204,2.08,4.66],[763046212,2.08,4.66]]],
  [164033357,[[763057087,2.04,4.26],[763057095,2.04,4.26]]],
  [235264258,[[763067750,1.88,4.02]]],
  [404695909,[[886132698,2.18,3.52]]],
  [404695901,[[886132700,1.61,3.52]]],
  [353989962,[[763136195,1.72,2.94]]],
  [532082992,[[763037597,1.22,2.82]]],
  [532082993,[[763037599,1.16,2.76]]],
  [311769691,[[763042129,1.9,3.3]]]
])
// Footway tunnels that the ground network drops. The mapped line is
// clipped to both walls here, because city.json keeps no copy of it.
// These slabs have no photographed passage. Use the 3.8 m opening of a
// typical courtyard drive, wide enough for a car with clear jambs.
// At Tbiliska 27 the line runs 0.4 m from the gable; keep a 1 m pier.
// See docs/arch-survey.md for sources and the rejected candidates.
type Pin=readonly [way:number,front:Point,back:Point,half:number,rise:number]
const pins=new Map<number,Pin>([
  [164372352,[997997848,[-832.89,586.31],[-822.64,594.73],1.9,3.1]],
  [115330952,[1196456659,[2170.48,1537.51],[2179.69,1544.25],1.9,3.3]],
  [164372355,[1414614033,[-225.72,1526.17],[-216.64,1516.51],1.9,3.1]],
  [113194808,[763042126,[5153.21,7034.07],[5140.57,7034.57],1.9,3.3]],
  [311769697,[763042135,[5271.49,7099.07],[5257.48,7098.87],1.9,3.3]]
])
export const pinnedWays=[...pins.values()].map(([way])=>way)

export type RowArch=CourtArch & {clearance:number;paved?:boolean}
export const rows=new WeakMap<Building,RowArch[]>()

function axis(p:Point,q:Point,half:number,clearance:number,walkOnly=false):RowArch{
  const [x,z]=p,length=Math.hypot(q[0]-x,q[1]-z)
  return {front:p,back:q,x,z,u:(z-q[1])/length,v:(q[0]-x)/length,
    half,length,clearance,grand:false,lavrov:false,walkOnly}
}

// Intersect each outer mouth with its actual facade. A plan may include
// one mapped elbow. The two linings meet on the angle bisector there.
function footway(path:Point[],b:Building,walls:readonly number[],half:number,rise:number,clip=false){
  const legs=path.slice(1).map((q,i)=>axis(path[i],q,half,rise,true))
  for(const [i,a] of legs.entries()){
    if(!clip&&!(a.length>4&&a.length<19))return []
    const trim={start:0,end:0,innerStart:i>0,innerEnd:i<legs.length-1}
    for(const front of [true,false]){
      if(front?trim.innerStart:trim.innerEnd)continue
      const k=walls[front?0:1],p=b.p[k],q=b.p[(k+1)%b.p.length]
      if(!p||!q)return []
      const [x,z]=front?a.front:a.back
      const side=([u,v]:Point)=>(u-x)*a.u+(v-z)*a.v
      const left=side(p),right=side(q)
      if(left*right>=0||Math.min(Math.abs(left),Math.abs(right))<half+.2)return []
      const slope=((q[0]-p[0])*a.v-(q[1]-p[1])*a.u)/(right-left)
      const delta=(p[0]-x)*a.v-(p[1]-z)*a.u-slope*left
      // A through sidewalk may start and end outside. Never extend it to reach a wall.
      if(Math.abs(slope)>.7||(clip?(front?delta<0:delta>0):Math.abs(delta)>.1))return []
      if(front){trim.start=slope;a.x+=a.v*delta;a.z-=a.u*delta;a.length-=delta}
      else{trim.end=slope;a.length+=delta}
    }
    a.front=[a.x,a.z]
    a.back=[a.x+a.length*a.v,a.z-a.length*a.u]
    a.trim=trim
    if(clip)a.paved=true
  }
  if(legs.length===2){
    const [first,last]=legs,dot=first.u*last.u+first.v*last.v
    if(Math.abs(dot)>.15)return []
    const slope=(first.v*last.u-first.u*last.v)/(1+dot)
    first.trim!.end=slope
    first.trim!.other=last.back
    last.trim!.start=-slope
    last.trim!.other=first.front
  }
  return legs
}

// A service line may continue far beyond the bridge. Intersect its
// final straight segment with both abutments before indexing collision.
function intersect(p:Point,q:Point,b:Building,i:number):Point{
  const [x,z]=b.p[i],[a,c]=b.p[i-1],dx=q[0]-p[0],dz=q[1]-p[1]
  const t=((x-p[0])*(c-z)-(z-p[1])*(a-x))/(dx*(c-z)-dz*(a-x))
  return [p[0]+dx*t,p[1]+dz*t]
}

// Project each short courtyard return back to the continuous street
// frontage where the passport shows a drive but OSM has no path axis.
const drives=new Map([sobornyi153Drives,
  {id:680080215,points:16,front:14,returns:[4,8],half:2.08,height:5.08,paved:false}
].map(plan=>[plan.id,plan]))

export function indexRows(city:City,primary:WeakMap<Building,CourtArch>){
  const footways=collectFootways(Object.values(entrances))
  const roads=new Map(city.roads.map(r=>[r.id,r.p]))
  for(const b of city.buildings){
    const list=ways.get(b.id),pin=pins.get(b.id),plan=drives.get(b.id),walk=footways.get(b.id)
    if(!list&&!pin&&!plan&&!walk&&b.id!==92417267&&b.id!==113560155)continue
    // The legacy index rebuilds the primary path at 51 and 171 before
    // this pass. Discard old row-only entries if the source ways changed.
    rows.delete(b)
    if(b.id!==115537723&&b.id!==92417267)primary.delete(b)
    const main=primary.get(b),group:RowArch[]=[]
    if(walk){
      const path=roads.get(walk.road)
      if(path?.length===(walk.bend?3:2))group.push(...footway(path,b,walk.walls,walk.half,walk.rise,walk.clip))
    }else if(plan&&b.p.length===plan.points){
      for(const i of plan.returns){
        const [x,z]=b.p[i],[u,v]=b.p[i-1],q:Point=[(x+u)/2,(z+v)/2]
        const p=intersect(q,[q[0]+v-z,q[1]+x-u],b,plan.front)
        group.push({...axis(p,q,plan.half,plan.height),paved:plan.paved})
      }
    }else if(b.id===92417267&&main){
      // The clock section has a carriageway flanked by two pedestrian bays.
      for(const side of [0,-1,1])group.push({...main,x:main.x+side*4.18*main.u,z:main.z+side*4.18*main.v,
        half:side?1.01:main.half,clearance:side?6.16:6.94,walkOnly:!!side})
    }else if(b.id===113560155&&b.p.length===37){
      for(const id of [1436222631,1459402122]){
        const path=roads.get(id)
        if(!path||path.length<2)continue
        const p=path.at(-2)!,q=path.at(-1)!
        group.push(axis(intersect(p,q,b,25),intersect(p,q,b,31),2.99,3.72))
      }
    }else if(pin){
      const [,p,q,half,rise]=pin
      group.push({...axis(p,q,half,rise),paved:true})
    }else if(list){
      if(b.id===115537723&&main)group.push({...main,clearance:4.46})
      for(const [id,half,rise] of list){
        const path=roads.get(id)
        if(path?.length!==2)continue
        group.push(axis(path[0],path[1],half,rise,b.id===532082992||b.id===532082993))
      }
    }
    if(!group.length||group.some(a=>!(a.length>4&&a.length<19)))continue
    rows.set(b,group)
    primary.set(b,group[0])
  }
}
