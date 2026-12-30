import type {Player} from './motion.ts'

type Spot={x:number,z:number,yaw:number}
type Body={x:number,z:number}
// Cars park side by side across the lanes, then row behind row, five metres
// apart. The longest garage car is 4.24 m and the hull reaches 4.2 m.
const row=5,rows=4
// A neighbour closer than a car length along or a car width across shares the bay.
const along=4.6,across=2.4

// Nearest bays first: the origin, its lane neighbours, then rows behind it.
// Lanes beside the origin are used only on a one-way carriageway.
export function spawnSlots(p:Player,origin:Spot){
  const {edge,d}=p.world.street(origin.x,origin.z,false,true)
  if(!edge||d>edge.r.w/2)return [origin]
  const lanes=edge.r.lanes??Math.max(1,Math.round(edge.r.w/3.4))
  const lane=edge.r.w/lanes,side=edge.r.oneway?[0,1,-1]:[0]
  const fx=Math.sin(origin.yaw),fz=-Math.cos(origin.yaw),sx=Math.cos(origin.yaw),sz=Math.sin(origin.yaw)
  const y=p.world.ground(origin.x,origin.z,p.y,true)
  const slots:Spot[]=[]
  for(let i=0;i<rows;i++)for(const s of side){
    const x=origin.x-fx*row*i+sx*lane*s,z=origin.z-fz*row*i+sz*lane*s
    if(!i&&!s){slots.push(origin);continue}
    // Keep the whole body on the same carriageway, level with the origin and clear of everything static.
    const here=p.world.street(x,z,false,true)
    if(!here.edge||here.edge.r.bridge||here.d>here.edge.r.w/2-1.05||here.edge.r.oneway!==edge.r.oneway)continue
    if(here.edge.r.oneway&&Math.cos(Math.atan2(here.edge.b[0]-here.edge.a[0],here.edge.a[1]-here.edge.b[1])-origin.yaw)<.95)continue
    if(Math.abs(p.world.ground(x,z,y,true)-y)>.5||!p.free(x,z,true,origin.yaw))continue
    slots.push({x,z,yaw:origin.yaw})
  }
  return slots
}

// Only a public relay seat moves off the surveyed spawn. QA opts in explicitly.
export const sharedSpawn=(url:URL,address?:string)=>
  !!address&&(!url.searchParams.has('qa')||url.searchParams.get('spawn')==='slots')

export function occupied(slot:Spot,others:Body[]){
  const fx=Math.sin(slot.yaw),fz=-Math.cos(slot.yaw)
  return others.some(o=>{
    const dx=o.x-slot.x,dz=o.z-slot.z
    return Math.abs(dx*fx+dz*fz)<along&&Math.abs(dx*fz-dz*fx)<across
  })
}

// The first free bay. When every bay is taken, the origin keeps the player on the road.
export function spawnSlot(slots:Spot[],others:Body[],parked?:Spot){
  // An earlier guest leaving frees a bay for a newcomer. Moving an observer
  // into that gap would teleport their camera as the other car accelerates.
  if(parked&&!occupied(parked,others))return parked
  return slots.find(s=>!occupied(s,others))??slots[0]
}
