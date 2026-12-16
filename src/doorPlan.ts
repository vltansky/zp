import {distance,inArea,nearest,type World} from './geography.ts'
import {steps} from './islandCourt.ts'
import {profiles,cornices,delegated} from './profiles.ts'
import {estimatedFloors,pairedStairs} from './residential.ts'
import {shopfronts,walls} from './storefronts.ts'
import type {Building,Point} from './types.ts'

type Wall=ReturnType<typeof walls>[number]
export interface Door {p:Point;to?:Point;source:'mapped'|'plan'|'path'|'lane'}
export type DoorPlan=Map<Building,Door[]>

function clear(world:World,p:Point,q:Point){
  const len=distance(p,q)
  if(Math.abs(world.height(...p)-world.height(...q))>.24*len)return false
  for(let s=.85;s<=len;s+=.38){
    const x=p[0]+(q[0]-p[0])*s/len,z=p[1]+(q[1]-p[1])*s/len
    if(world.wall(x,z,.74)||world.wet(x,z))return false
    const cell=world.near(x,z)
    if(cell.areas.some(a=>a.type==='parking'&&inArea(x,z,a)))return false
    if(cell.covers.some(d=>(d.kind==='pitch'||d.kind==='playground')&&inArea(x,z,{type:d.kind,p:d.p})))return false
    if(cell.edges.some(e=>['rail','tram','primary','secondary','tertiary'].includes(e.r.type)&&distance([x,z],nearest(x,z,e.a,e.b))<e.r.w/2+.8))return false
  }
  return true
}

const along=({a,end,length}:Wall,p:Point)=>((end[0]-a[0])*p[0]+(end[1]-a[1])*p[1])/length
function gap(f:Wall,p:Point,q:Point){
  return ((f.a[1]-f.end[1])*(q[0]-p[0])+(f.end[0]-f.a[0])*(q[1]-p[1]))/f.length
}
function blocked(b:Building,f:Wall,p:Point){
  const offset=distance(p,f.a)
  return offset<2||f.length-offset<2||shopfronts.get(b)?.get(f.a)?.some(s=>Math.abs(s.center-offset)<s.width/2+1.8)
}

function target(world:World,f:Wall,p:Point,lane:boolean){
  let best=Infinity,to:Point|undefined
  for(const {a,b,r,len} of world.near(...p).edges){
    if(r.bridge||r.id<0||r.type!=='service'&&(lane||!['footway','pedestrian','path'].includes(r.type)))continue
    const q=nearest(...p,a,b),d=distance(p,q)
    if(d>14||d>=best||gap(f,p,q)<d*.91)continue
    if(lane&&(d<r.w/2+1.3||len<4||Math.abs(along(f,[b[0]-a[0],b[1]-a[1]]))<len*.91))continue
    best=d;to=q
  }
  if(to&&best>1&&clear(world,p,to))return to
}

function terminals(world:World,b:Building,faces:Wall[]){
  const doors:Door[]=[]
  for(const f of faces){
    if(f.length<6)continue
    const center:Point=[(f.a[0]+f.end[0])/2,(f.a[1]+f.end[1])/2]
    const edges=new Set([f.a,center,f.end].flatMap(p=>world.near(...p).edges))
    for(const {a,b:end,r,start,total,len} of edges){
      if(r.id<0||r.bridge||!['footway','path','steps'].includes(r.type))continue
      for(const [q,back] of [[a,end],[end,a]]){
        if(q===a?start>0:start+len<total-.01)continue
        const p=nearest(...q,f.a,f.end)
        if(distance(p,q)>3.5||gap(f,p,q)<-.1||gap(f,q,back)<len*.74||blocked(b,f,p))continue
        if(doors.some(d=>distance(d.p,p)<4)||!clear(world,p,q))continue
        doors.push({source:'path',p,to:distance(p,q)>.75?q:undefined})
      }
    }
  }
  return doors
}

// Do not guess a frontage from the OSM ring's starting vertex. A regular
// slab must have exactly one long side served by a continuous parallel lane.
function laneDoors(world:World,b:Building,faces:Wall[]){
  if(faces.length!==4||b.p.length!==4||!b.number)return []
  const candidates:Door[][]=[]
  for(const [i,f] of faces.entries()){
    const depth=faces[(i+1)%4].length
    if(depth<9||depth>19||f.length<30||Math.abs(f.length-faces[(i+2)%4].length)>1)continue
    const count=Math.max(2,Math.round(f.length/20))
    const row:Door[]=[]
    for(let j=0;j<count;j++){
      const t=(j+.5)/count
      const p:Point=[f.a[0]+(f.end[0]-f.a[0])*t,f.a[1]+(f.end[1]-f.a[1])*t]
      if(blocked(b,f,p))break
      const to=target(world,f,p,true)
      if(!to)break
      row.push({p,to,source:'lane'})
    }
    if(row.length===count)candidates.push(row)
  }
  return candidates.length===1?candidates[0]:[]
}

export function planDoors(world:World):DoorPlan{
  const plans:DoorPlan=new Map()
  const manual=new Set(world.city.places.map(place=>place.way))
  for(const b of world.city.buildings){
    if(profiles.has(b.id)||cornices.has(b.id)||delegated.has(b.id)||manual.has(b.id)||b.id===312042971)continue
    if(b.type!=='apartments'&&b.type!=='residential'&&!estimatedFloors(b))continue
    if((b.levels??2)<2||pairedStairs(b,b.p[0],b.p[1])!==undefined)continue
    const faces=walls(b)
    const known=b.entrances?.length?b.entrances:steps.get(b.id)
    const doors:Door[]=[]
    if(known){
      for(const point of known){
        const face=faces.find(f=>distance(nearest(...point,f.a,f.end),point)<(b.entrances?.length ? .29 : 2))
        if(!face)continue
        const p=nearest(...point,face.a,face.end)
        if(b.entrances?.length)doors.push({p,source:'mapped',to:blocked(b,face,p)?undefined:target(world,face,p,false)})
        else doors.push({p,source:'plan'})
      }
    }else{
      const path=terminals(world,b,faces)
      doors.push(...(path.length?path:laneDoors(world,b,faces)))
    }
    if(doors.length)plans.set(b,doors)
  }
  return plans
}
