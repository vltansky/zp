import {gear} from './handheld.ts'
import {longBody} from './bulk.ts'
import {opening,stance,floor as busFloor} from './boarding.ts'
import {trolleyDoors} from './busDoors.ts'
import {advance,clearFootway,footPaths,heading,sample,type FootEdge,type Step} from './footPaths.ts'
import {nearest,type World} from './geography.ts'
import {strides} from './stride.ts'
import {halfWidth,tramDoors,type Tram} from './trams.ts'
import type {Person} from './footTraffic.ts'
import type {Motorist} from './traffic.ts'
import type {Point} from './types.ts'

// People get on and off trams, trolleybuses and whatever bus the player
// drives (#798). boarding.ts seats riders in the buses and vans of the street,
// where they stay in view. Here they step in and are gone, and others step out.
// Every player has trams of their own, so nobody shares these people online.

type Vehicle=Tram|Motorist
// Doors along the body, on its right side. `line` is where the body ends.
export type Stand={on:Vehicle;x:number;z:number;u:number;v:number;doors:readonly number[];line:number;sill:number;keep:()=>void}
type Visit={out:number;wait:number;boarded:number;door:number}
type Rider={w:Person;from?:Person;on:Vehicle;phase:'to'|'up'|'down'|'away';t:number;a:Point;b:Point;low:number;high:number;step?:Step}
export type Crowd={
  people:Person[];riders:Person[]
  // A follower sees the people of somebody else's street and may only hide them.
  following:boolean
  hide?:(w:Person,hidden:boolean)=>void
}
type Observer={x:number;z:number;yaw:number;drive:boolean;belowStreet?:boolean}

const near=75,reach=9,pace=1.32,climb=.8,seats=28,most=5,limit=10
const longDoors=trolleyDoors.map(([x])=>x)
// A way into a vehicle has no slope of its own, see crowd.ts.
const stairs={crossing:{run:()=>undefined}} as unknown as FootEdge
const ease=(t:number)=>t*t*(3-2*t)
// How many are inside. The player can count on a few when taking a bus.
// Keyed by the service of a bus, which the player's copy keeps.
const aboard=new WeakMap<object,number>()
export const ridersIn=(key:object,seed=4)=>{
  let n=aboard.get(key)
  if(n===undefined)aboard.set(key,n=3+Math.abs(seed)%7)
  return n
}
const keyOf=(v:Vehicle)=>'tram' in v?v:v.service!

export function tramStand(t:Tram):Stand|undefined{
  if(t.door<.99||t.speed||t.drift)return
  return {on:t,x:t.x,z:t.z,u:t.u,v:t.v,doors:tramDoors,line:halfWidth,sill:.92,keep:()=>{if(!t.driver)t.dwell=Math.max(t.dwell,1.8)}}
}
export function busStand(c:Motorist,mine=false):Stand|undefined{
  const s=c.service
  if(!s||s.door<.99||c.speed>.05||!mine&&(!longBody(s)||s.terminal))return
  const long=longBody(s)
  return {on:c,x:c.x,z:c.z,u:c.u,v:c.v,doors:long?longDoors:[opening(s.coach)],line:long?1.25:stance(s.coach)-.32,
    sill:long?.6:busFloor(s.coach),keep:()=>{if(s.atStop!==undefined)s.remaining=Math.max(s.remaining,1.1)}}
}
export function collectStands(out:Stand[],mine:Motorist|undefined,cars:readonly Motorist[],trams:readonly Tram[]){
  out.length=0
  if(mine){const s=busStand(mine,true);if(s)out.push(s)}
  for(let i=0;i<cars.length;i++){const s=busStand(cars[i]);if(s)out.push(s)}
  for(let i=0;i<trams.length;i++){const s=tramStand(trams[i]);if(s)out.push(s)}
  return out
}

