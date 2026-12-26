import * as T from 'three'
import type {World} from '../geography.ts'
import {advance,along,carriage,cars,consist,engine,heading,hidden,mouths,outbound,places,railTop,stand,turnBack,type Path} from './plan.ts'

// The children's train. It needs no traffic slot: one engine, four carriages,
// always on its own line. The models load when somebody comes near.
const near=620
// The real loop takes most of an hour. Out of sight the train turns back early,
// so somebody waiting at the station sees it again within a few minutes.
const unseen=440
type Body={x:number;z:number;u:number;v:number;half:number;shown:boolean}
export interface Observer{x:number;z:number;y?:number}

export class ChildTrain{
  readonly group=new T.Group()
  readonly state=consist()
  readonly bodies:Body[]=Array.from({length:cars+1},(_,i)=>({x:0,z:0,u:1,v:0,half:(i?carriage:engine)/2-.35,shown:false}))
  private meshes?:T.Mesh[]
  private loading=false
  private world:World
  private blocked:(x:number,z:number,r:number)=>boolean
  private present:boolean
  constructor(world:World,blocked:(x:number,z:number,r:number)=>boolean){
    this.world=world;this.blocked=blocked
    this.group.name='children-railway-train'
    const [x,z]=along(outbound,stand),[l,t,r,b]=world.city.bounds
    this.present=x>l&&x<r&&z>t&&z<b
    this.pose()
  }
  private pose(){
    const {engine:[track,at],carriages}=places(this.state)
    this.place(this.bodies[0],track,at,heading(this.state))
    for(const [i,[track,at]] of carriages.entries())this.place(this.bodies[i+1],track,at,1)
  }
  private place(b:Body,track:Path,at:number,way:number){
    const [p,q]=along(track,at-3.2),[x,z]=along(track,at+3.2),l=Math.hypot(x-p,z-q)||1
    b.x=(x+p)/2;b.z=(z+q)/2;b.u=(x-p)/l*way;b.v=(z-q)/l*way
    b.shown=!hidden(at)&&this.state.phase!=='gone'
  }
  obstacle(x:number,z:number,r:number){
    for(const b of this.bodies){
      if(!b.shown)continue
      const dx=x-b.x,dz=z-b.z
      if(Math.abs(dx)>9||Math.abs(dz)>9)continue
      const along=Math.max(0,Math.abs(dx*b.u+dz*b.v)-b.half),across=Math.max(0,Math.abs(dx*b.v-dz*b.u)-1.2)
      if(along*along+across*across<r*r)return true
    }
    return false
  }
  /** Free metres in front of the leading end. */
  private clear(p:Observer){
    const {phase}=this.state
    if(phase==='boarding'||phase==='gone'||phase==='arrived')return Infinity
    const lead=this.bodies[0]
    if(!lead.shown||Math.hypot(p.x-lead.x,p.z-lead.z)>60)return Infinity
    for(let d=.8;d<18;d+=1.3)if(this.blocked(lead.x+lead.u*(lead.half+d),lead.z+lead.v*(lead.half+d),1.25))return d
    return Infinity
  }
  frame(p:Observer,dt:number,camera:T.Vector3){
    if(!this.present)return
    const range=Math.hypot(camera.x-5000,camera.z-6900)
    // The clock runs on, so the train is wherever the timetable put it.
    if(dt>0){
      const s=this.state,before=s.phase
      advance(s,Math.min(dt,.1),this.clear(p))
      if(s.phase==='out'&&s.at>mouths[1]+80&&this.bodies.every(b=>Math.hypot(b.x-camera.x,b.z-camera.z)>unseen)){s.phase='gone';s.clock=0;s.speed=0}
      if(before==='gone'&&s.phase==='home')s.at=turnBack(camera.x,camera.z,unseen)
    }
    this.pose()
    this.group.visible=range<1300&&camera.y<400
    if(!this.group.visible)return
    if(!this.meshes&&!this.loading){
      this.loading=true
      void import('./model.ts').then(({trainModels,paint})=>{
        const models=trainModels()
        this.meshes=this.bodies.map((_,i)=>{
          const m=new T.Mesh(i?models.carriage:models.engine,paint)
          m.castShadow=m.receiveShadow=true
          this.group.add(m)
          return m
        })
      }).catch(()=>{this.loading=false})
    }
    if(this.meshes)for(const [i,b] of this.bodies.entries()){
      const m=this.meshes[i]
      m.visible=b.shown&&Math.hypot(b.x-camera.x,b.z-camera.z)<near
      if(!m.visible)continue
      const half=3.2,h=this.world.height,front=h(b.x+b.u*half,b.z+b.v*half),rear=h(b.x-b.u*half,b.z-b.v*half)
      m.position.set(b.x,(front+rear)/2+railTop,b.z)
      m.rotation.set(0,Math.atan2(-b.v,b.u),Math.atan2(front-rear,2*half),'YZX')
    }
  }
}
