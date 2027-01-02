import {RainDrive} from './rainDrive.ts'
import type {Edge,Cell,World} from './geography.ts'
import {Suspension} from './suspension.ts'
import {crossesHump} from './roadHumps.ts'
import {finishFor} from './roadFinish.ts'

// A tram line gives one short pulse as the car crosses the track centre.
// Ignore elevated lines and travel parallel to the rails.
const tracks=new WeakMap<Cell,Edge[]>()
function crossesTrack(cell:Cell,x:number,z:number,dx:number,dz:number){
  let lines=tracks.get(cell)
  if(!lines){
    lines=cell.edges.filter(e=>e.r.type==='tram'&&!e.r.bridge)
    tracks.set(cell,lines)
  }
  for(const {a,b} of lines){
    const u=b[0]-a[0],v=b[1]-a[1],det=dx*v-dz*u
    if(!det)continue
    const t=((a[0]-x)*v-(a[1]-z)*u)/det
    if(t<=0||t>1)continue
    const s=((a[0]-x)*dz-(a[1]-z)*dx)/det
    if(s>=0&&s<=1)return true
  }
  return false
}

// Both listeners read this state without consuming it. A frame may contain
// several physics ticks or none, and a collision can cancel requested travel.
export class RoadContact{
  readonly rain=new RainDrive()
  surface='asphalt'
  distance=0
  joints=0
  readonly suspension=new Suspension()
  kick=1
  update(edge:Edge|undefined,paved:boolean,cell:Cell|undefined,x:number,z:number,dx:number,dz:number,motion?:{
    yaw:number;world?:World;dt:number;model:number;turn:number
  }){
    const world=motion?.world
    this.surface=edge?(edge.r.surface==='metal'?'metal':finishFor(edge.r)):paved?'asphalt':'grass'
    if(motion){
      const {dt,model,yaw,turn}=motion
      const hits=this.suspension.update(edge?.r,model,dt,x,z,dx,dz,yaw,turn)
      if(hits&&(dx||dz)){
        // Negative kicks are resolved wheel strikes. Let the boom dip
        // briefly on top of the slower physical pitch and roll.
        this.kick=-Math.min(3.8,2.35*this.suspension.impact)
        this.joints+=hits
      }
    }
    if(!dx&&!dz)return
    this.distance+=Math.hypot(dx,dz)
    if(world&&this.surface==='asphalt'&&edge&&crossesHump(world,x,z,dx,dz)){
      this.kick=1.65
      this.joints++
      return
    }
    if(!edge?.r.bridge&&cell?.edges&&crossesTrack(cell,x,z,dx,dz)){
      this.kick=1
      this.joints++
      return
    }
    // The slab mask in wear.ts repeats a 22 cm seam and 2.16 m gap.
    // For ordinary concrete, assume a four metre panel. Project along the
    // road so changing lanes doesn't generate transverse impacts.
    const spacing=this.surface==='plates'?2.38:this.surface==='concrete'?4:0
    if(!spacing||!edge)return
    const {a,b,len,start}=edge
    const u=(b[0]-a[0])/len,v=(b[1]-a[1])/len
    const from=start+(x-a[0])*u+(z-a[1])*v
    const to=from+dx*u+dz*v
    const count=Math.abs(Math.floor(to/spacing)-Math.floor(from/spacing))
    if(count)this.kick=1
    this.joints+=count
  }
}
