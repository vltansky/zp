import {metalurhiv22,metalurhiv22Door} from './gagarinYardsSector10Plan.ts'
import {distance,inArea,nearest,type Cell,type World} from './geography.ts'
import {yardPlan} from './yardPlan.ts'
import {nearStem} from './stemClearance.ts'
import {streetFittings} from './streetFittings.ts'
import {walls} from './storefronts.ts'
import {courtPaths,gateWalk,insideWalk} from './paths.ts'
import {leftApproach} from './blockLayout.ts'
import {offset} from './benchPlan.ts'
import {HOME} from './profiles.ts'
import type {Point} from './types.ts'

type SeatPlan={p:Point;angle:number;door:Point;right:boolean;seed:number;building:number}
const cache=new WeakMap<Cell,SeatPlan[]>()
const reserved=new Set(['parking','pitch','playground','pedestrian','sand','water','flowerbed'])

// Look across page boundaries before choosing a side. A mapped bench
// or a furnished walkway wins even if its owner streams in later.
function furnished(w:World,p:Point){
  const cells=new Set<Cell>()
  for(const dx of [-6,6])for(const dz of [-6,6])cells.add(w.near(p[0]+dx,p[1]+dz))
  for(const c of cells){
    if(c.items.some(i=>i.type==='bench'&&distance(i.p,p)<6))return true
    if(streetFittings(w,c).some(f=>f.kind==='seat'&&distance([f.x,f.z],p)<6))return true
  }
  return false
}

// The painted home paths are outside the OSM edge index. Protect the
// full bench length here, including the crosswalk between entrances.
// Built on first use: paths.ts reaches this module through an import cycle,
// so reading its exports at load time throws when paths.ts is imported first.
let homePaths:{paths:Point[][];west:number;east:number;north:number;south:number}|undefined
function home(){
  if(homePaths)return homePaths
  const paths=[insideWalk,gateWalk,leftApproach,...courtPaths],points=paths.flat()
  const xs=points.map(p=>p[0]),zs=points.map(p=>p[1])
  return homePaths={paths,west:Math.min(...xs)-2,east:Math.max(...xs)+2,north:Math.min(...zs)-2,south:Math.max(...zs)+2}
}
function clear(w:World,p:Point,angle:number){
  const h=w.ground(...p),{paths,west,east,north,south}=home()
  for(const along of [-.75,0,.75]){
    const [x,z]=offset(p,angle,along),c=w.near(x,z)
    if(x>west&&x<east&&z>north&&z<south){
      for(const path of paths)for(let i=1;i<path.length;i++){
        if(distance([x,z],nearest(x,z,path[i-1],path[i]))<1.22)return false
      }
    }
    if(w.wall(x,z,.48)||w.wet(x,z)||nearStem(w,x,z,.84)||Math.abs(h-w.ground(x,z))>.075)return false
    if(yardPlan(w,c).some(o=>Math.hypot(x-o.x,z-o.z)<(o.kind==='bins'?2.48:2.96)))return false
    if(c.edges.some(e=>distance([x,z],nearest(x,z,e.a,e.b))<e.r.w/2+.64))return false
    if(c.walks.some(d=>d.to&&distance([x,z],nearest(x,z,d.p,d.to))<1.55))return false
    if(c.areas.some(a=>reserved.has(a.type)&&inArea(x,z,a)))return false
    if(c.items.some(i=>distance(i.p,[x,z])<1.2)||c.gardens?.some(([a,b])=>Math.hypot(a-x,b-z)<.94))return false
    if(c.covers.some(o=>distance([x,z],o.p[0])<1.1))return false
  }
  return true
}

export function entranceSeats(w:World,c:Cell){
  const saved=cache.get(c)
  if(saved)return saved
  const seats:SeatPlan[]=[]
  for(const b of c.walls){
    const home=b.id===HOME
    const doors=home?w.approaches.filter(a=>a.buildingId===HOME).map(a=>({p:[a.x,a.z] as Point,to:undefined,source:'home'})):w.walkPlans.get(b)
    if(!doors?.length)continue
    const faces=walls(b)
    for(const {p,to,source} of doors){
      if(!home&&(!to||source==='plan'))continue
      // The dated entrance view shows planters in this space, with a clear apron.
      if(b.id===metalurhiv22&&distance(p,metalurhiv22Door)<.05)continue
      const face=faces.find(f=>distance(nearest(...p,f.a,f.end),p)<.05)
      if(!face||furnished(w,p))continue
      const u=(face.end[0]-face.a[0])/face.length,v=(face.end[1]-face.a[1])/face.length
      const seed=Math.abs(Math.round(p[0]*271+p[1]*157))
      // The clockwise wall tangent points right when walking toward the door.
      // Keep the short seat inside the ropes on the two long-wing porches.
      // Turn the seat parallel to the facade if its long axis would
      // cut the cross path. Rotation and collision use the same yaw.
      const depths=home?[face.length>30?1.86:2.4,.86]:[2.4]
      search:for(const side of [1,-1])for(const depth of depths){
        const x=p[0]+side*u*2.08-v*depth,z=p[1]+side*v*2.08+u*depth
        if(distance(nearest(x,z,face.a,face.end),[x,z])>depth+.001)continue
        if(doors.some(d=>d.p!==p&&distance(d.p,[x,z])<4.2))continue
        const angle=depth<1?Math.atan2(-v,u):Math.atan2(-side*u,-side*v)
        if(!clear(w,[x,z],angle))continue
        // Resolve the same winning candidate in every intersecting cell,
        // then emit its mesh and collision circles only in the centre cell.
        if(w.near(x,z)===c)seats.push({p:[x,z],angle,door:p,right:side===1,seed,building:b.id})
        break search
      }
    }
  }
  cache.set(c,seats)
  return seats
}
