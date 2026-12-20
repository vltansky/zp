import {distance,nearest,random,type World} from './geography.ts'
import {pavilionWalls,stopFixtures} from './stopFixtures.ts'
import {benchBounds,frame,detailBlocked,type MapDetail} from './mapDetail.ts'
import {platform,bayWidth,latticeStop} from './platforms.ts'
import {advance,sample,type FootEdge,type Step} from './footPaths.ts'
import type {Point} from './types.ts'
import type {Motorist} from './traffic.ts'
import {doorOpenings,shuttleDoor} from './busDoors.ts'
import {trolleyDoorSide,trolleyDoors} from './trolleybusBody.ts'

type Clear=(x:number,z:number)=>boolean
export type BoardingPoint={detail:MapDetail;id:number;angle:number;kerb:number}
type Door={u:number;v:number}

export function boardingPoint(world:World,detail:MapDetail):BoardingPoint{
  const {d,edge}=world.street(...detail.p[0],false,true)
  return {detail,id:Number(detail.id.slice(5)),angle:detail.angle!,kerb:d-(edge?.r.w??0)/2}
}

// Bus +X follows traffic, but shelter +U faces upstream. Project actual
// door centres, including staggered vans, into the shelter's frame.
export function doors(stop:BoardingPoint,cars:readonly Motorist[]){
  const result:Door[]=[]
  const [x,z]=stop.detail.p[0],a=Math.cos(stop.angle),b=Math.sin(stop.angle)
  for(const c of cars){
    if(c.service?.atStop!==stop.id||c.service.door<.4||c.speed>.1)continue
    const {coach,trolleybus}=c.service
    const side=trolleybus?trolleyDoorSide:coach?1.12:.985
    for(const [along] of trolleybus?trolleyDoors:coach?doorOpenings:[[shuttleDoor]]){
      const dx=c.x+c.u*along-c.v*side-x,dz=c.z+c.v*along+c.u*side-z
      result.push({u:a*dx+b*dz,v:a*dz-b*dx})
    }
  }
  return result
}

export function faceService(stop:BoardingPoint,x:number,z:number,open:Door[],fallback:number){
  const [a,b]=stop.detail.p[0],c=Math.cos(stop.angle),s=Math.sin(stop.angle)
  const u=(x-a)*c+(z-b)*s,v=(z-b)*c-(x-a)*s
  let best=8,angle=fallback
  for(const door of open){
    const d=Math.hypot(door.u-u,door.v-v)
    if(d>=best||door.v<v)continue
    best=d
    angle=-stop.angle+Math.max(-.94,Math.min(.94,Math.atan2(door.u-u,door.v-v)))
  }
  return angle
}

function connector(a:Point,b:Point,access:Step):Step{
  const len=distance(a,b)
  return {edge:{a,b,len,start:0,total:len,r:access.edge.r,access},at:0,sign:1}
}

function walkable(world:World,a:Point,b:Point,clear:Clear){
  let last=world.ground(...a)
  const count=Math.ceil(distance(a,b)/.08)
  for(let i=1;i<=count;i++){
    const x=a[0]+(b[0]-a[0])*i/count,z=a[1]+(b[1]-a[1])*i/count
    const y=world.ground(x,z)
    if(!clear(x,z)||Math.abs(y-last)>.18)return false
    last=y
  }
  return true
}

