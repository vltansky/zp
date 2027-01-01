import type * as T from 'three'
import type {World} from '../geography.ts'
import {random} from '../geography.ts'
import {pedestrianLimit,type FootTraffic,type Person} from '../footTraffic.ts'
import {castSeed,customer} from '../games/customers.ts'
import {cafeBench,cafes,cafeTables,counter,grills,lanes,length,spot,stalls,stands,taken,type Side} from './plan.ts'
import {throngRoom} from './mode.ts'

// The visitors. The nearest are drawn with faces like any passer-by, the rest
// as one mass, so a full road costs a few draws. Nobody is sent to other
// players: everyone sees a crowd of their own.
type Stroller={person:Person;side:Side;s:number;out:number;dir:1|-1}
const pace=.85,from=14
/** A seated body is placed by its feet, this far in front of the seat. */
const sitting=.3

export function visitors(w:World,foot:FootTraffic){
  const r=random(1770),all:Person[]=[],strollers:Stroller[]=[]
  const person=(x:number,z:number,yaw:number,seed:number,white=false)=>{
    const p=customer(w,seed,x,z,yaw,white?1:undefined)
    // October clothes: whatever the passer-by would wear.
    if(!white)p.garb=undefined
    p.phase=r();p.waiting=.65
    all.push(p)
    return p
  }
  const stand=(side:Side,s:number,out:number,turn:number,seed:number,white=false)=>{
    const p=spot(side,s,out)
    return person(p.x,p.z,p.yaw+turn,seed,white)
  }
  const room=throngRoom,share=room/760
  for(const [i,t] of stalls.entries()){
    if(share<1&&i%3)continue
    // The seller looks at the road, the buyers at the goods.
    stand(t.side,t.s+(r()-.5)*1.2,t.out-.05,(r()-.5)*.5,castSeed(3100+i*53,{woman:i%3>0}),i%2===0)
    for(let k=0,n=Math.floor(r()*3.2);k<n;k++)stand(t.side,t.s-.8+k*1.1+r()*.4,t.out-counter.ahead-.95-r()*.25,Math.PI+(r()-.5)*.7,5200+i*97+k*31)
  }
  for(const [i,it] of stands.entries()){
    if(it.kind==='stage'){
      for(let k=0;k<Math.round(44*share);k++){
        const row=Math.floor(k/9)
        stand('river',it.s+(k%9-4)*1.05+(r()-.5)*.4,it.out-it.depth-1.5-row*1.05-r()*.3,Math.PI+(r()-.5)*.4,7100+k*61)
      }
      continue
    }
    // A seller in each window.
    if(it.kind==='hut')for(const u of [-1,1])stand('river',it.s+u*it.half/2+.15,it.out-it.depth+.85,(r()-.5)*.3,castSeed(8100+i*59+u*23,{woman:true}))
    for(let k=0;k<4;k++)stand('river',it.s-it.half*.6+k*it.half*.4+r()*.3,it.out-it.depth*1.6-1.1-r()*.5,Math.PI+(r()-.5)*.6,8300+i*211+k*47)
  }
  for(const [i,c] of cafes.entries())if(i%2)for(let k=0;k<3;k++)stand('river',c.s-1+k,c.out-c.size/2-.9-r()*.3,r()*6.28,9400+i*73+k*41)
  // Two of three places at the tables are taken.
  for(const [i,c] of cafes.entries())for(const [j,t] of cafeTables.entries())for(const u of [-.55,.55])for(const v of [-1,1]){
    if(!taken(c.s,t.x,t.z,u,v)||share<1&&(i+j)%2)continue
    const p=spot('river',c.s,c.out),x=t.x+u,z=t.z+v*(cafeBench-sitting),cos=Math.cos(p.yaw),sin=Math.sin(p.yaw)
    const w=person(p.x+cos*x+sin*z,p.z-sin*x+cos*z,p.yaw+(v>0?Math.PI:0),12400+i*311+j*53+(u>0?17:0)+(v>0?7:0))
    w.seated=true;w.waiting=9000
  }
  // Singers on the stage.
  const stage=stands.find(s=>s.kind==='stage')!
  for(let k=0;k<3;k++){
    const w=stand('river',stage.s+(k-1)*1.3,stage.out+.2,(k-1)*-.15,castSeed(15100+k*77,{woman:k!==1}),true)
    w.y+=.49
  }
  for(const [i,g] of grills.entries())stand(g.side,g.s,g.out+.75,(r()-.5)*.4,castSeed(9900+i*59,{cap:i%2>0}))
  const walking=Math.max(0,room-all.length)
  for(let i=0;i<walking;i++){
    const side:Side=i%2?'park':'river',lane=Math.floor(i/2)%lanes.length,[out,dir]=lanes[lane]
    const count=Math.ceil(walking/2/lanes.length),n=Math.floor(i/2/lanes.length),run=length[side]-2*from
    const s=from+run*((n+.5+(r()-.5)*.5)/count),p=person(0,0,0,11000+i*37)
    p.waiting=0;p.blend=1;p.speed=pace
    strollers.push({person:p,side,s,out:out+(r()-.5)*.25,dir})
  }
  const far=new Map<Person,number>()
  let clock=0,near:Person[]=[]
  const place=(q:Stroller,dt:number,me:{x:number;z:number})=>{
    const run=length[q.side]-2*from
    q.s+=q.dir*pace*dt
    if(q.s<from)q.s+=run
    if(q.s>from+run)q.s-=run
    const p=spot(q.side,q.s,q.out),b=q.person,dx=p.x-me.x,dz=p.z-me.z,d=Math.hypot(dx,dz)
    // Give way to the player instead of walking through them.
    const push=d<.95&&d>.01?(.95-d)/d:0
    b.x=p.x+dx*push;b.z=p.z+dz*push
    b.y=w.ground(b.x,b.z)
    b.heading=Math.atan2(p.u*q.dir,p.v*q.dir)
    b.phase+=pace*dt/b.scale
  }
  const leave=()=>{
    for(const p of near){const i=foot.cast.indexOf(p);if(i>=0)foot.cast.splice(i,1)}
    near=[];foot.throng.length=0
  }
  const middle=spot('river',length.river/2,0)
  return (cam:T.PerspectiveCamera,me:{x:number;z:number},dt:number)=>{
    if(Math.hypot(cam.position.x-middle.x,cam.position.z-middle.z)>length.river/2+420){
      if(near.length||foot.throng.length)leave()
      return
    }
    for(const q of strollers)place(q,dt,me)
    for(const p of all)if(p.waiting)p.rest=(p.rest+dt/(6+p.seed%24*.11))%1
    clock-=dt
    if(clock>0&&near.length)return
    clock=.25
    const before=new Set(near)
    leave()
    const e=cam.matrixWorld.elements
    for(const p of all){
      const dx=p.x-cam.position.x,dz=p.z-cam.position.z,d=Math.hypot(dx,dz,p.y-cam.position.y)
      // People behind the camera need no face.
      far.set(p,d*(dx*-e[8]+dz*-e[10]<-2?3:1)*(before.has(p)?.93:1))
    }
    const order=[...all].sort((a,b)=>far.get(a)!-far.get(b)!),limit=Math.floor(pedestrianLimit*.9)
    near=order.slice(0,limit).filter(p=>far.get(p)!<60)
    foot.cast.push(...near)
    foot.throng.push(...order.slice(near.length))
  }
}
