// Two pages of one crash. Each has real player physics, the real receiver of the
// other player and the real collisions, joined by a delayed link with the
// relay's batches. Nothing but ordinary poses goes between them.
import * as T from 'three'
import {cityActors} from '../src/cityActors.ts'
import {Player} from '../src/motion.ts'
import {goMeter} from '../src/peerDrive.ts'
import {peerCollision} from '../src/peerCollision.ts'
import {stage} from './peerJumps.mjs'

export const flat=()=>({crossingAt:()=>undefined,street:()=>({edge:{r:{w:10}},d:0}),ground:()=>0,height:()=>0,wall:()=>false,wet:()=>false})
/** `dumb` is a page from before the collisions. `input(t)` returns [gas, wheel, handbrake]. */
export function page({x=0,z=0,yaw=0,speed=0,model=3,drive=true,input=()=>[0,0],dumb=false,ghost=()=>false,borrowed},clock){
  const p=new Player(flat()),told=[]
  Object.assign(p,{x,z,yaw,speed,drive,model,borrowed})
  const body=new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial()),cam=new T.PerspectiveCamera()
  const source=new T.Group(),clips=['Idle','Walk','Run'].map(name=>new T.AnimationClip(name,1,[]))
  source.add(body.clone())
  const actors=cityActors(new T.Scene(),cam,Array(12).fill(body),source,clips,()=>false)
  const solids=peerCollision(p,what=>told.push(what)),meter=goMeter()
  if(!dumb)p.peers=solids
  let seq=0,due=0,other
  return {p,told,mail:[],
    get seen(){const o=actors.group.children[0];return o&&{x:o.position.x,z:o.position.z}},
    frame(dt,t,delay,stalled,wire=drive?model:-1){
      while(this.mail.length&&this.mail[0].at<=t)actors.receive('peer',other=this.mail.shift().pose)
      const [gas,wheel,brake=false]=input(t/1000)
      p.steering=!!(gas||wheel||brake)
      if(ghost(t/1000)!==p.ghost){if(p.ghost)p.protection.stop(0);else p.protection.spawn()}
      for(let k=0;k<2;k++)p.tick(dt/2,gas,wheel,false,brake,false)
      const go=meter.frame(p,dt,p.drive)
      let pose
      if(t>=due&&!stalled){
        due=t+50
        pose={type:'pose',x:p.x,y:0,z:p.z,yaw:Math.atan2(Math.sin(p.yaw),Math.cos(p.yaw)),model:wire,...go&&{go,lag:delay},
          ...p.ghost&&{ghost:true},seq:++seq,jump:seq===1,sent:Math.round(t)}
      }
      cam.position.set(p.x,90,p.z)
      actors.frame(dt,clock.ms,delay,new Map(),'me',new Map(),new T.Vector3(),2,false)
      if(!dumb)solids.frame(other&&!other.ghost&&other.model>=0?[['peer',other.model]]:[],name=>actors.solid(name,clock.ms),dt)
      return pose
    }}
}
/** Runs both pages and calls `each` after every pair of frames. */
export function meet(a,b,{seconds=4,delay=35,hz=60,offset=7,stall=[9,9]},each=()=>{}){
  return stage(clock=>{
    const base=clock.ms,pages=[page(a,clock),page(b,clock)],dt=1/hz
    const before=pages.map(({p})=>({x:p.x,z:p.z}))
    let gap=Infinity
    for(let f=1;f<seconds*hz;f++){
      for(const [i,me] of pages.entries()){
        const t=f*1000*dt+i*offset
        clock.ms=base+t
        const silent=i===1&&t>=stall[0]*1000&&t<stall[1]*1000
        const pose=me.frame(dt,t,delay,silent)
        if(pose)pages[1-i].mail.push({at:Math.ceil((t+delay)/25)*25+delay,pose})
      }
      const [{p},{p:q}]=pages
      let near=Infinity
      for(const i of p.discs)for(const j of q.discs)near=Math.min(near,Math.hypot(p.x+i*Math.sin(p.yaw)-q.x-j*Math.sin(q.yaw),p.z-i*Math.cos(p.yaw)-q.z+j*Math.cos(q.yaw)))
      gap=Math.min(gap,near-p.girth-q.girth)
      each(pages,f*dt)
    }
    return {pages,gap,before,speeds:pages.map(({p})=>Math.hypot(p.speed,p.side))}
  })
}