type Passage=(a:Point,b:Point)=>boolean
function connect(world:World,point:Point,paths:FootEdge[],clear:Clear,sign:number,passage:Passage,limit=10):Step|undefined{
  const options:{len:number;end:Point;step:Step}[]=[]
  for(const edge of paths){
    if(edge.total<9)continue
    const foot=nearest(...point,edge.a,edge.b)
    const gap=distance(foot,point)
    if(gap>limit)continue
    const base=distance(foot,edge.a)
    // A perpendicular exit often runs straight into the bench. Try both
    // ends of it before giving up on this section of pavement.
    for(const shift of [0,1.8,-1.8,3.8,-3.8,6,-6]){
      const at=base+shift
      if(at<0||at>edge.len)continue
      const end:Point=shift?[edge.a[0]+(edge.b[0]-edge.a[0])*at/edge.len,edge.a[1]+(edge.b[1]-edge.a[1])*at/edge.len]:foot
      const len=distance(point,end)
      if(len<=limit)options.push({len,end,step:{edge,at,sign:shift?Math.sign(shift):sign}})
    }
  }
  options.sort((a,b)=>a.len-b.len)
  for(const {len,end,step} of options){
    const n=Math.ceil(len/.23)
    let y=world.ground(...point),ok=true
    for(let i=1;i<=n;i++){
      const x=point[0]+(end[0]-point[0])*i/n,z=point[1]+(end[1]-point[1])*i/n
      const h=world.ground(x,z)
      if(Math.abs(h-y)>.18||!clear(x,z)){ok=false;break}
      y=h
    }
    if(!ok)continue
    // Reaching the path does not imply that the first steps along it
    // are clear. Try the opposite direction before discarding this exit.
    // Use the same graph traversal as the moving pedestrian.
    if(len<2.5){
      const room=(step:Step)=>{
        const count=Math.ceil((2.5-len)/.22)
        let last=y
        for(let i=1;i<=count;i++){
          const next=advance(world,step,(2.5-len)*i/count)
          if(!next)return false
          const p=sample(next),height=world.ground(...p)
          if(!clear(...p)||Math.abs(height-last)>.18)return false
          last=height
        }
        return true
      }
      if(!room(step)){
        step.sign*=-1
        if(!room(step))continue
      }
    }
    // A long approach can end exactly at a dead end. Keep passengers
    // moving onto the pavement instead of reversing through the queue.
    if(len>=2.5&&!advance(world,step,.83)){
      step.sign*=-1
      if(!advance(world,step,.83))continue
    }
    if(len<.001)return step
    // This connector belongs to one pedestrian. Splitting the mapped
    // way here would change route seeds and create permanent junctions.
    if(passage(point,end))return connector(point,end,step)
    // A clipped corner can leave no second footway within reach. Try a
    // short deviation on either side and verify both legs independently.
    const dx=(end[0]-point[0])/len,dz=(end[1]-point[1])/len
    for(const width of [.16,-.16,.32,-.32,.65,-.65,1.3,-1.3])for(const t of [.2,.5,.8]){
      const via:Point=[point[0]+t*len*dx-width*dz,point[1]+t*len*dz+width*dx]
      if(passage(point,via)&&passage(via,end)&&walkable(world,point,via,clear)&&walkable(world,via,end,clear))
        return connector(point,via,connector(via,end,step))
    }
  }
}

function platformClearance(stop:BoardingPoint,free:Clear){
  const {detail,angle}=stop,at=frame(detail)
  const clear=(x:number,z:number)=>!detailBlocked(detail,x,z,.35)&&free(x,z)
  // A tangent can clip the post between two terrain samples. Test the
  // full connector against the same fixture radii used during movement.
  const fixtures=[...stopFixtures(detail),...pavilionWalls(detail)].map(f=>({p:at(f.u,f.v),r:f.radius+.35}))
  const c=Math.cos(angle),s=Math.sin(angle)
  const [cx,cz]=at(0,benchBounds.centre)
  const passage:Passage=(a,b)=>{
    if(fixtures.some(({p,r})=>distance(p,nearest(...p,a,b))<r))return false
    if(!detail.stop?.bench||latticeStop(detail.id))return true
    // Separate the segment from the expanded bench on its two local
    // axes and the segment normal. This catches even a grazing corner.
    const x=(a[0]+b[0])/2-cx,z=(a[1]+b[1])/2-cz
    const dx=(b[0]-a[0])/2,dz=(b[1]-a[1])/2
    const u=x*c+z*s,v=z*c-x*s,du=dx*c+dz*s,dv=dz*c-dx*s
    const w=benchBounds.halfWidth+.35,d=benchBounds.halfDepth+.35
    return Math.abs(u)>=w+Math.abs(du)||Math.abs(v)>=d+Math.abs(dv)||
      Math.abs(u*dv-v*du)>=w*Math.abs(dv)+d*Math.abs(du)
  }
  return {clear,passage}
}