export class Riders{
  private list:Rider[]=[]
  private visits=new Map<object,Visit>()
  private readonly open=new Set<object>()
  private count=0
  private world:World
  private blocked:(x:number,z:number,r:number)=>boolean
  constructor(world:World,blocked:(x:number,z:number,r:number)=>boolean){this.world=world;this.blocked=blocked}
  clear(crowd:Crowd){
    if(!this.list.length&&!this.visits.size)return
    for(const r of this.list)if(r.from)crowd.hide?.(r.from,false)
    this.list.length=0;this.visits.clear();crowd.riders.length=0
  }
  frame(p:Observer,stands:readonly (Stand|undefined)[],crowd:Crowd,dt:number){
    if(dt<=0)return
    if(!stands.length&&!this.list.length&&!this.visits.size){
      if(crowd.riders.length)crowd.riders.length=0
      return
    }
    const open=this.open
    open.clear()
    for(let i=0;i<stands.length;i++){
      const s=stands[i]
      if(!s||Math.hypot(s.x-p.x,s.z-p.z)>near)continue
      const key=keyOf(s.on)
      open.add(key)
      let visit=this.visits.get(key)
      if(!visit){
        const inside=ridersIn(key,s.on.seed)
        this.visits.set(key,visit={out:Math.min(inside,1+(Math.abs(s.on.seed)+Math.round(s.x))%3),wait:.25,boarded:0,door:0})
      }
      visit.wait-=dt
      if(visit.wait>0)continue
      visit.wait=.45
      if(visit.out>0){
        visit.out--
        this.alight(s,visit,p)
      }else if(visit.boarded<most&&ridersIn(key)<seats&&this.invite(s,crowd,p))visit.boarded++
    }
    if(this.visits.size)for(const key of this.visits.keys())if(!open.has(key))this.visits.delete(key)
    for(let i=0;i<stands.length;i++){
      const s=stands[i]
      if(s&&this.list.some(r=>r.on===s.on&&r.phase!=='away'))s.keep()
    }
    let keep=0
    for(let i=0;i<this.list.length;i++){
      const r=this.list[i]
      if(this.move(r,stands,crowd,p,dt))this.list[keep++]=r
    }
    this.list.length=keep
    crowd.riders.length=0
    for(let i=0;i<keep;i++)crowd.riders.push(this.list[i].w)
  }
  // Just outside a door, and the middle of the vehicle behind it.
  private door(s:Stand,along:number){
    const at=(side:number):Point=>[s.x+s.u*along-s.v*side,s.z+s.v*along+s.u*side]
    return {out:at(s.line+.42),inside:at(Math.max(.2,s.line-.75))}
  }
  // Nobody steps out into a wall, a parked car or the player.
  private room(x:number,z:number,p:Observer){
    return !this.world.wall(x,z,.3)&&!this.world.wet(x,z)&&!this.blocked(x,z,.28)&&
      (p.belowStreet||Math.hypot(p.x-x,p.z-z)>(p.drive?0:.7))
  }
  private line(a:Point,b:Point,p:Observer,skip=0){
    const d=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.ceil(d/.3))
    let y=this.world.ground(...a)
    for(let i=0;i<=n;i++){
      const x=a[0]+(b[0]-a[0])*i/n,z=a[1]+(b[1]-a[1])*i/n,h=this.world.ground(x,z)
      if(Math.abs(h-y)>.24||d*i/n>skip&&!this.room(x,z,p))return false
      y=h
    }
    return true
  }
  // The pavement to walk off on, straight from the door.
  private way(x:number,z:number,p:Observer):Step|undefined{
    let best:{d:number;step:Step}|undefined
    for(const e of footPaths(this.world,[x,z],14)){
      if(e.total<9)continue
      const foot=nearest(x,z,e.a,e.b),d=Math.hypot(foot[0]-x,foot[1]-z)
      if(d>13||best&&d>=best.d||!clearFootway(this.world,...foot)||!this.line([x,z],foot,p))continue
      const at=Math.hypot(foot[0]-e.a[0],foot[1]-e.a[1])
      best={d,step:{edge:e,at,sign:at>e.len/2?-1:1}}
    }
    if(!best)return
    const {step,d}=best,b=sample(step)
    if(d<.05)return step
    return {edge:{a:[x,z],b,len:d,start:0,total:d,r:step.edge.r,access:step,fromDoor:true},at:0,sign:1}
  }
  private alight(s:Stand,visit:Visit,p:Observer){
    if(this.list.length>=limit)return
    for(let i=0;i<s.doors.length;i++){
      const along=s.doors[(visit.door+i)%s.doors.length],{out,inside}=this.door(s,along)
      if(!this.room(...out,p)||this.list.some(r=>r.phase!=='away'&&Math.hypot(r.w.x-out[0],r.w.z-out[1])<.8))continue
      const step=this.way(...out,p)
      if(!step)continue
      visit.door+=i+1
      const key=keyOf(s.on),seed=(Math.imul(s.on.seed^++this.count,0x9e3779b1)>>>0)&0x7fffffff
      aboard.set(key,ridersIn(key)-1)
      const low=this.world.ground(...out),cruise=1.1+seed%40/100
      const w:Person={edge:stairs,at:0,sign:1,...gear(seed),seed,x:inside[0],z:inside[1],y:low+s.sill,heading:Math.atan2(-s.v,s.u),
        speed:0,phase:seed%97/97,rest:seed%89/89,metres:0,pause:0,scale:.92+seed%13/100,blend:0,cruise,stride:strides[1],waited:true}
      this.list.push({w,on:s.on,phase:'down',t:0,a:inside,b:out,low,high:low+s.sill,step})
      return
    }
  }
  private invite(s:Stand,crowd:Crowd,p:Observer){
    if(this.list.length>=limit)return false
    const tram='tram' in s.on
    let best=reach,who:Person|undefined,to:Point|undefined,way:Point|undefined
    for(const w of crowd.people){
      if(w.seated||w.ride||w.reaction||w.post||w.visit||w.pivot||w.edge?.crossing||w.edge?.zebra||w.chat)continue
      // A queue waits for anything. Passers-by only now and then stop for a tram.
      const queued=w.waiting!==undefined&&w.waiting>0
      if(!queued&&(!tram||w.waited||w.seed%5>1))continue
      if(Math.abs(w.x-s.x)>18||Math.abs(w.z-s.z)>18||(w.x-s.x)*-s.v+(w.z-s.z)*s.u<s.line)continue
      if(this.list.some(r=>r.from===w||r.from?.seed===w.seed))continue
      for(const along of s.doors){
        const {out,inside}=this.door(s,along),d=Math.hypot(out[0]-w.x,out[1]-w.z)
        if(d>=best||Math.abs(this.world.ground(...out)-w.y)>.6||!this.line([w.x,w.z],out,p,.4))continue
        best=d;who=w;to=out;way=inside
      }
    }
    if(!who||!to||!way)return false
    // The person who walked up is drawn from here on and no longer in the street.
    const w:Person={...who,edge:who.edge,waiting:undefined,stop:undefined,look:undefined,doing:undefined,lead:0}
    if(crowd.following)crowd.hide?.(who,true)
    else crowd.people.splice(crowd.people.indexOf(who),1)
    this.list.push({w,from:who,on:s.on,phase:'to',t:0,a:[w.x,w.z],b:to,low:this.world.ground(...to),high:this.world.ground(...to)+s.sill})
    return true
  }
  private stroll(w:Person,x:number,z:number,dt:number){
    const dx=x-w.x,dz=z-w.z,d=Math.hypot(dx,dz)
    if(d>1e-4){
      const a=Math.atan2(dx,dz)-w.heading
      w.heading+=Math.atan2(Math.sin(a),Math.cos(a))*(1-Math.exp(-dt*9))
    }
    w.x=x;w.z=z;w.metres+=d;w.phase+=d/w.scale
    w.speed=d/dt;w.blend+=(Math.min(1,w.speed/1.06)-w.blend)*(1-Math.exp(-dt*9))
  }
  private move(r:Rider,stands:readonly (Stand|undefined)[],crowd:Crowd,p:Observer,dt:number):boolean{
    const {w}=r,stand=stands.find(s=>s?.on===r.on)
    if(r.phase==='to'){
      const d=Math.hypot(r.b[0]-w.x,r.b[1]-w.z)
      // The doors shut or the vehicle went. Whoever is still outside stays.
      if(!stand){return this.stay(r,crowd,p)}
      const go=Math.min(d,pace*dt),x=d?w.x+(r.b[0]-w.x)*go/d:w.x,z=d?w.z+(r.b[1]-w.z)*go/d:w.z
      // One at a time through a door, and never through the player.
      const held=!p.drive&&Math.hypot(p.x-x,p.z-z)<.6||
        d<1.3&&this.list.some(o=>o!==r&&(o.phase==='up'||o.phase==='down')&&Math.hypot(o.b[0]-r.b[0],o.b[1]-r.b[1])+Math.hypot(o.a[0]-r.b[0],o.a[1]-r.b[1])<2.6)
      if(held){this.stroll(w,w.x,w.z,dt);return true}
      this.stroll(w,x,z,dt)
      w.y=this.world.ground(w.x,w.z)
      if(d>.03)return true
      const inside=this.door(stand,stand.doors.reduce((a,b)=>{
        const near=(along:number)=>{const {out}=this.door(stand,along);return Math.hypot(out[0]-w.x,out[1]-w.z)}
        return near(a)<near(b)?a:b
      })).inside
      r.phase='up';r.t=0;r.a=[w.x,w.z];r.b=inside;w.edge=stairs
      return true
    }
    if(r.phase==='up'||r.phase==='down'){
      r.t=Math.min(1,r.t+dt/climb)
      const k=ease(r.t),x=r.a[0]+(r.b[0]-r.a[0])*k,z=r.a[1]+(r.b[1]-r.a[1])*k
      this.stroll(w,x,z,dt)
      const lift=Math.max(0,Math.min(1,r.phase==='up'?k*1.5:1.5*(1-k)))
      w.y=r.low+(r.high-r.low)*lift
      if(r.t<1)return true
      if(r.phase==='up'){
        const key=keyOf(r.on)
        aboard.set(key,ridersIn(key)+1)
        // Gone for good from the host's street. A mirror forgets by itself.
        return false
      }
      return this.leave(r,crowd)
    }
    // Only a follower's own people are left here.
    const next=r.step&&advance(this.world,r.step,w.cruise*dt)
    if(!next)return Math.hypot(w.x-p.x,w.z-p.z)<60
    const [x,z]=sample(next)
    if(!p.drive&&Math.hypot(p.x-x,p.z-z)<.7)this.stroll(w,w.x,w.z,dt)
    else{r.step=next;this.stroll(w,x,z,dt)}
    w.y=this.world.ground(w.x,w.z)
    r.t+=dt
    const dx=w.x-p.x,dz=w.z-p.z,d=Math.hypot(dx,dz)
    return d<85&&!(r.t>12&&d>14&&dx*Math.sin(p.yaw)-dz*Math.cos(p.yaw)<0)
  }
  // Off the steps and on along the pavement, as anybody else there.
  private leave(r:Rider,crowd:Crowd):boolean{
    const {w,step}=r
    w.y=r.low
    if(crowd.following||!step){r.phase='away';r.t=0;w.edge=step?.edge??w.edge;return true}
    Object.assign(w,step)
    crowd.people.push(w)
    return false
  }
  private stay(r:Rider,crowd:Crowd,p:Observer):boolean{
    const {w}=r
    r.step=this.way(w.x,w.z,p)
    r.low=this.world.ground(w.x,w.z)
    if(!r.step&&!crowd.following){
      crowd.people.push({...r.from!,x:w.x,z:w.z,y:r.low,heading:w.heading})
      return false
    }
    return this.leave(r,crowd)
  }
}
