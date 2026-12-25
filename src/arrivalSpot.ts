import {World,inside,isDrive,isRail,nearest,size,type Edge} from './geography.ts'
import type {Point} from './types.ts'

// Where to stand when arriving at an address: on the nearest clear road
// (when driving) or on the pavement between the road and the building
// (when walking), facing the target. The default clearance uses the static
// survey only; after the destination cells stream in, pass Player.free so
// parked cars, street furniture and landmarks count as well.
export interface Spot {x:number;z:number;yaw:number;drive:boolean;edge?:Edge}
type Free=(x:number,z:number,drive:boolean,yaw:number)=>boolean

const reach=220
const walkerRadius=.32,carRadius=.93
// A car is checked at three circles along its axis, like Player.free.
const axle=[0,1.17,-1.17]

// Whether a walker can get a few steps away from here in some direction, and
// is not standing in a slit between two garages.
export function leads(free:(x:number,z:number)=>boolean,x:number,z:number){
  for(let a=0;a<Math.PI*2;a+=Math.PI/8){
    let d=.3
    while(d<=3.3&&free(x+d*Math.sin(a),z-d*Math.cos(a)))d+=.3
    if(d>3.3)return true
  }
  return false
}

export const facing=(from:Point,to:Point)=>Math.atan2(to[0]-from[0],from[1]-to[1])

function insideBuilding(world:World,x:number,z:number){
  return world.near(x,z).walls.some(b=>inside(x,z,b.p))
}

// Inside the map, on dry land, outside every footprint and clear of walls.
export function clear(world:World,x:number,z:number,drive:boolean,yaw:number){
  for(const off of drive?axle:[0]){
    const px=x+Math.sin(yaw)*off,pz=z-Math.cos(yaw)*off
    if(insideBuilding(world,px,pz)||world.wet(px,pz)||world.wall(px,pz,drive?carRadius:walkerRadius))return false
  }
  return true
}

function edgesNear(world:World,[x,z]:Point){
  const seen=new Set<Edge>(),out:Edge[]=[]
  const i0=Math.floor((x-reach)/size),i1=Math.floor((x+reach)/size)
  const j0=Math.floor((z-reach)/size),j1=Math.floor((z+reach)/size)
  for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++){
    for(const e of world.at(i,j).edges)if(!seen.has(e)){seen.add(e);out.push(e)}
  }
  return out
}

interface Candidate {p:Point;yaw:number;cost:number;edge:Edge}

export function arrivalSpot(world:World,target:Point,drive:boolean,free:Free=(x,z,d,yaw)=>clear(world,x,z,d,yaw)):Spot|undefined{
  const [tx,tz]=target
  const candidates:Candidate[]=[]
  for(const e of edgesNear(world,target)){
    const r=e.r
    if(isRail(r)||r.bridge)continue
    const road=isDrive(r)&&!r.footway
    if(drive&&!road)continue
    const q=nearest(tx,tz,e.a,e.b),d=Math.hypot(q[0]-tx,q[1]-tz)
    if(d>reach)continue
    const len=Math.hypot(e.b[0]-e.a[0],e.b[1]-e.a[1])||1
    const ux=(e.b[0]-e.a[0])/len,uz=(e.b[1]-e.a[1])/len
    // The target's side of the road, as a unit normal.
    const side=Math.sign(ux*(tz-q[1])-uz*(tx-q[0]))||1
    const nx=-uz*side,nz=ux*side
    const minor=r.type==='service'||r.type==='track'||!!r.yard
    if(drive){
      // Drive on the right: keep the building on the passenger side where
      // the road allows it. A one-way road keeps its direction.
      // The right of heading yaw is (cos yaw, sin yaw), as in Player.toggle.
      let yaw=Math.atan2(ux,-uz)
      if(!r.oneway&&Math.cos(yaw)*nx+Math.sin(yaw)*nz<0)yaw+=Math.PI
      const lane=Math.min(r.w*.19,1.9)
      for(const [off,extra] of [[lane,0],[0,.5],[-lane,1]] as const)
        candidates.push({p:[q[0]+nx*off,q[1]+nz*off],yaw,cost:d+extra+(minor?25:0),edge:e})
    }else if(road){
      // Step off the carriageway onto the pavement on the building side,
      // never past the building itself.
      const kerb=Math.min(r.w/2+1.6,Math.max(0,d-1.2))
      const p:Point=[q[0]+nx*kerb,q[1]+nz*kerb]
      candidates.push({p,yaw:facing(p,target),cost:d-kerb+(minor?6:0),edge:e})
      // The carriageway itself, only if no pavement is clear.
      candidates.push({p:q,yaw:facing(q,target),cost:d+30,edge:e})
    }else{
      candidates.push({p:q,yaw:facing(q,target),cost:d+(r.footway==='sidewalk'?-2:1),edge:e})
    }
  }
  candidates.sort((a,b)=>a.cost-b.cost)
  let tight:Spot|undefined
  for(const c of candidates){
    const [x,z]=c.p
    if(!free(x,z,drive,c.yaw))continue
    const spot={x,z,yaw:c.yaw,drive,edge:c.edge}
    if(drive||leads((a,b)=>free(a,b,false,c.yaw),x,z))return spot
    tight??=spot
  }
  if(tight)return tight
  // No road nearby (an island, a park interior): spiral out from the target.
  for(let i=1;i<=2400;i++){
    const r=.9*Math.sqrt(i),x=tx+r*Math.sin(2.4*i),z=tz+r*Math.cos(2.4*i)
    const yaw=facing([x,z],target)
    if(free(x,z,drive,yaw))return {x,z,yaw,drive}
  }
  return undefined
}
