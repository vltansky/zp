import type {Point} from '../types.ts'
import {clock} from './delivery.ts'
import type {Goals,Result} from './types.ts'

export interface Pose{x:number;z:number;yaw:number}
export interface Bay extends Pose{
  // Half width and half length of the painted box.
  w:number;l:number
  // The nose may only point along `yaw`.
  nose?:boolean
}
export interface Yard{
  start:Pose
  bay:Bay
  cones:Point[]
  hour:number
  limit:number
  gold:number
}
// The bays are free places between cars that the survey already parks in
// these yards. Only the cones are props. A planner in
// qa/gamesDriving.spec.ts drives the real car into every one of them.
export const yards:readonly Yard[]=[
  {start:{x:375.5,z:842.5,yaw:-2.44},bay:{x:358.14,z:876.6,yaw:2.27,w:1.45,l:2.65},cones:[],hour:18,limit:120,gold:55},
  {start:{x:-287,z:-1247.5,yaw:-2.47},bay:{x:-280.8,z:-1219.2,yaw:.68,w:1.35,l:2.6},cones:[],hour:9,limit:140,gold:60},
  {start:{x:-287,z:-1247.5,yaw:-2.47},bay:{x:-294.25,z:-1216.55,yaw:.68,w:1.3,l:2.6,nose:true},hour:19.3,limit:170,gold:80,
    cones:[[-294.5,-1219.1],[-295.6,-1217.65],[-296.75,-1216.25]]}
]
export const goals=(y:Yard):Goals=>['Стати в розмітку'+(y.bay.nose?' багажником до будинку':''),'Нікого не зачепити','Упоратися за '+clock(y.gold)]

const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))
// The body is the three discs that Player.free tests, 4.2 by 1.86 m.
const body={w:.93,l:2.1}
// How the car stands in the bay: offsets in the bay frame, the angle to the
// nearest accepted heading and the furthest corner, 1 at the painted line.
export function fit(bay:Bay,car:Pose){
  const s=Math.sin(bay.yaw),c=Math.cos(bay.yaw),dx=car.x-bay.x,dz=car.z-bay.z
  const along=dx*s-dz*c,side=dx*c+dz*s
  let angle=wrap(car.yaw-bay.yaw)
  if(!bay.nose&&Math.abs(angle)>Math.PI/2)angle=wrap(angle+Math.PI)
  const a=Math.abs(Math.sin(angle)),b=Math.abs(Math.cos(angle))
  // Side mirrors and bumpers may overhang the paint by the slack in w and l.
  const wide=(Math.abs(side)+body.w*b+(body.l-.35)*a)/bay.w,long=(Math.abs(along)+body.l*b+body.w*a)/(bay.l+.12)
  return {along,side,angle,out:Math.max(wide,long)}
}
const straight=.14
export const parked=(bay:Bay,car:Pose)=>{const f=fit(bay,car);return f.out<=1&&Math.abs(f.angle)<straight}

const coneRadius=.17
const discs=[0,1.17,-1.17]
export const hitsCone=(p:Pose,[x,z]:Point)=>discs.some(d=>Math.hypot(p.x+Math.sin(p.yaw)*d-x,p.z-Math.cos(p.yaw)*d-z)<body.w+coneRadius)

export const settle=1
export class Parking{
  yard:Yard
  elapsed=0
  held=0
  contacts=0
  done=false
  readonly down=new Set<number>()
  private touching=false
  constructor(yard:Yard){this.yard=yard}
  get left(){return this.yard.limit-this.elapsed}
  // `touch` is this frame's contact with anything solid in the city. Resting
  // against a bumper is one contact, not one per frame.
  frame(dt:number,car:Pose,speed:number,touch:boolean):'hit'|'cone'|'done'|'late'|undefined{
    if(this.done)return
    this.elapsed+=dt
    if(this.left<=0)return 'late'
    let event:'hit'|'cone'|undefined
    if(touch&&!this.touching){this.contacts++;event='hit'}
    this.touching=touch
    this.yard.cones.forEach((c,i)=>{
      if(!this.down.has(i)&&hitsCone(car,c)){this.down.add(i);this.contacts++;event='cone'}
    })
    if(event)return event
    if(!parked(this.yard.bay,car)||Math.abs(speed)>.12){this.held=0;return}
    this.held+=dt
    if(this.held<settle)return
    this.done=true
    return 'done'
  }
  result():Result{
    return {met:[this.done,this.done&&!this.contacts,this.done&&this.elapsed<=this.yard.gold],
      rows:[['Час',clock(this.elapsed)],['Дотики',String(this.contacts)]]}
  }
}