// Find a landing on the pavement and a continuous route away from it.
// Only the short stretch from the open door may cross the road margin.
export function exitPath(world:World,stop:BoardingPoint,paths:FootEdge[],door:Point,car:Pick<Motorist,'u'|'v'>,
  free:Clear,footway:Clear,sign:number){
  const {clear,passage}=platformClearance(stop,footway)
  const [x,z]=door
  if(!free(x,z))return
  for(const across of [1.2,1.65,2.1,2.6,3.2,3.8]){
    for(const shift of [0,sign,-sign,2*sign,-2*sign]){
      const p:Point=[x-car.v*across+car.u*shift,z+car.u*across+car.v*shift]
      if(!clear(...p)||!passage(door,p)||!walkable(world,door,p,free))continue
      const step=connect(world,p,paths,clear,sign,passage,13)
      if(step){
        const exit=connector(door,p,step)
        exit.edge.fromDoor=true
        return exit
      }
    }
  }
}

export function waitingPlaces(world:World,stop:BoardingPoint,paths:FootEdge[],cars:readonly Motorist[],free:Clear){
  const {id,angle,kerb,detail}=stop
  const spec=platform(detail.id),at=frame(detail),open=doors(stop,cars)
  const {clear,passage}=platformClearance(stop,free)
  const positions=spec?[-3.1,2.47,2.25,5.96,-6.32]:[-1.36,1.27,-2.79,3.14]
  const out:{step:Step;x:number;z:number;seed:number;jersey:number;seated:boolean;face:number;look:number;stop:BoardingPoint}[]=[]
  // Use the slot, not the order of visible passengers. Two is coprime
  // to this nine-colour cycle, so every seat and kerb slot stays distinct.
  const shirt=(slot:number)=>((Math.imul(id,0x85ebca6b)>>>16)+2*slot)%9
  // Reserve one place on the actual 3.4 m bench. The point represents
  // planted feet, not the pelvis. Avoid rucksacks against the backrest.
  if(detail.stop?.bench&&(spec||id%3===0)){
    const seed=((id^0x5a919e27)>>>0)&0x7fffffff
    const seatedSeed=seed+((seed>>>6)%3===0?64:0)
    const side=seed%2?1:-1
    for(const u of [side*.84,-side*.84]){
      const p=at(u,.247)
      if(!clear(...p)||Math.abs(world.ground(...p)-world.height(...detail.p[0]))>.027)continue
      let step=connect(world,p,paths,clear,side,passage)
      if(!step){
        // Walk past the end first when the footpath lies behind the seat.
        const end=at(Math.sign(u)*2.26,.41)
        if(!passage(p,end)||!walkable(world,p,end,clear))continue
        const exit=connect(world,end,paths,clear,side,passage)
        if(!exit)continue
        step=connector(p,end,exit)
      }
      out.push({step,x:p[0],z:p[1],seed:seatedSeed,jersey:shirt(0),seated:true,face:-angle,look:-angle,stop})
      break
    }
  }
  for(const [i,u] of positions.entries()){
    const seed=(id^Math.imul(i+1,0x85ebca6b))>>>0
    // A narrow shelter may have a fenced rear with access only around
    // the end. Try the outer spots only if the inner ones are obstructed.
    if(spec&&Math.abs(u)>spec.bays*bayWidth/2)continue
    if(!spec&&(i===1&&seed%3===0||i>=2&&out.length))continue
    const jitter=random(seed)()
    const front=Math.min(kerb-.82,5.4)
    const depth=spec&&i===2?.48:front-jitter*.43
    for(const v of [Math.max(.25,depth),.54,.26]){
      const p=at(u+.32*(jitter-.5),v)
      if(!clear(...p))continue
      const step=connect(world,p,paths,clear,seed%2?1:-1,passage)
      if(!step)continue
      const look=-angle+.19+(jitter-.5)*.86
      const face=faceService(stop,...p,open,look)
      out.push({step,x:p[0],z:p[1],seed,jersey:shirt(i+1),face,look,stop,seated:false})
      break
    }
  }
  return out
}
