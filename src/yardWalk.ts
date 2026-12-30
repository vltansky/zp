import {towerLane,towerKerbs} from './sobornyiYard.ts'
import {size,random,distance,nearest,inArea,isDrive,within,type World,type Cell} from './geography.ts'
import {kerbStones} from './kerbRun.ts'
import {vergeStones} from './vergeStones.ts'
import {closeRoads} from './paths.ts'
import {looseRoad} from './roadFinish.ts'
import {walkWidth} from './pavement.ts'
import type {Door} from './doorPlan.ts'
import type {Point,Road} from './types.ts'

type Approach={door:Door;length:number;lip:number}
const entries=new WeakMap<World,Map<Road,Approach[]>>()
const shapes=new WeakMap<Door,Approach>()

// Index the whole way once. A doorstep may be on the next page, outside
// the paint halo, but still determine which bank faces the building.
function approaches(w:World){
  const ready=entries.get(w)
  if(ready)return ready
  const lanes=new Map<Road,Approach[]>()
  for(const doors of w.walkPlans.values())for(const door of doors){
    if(!door.to||door.source==='plan'||Math.hypot(door.p[0],door.p[1]+144)<95)continue
    const road=w.street(...door.to).edge?.r
    if(!road||road.type!=='service'||road.w>=5.4||road.bridge||closeRoads.has(road.id)||looseRoad(road))continue
    const length=distance(door.p,door.to),lip=length-road.w/2
    if(lip<2.45)continue
    const walk={door,length,lip}
    shapes.set(door,walk)
    const list=lanes.get(road)??[]
    list.push(walk)
    lanes.set(road,list)
  }
  entries.set(w,lanes)
  return lanes
}

export function paintApproach(g:CanvasRenderingContext2D,w:World,d:Door,lod:number){
  approaches(w)
  const walk=shapes.get(d)
  if(!walk||!d.to)return false
  const {length,lip}=walk
  const [x,z]=d.p
  g.save();g.translate(x,z);g.rotate(Math.atan2(d.to[1]-z,d.to[0]-x))
  // Scuff soil near the mouth with a position seed, never the cell seed.
  // Both copies of a walk in the texture gutter must paint identical edges.
  const rnd=random(Math.round(173*x-389*z))
  for(const side of [-1,1]){
    const n=Math.ceil(lip/.32)
    g.beginPath();g.moveTo(1,side*.8)
    let spread=.18
    for(let i=0;i<=n;i++){
      const u=1+(lip-1)*i/n
      spread=spread*.68+rnd()*.22
      const fan=Math.max(0,u-lip+1.42)
      g.lineTo(u,side*(1+spread+fan*.43+.18*rnd()))
    }
    g.lineTo(lip,side*.8);g.closePath()
    g.strokeStyle='#53060078';g.lineWidth=.31;g.stroke()
    g.fillStyle='#240400b0';g.fill()
  }
  // Mask channels describe grass, bitumen and concrete. The vehicle pass
  // repaints the mouth at the actual bend, including oblique connections.
  g.beginPath()
  g.moveTo(0,-1.22);g.lineTo(1.5,-1.22);g.lineTo(2.16,-.94)
  g.lineTo(Math.max(2.16,lip-1.12),-.94);g.lineTo(lip+.1,-1.47)
  g.lineTo(length,-1.47);g.lineTo(length,1.47);g.lineTo(lip+.1,1.47)
  g.lineTo(Math.max(2.16,lip-1.12),.94);g.lineTo(2.16,.94)
  g.lineTo(1.5,1.22);g.lineTo(0,1.22);g.closePath()
  g.strokeStyle='#640000';g.lineWidth=.67;g.stroke()
  g.strokeStyle='#240b04';g.lineWidth=.34;g.stroke()
  g.strokeStyle='#00571c';g.lineWidth=.14;g.stroke()
  g.fillStyle='#00c329';g.fill()
  g.fillStyle='#0010d8';g.fillRect(0,-1.23,1.53,2.46)
  if(lod<2){
    g.fillStyle='#002a59';g.fillRect(1.52,-1.23,.105,2.46)
    g.fillStyle='#006245';g.fillRect(1.63,-1.17,.135,2.34)
    // The asphalt repairs are inferred wear, independent of the lane finish.
    // Keep them inside the approach, underneath the later road pass.
    if(lip>4.3&&rnd()<.55){
      const u=2.85+rnd()*(lip-3.66),v=(rnd()-.5)*.53
      g.beginPath()
      for(let i=0;i<16;i++){
        const a=i*Math.PI/8,r=.73+.27*rnd()
        g.lineTo(u+Math.cos(a)*r*.96,v+Math.sin(a)*r*.57)
      }
      g.closePath()
      g.fillStyle='#00f206';g.fill()
      g.globalCompositeOperation='destination-out'
      g.fillStyle='#00000036';g.fill()
      g.lineWidth=.084;g.strokeStyle='#00000052';g.stroke()
    }
  }
  g.restore()
  return true
}

export interface Strip {yaw:number;stones:[Point,Point][];yard?:number;paint?:number}

const yardAreaTypes=new Set(['parking','water','pitch','pedestrian','playground'])

export function yardEdges(w:World,c:Cell,excluded:(x:number,z:number)=>boolean){
  const lanes=approaches(w),out:Strip[]=[]
  for(const e of c.edges){
    // A future mapped entrance must not add a second procedural kerb.
    if(e.r.id===towerLane&&e.a===e.r.p[1]){
      out.push(...towerKerbs(w,c,e.r))
      continue
    }
    const list=lanes.get(e.r)
    if(!list)continue
    const radius=e.r.w/2
    for(const {x,z,dx,dz,angle} of kerbStones(e)){
      if(Math.abs(x-(c.i+.5)*size)>size/2+2||Math.abs(z-(c.j+.5)*size)>size/2+2)continue
      // Keep the bank on the entrance side only. Distant sections of the
      // same service road can cross open parking areas or other blocks.
      const q=nearest(x,z,e.a,e.b)
      if(!list.some(({door:{p,to}})=>to&&distance([x,z],to)<11&&
        (p[0]-to[0])*(x-q[0])+(p[1]-to[1])*(z-q[1])>0))continue
      const a:Point=[x-dx/2,z-dz/2],b:Point=[x+dx/2,z+dz/2]
      const stones=vergeStones(a,b,(u,v)=>{
        const cell=w.near(u,v)
        const walks=cell.walks
        for(let i=0;i<walks.length;i++){
          const d=walks[i]
          if(d.to&&within(u,v,d.p,d.to,1.73))return true
        }
        const edges=cell.edges
        for(let i=0;i<edges.length;i++){
          const o=edges[i]
          if(o!==e&&!o.r.bridge&&within(u,v,o.a,o.b,
            o.r===e.r?radius+.08:isDrive(o.r)?o.r.w/2+.48:walkWidth(o.r,false)/2+.44))return true
        }
        const areas=cell.areas
        for(let i=0;i<areas.length;i++){
          const o=areas[i]
          if(yardAreaTypes.has(o.type)&&inArea(u,v,o))return true
        }
        return excluded(u,v)||w.wall(u,v,.45)
      // A clear centre can still leave a cut end inside an oblique wall.
      }).filter(([p,q])=>w.near((p[0]+q[0])/2,(p[1]+q[1])/2)===c&&
        !w.wall(...p,.2)&&!w.wall(...q,.2))
      if(stones.length)out.push({stones,yaw:angle,yard:e.r.id})
    }
  }
  return out
}
