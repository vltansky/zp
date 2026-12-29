import type {World} from './geography.ts'
import {settle,tip,type CrashRoll} from './crashRoll.ts'
import {carInertia,contactPatch,passShove,rotationGain,type Hull,type VehicleHit} from './carContact.ts'
import {railMass} from './impact.ts'
import type {ParkedCar} from './parking.ts'
import type {Parked} from './vehicle.ts'

// A parked car that something drove into. Its static copy, a mapped bay in
// the world cells or a kerbside or courtyard car on a page, is hidden by the
// key of its original pose, so a page rebuilt later does not restore it.
// The free body below then owns its collision and drawing.
export type Loose={rollHit?:CrashRoll;pose:Parked;x:number;z:number;yaw:number;vx:number;vz:number;spin:number}
const taken=new Set<number>()
const releasedList:Loose[]=[]
class ReleasedMap extends Map<number,Loose> {
  override set(k:number,v:Loose){
    const had=this.has(k)
    super.set(k,v)
    if(had){
      releasedList.length=0
      for(const l of this.values())releasedList.push(l)
    }else releasedList.push(v)
    return this
  }
  override delete(k:number){
    const ok=super.delete(k)
    if(ok){
      releasedList.length=0
      for(const l of this.values())releasedList.push(l)
    }
    return ok
  }
  override clear(){
    super.clear();taken.clear()
    releasedList.length=0
  }
}
export const released:Map<number,Loose>=new ReleasedMap()
const grid=20,bias=1<<20
const parkedKey=(x:number,z:number)=>(Math.round(x*grid)+bias)*2**22+Math.round(z*grid)+bias
export const isReleased=(x:number,z:number)=>(released.size>0&&released.has(parkedKey(x,z)))||(taken.size>0&&taken.has(parkedKey(x,z)))

// Discs along the body, the same three as a kerbside row's blocks.
const anchors=[-1.37,0,1.37],radius=.9
const restitution=.25
export type Hit=VehicleHit
export function parkedHull(body:Loose|Parked|ParkedCar):Hull{
  const page=Array.isArray(body),yaw=page?body[3]:body.yaw
  return {id:body,x:page?body[0]:body.x,z:page?body[2]:body.z,u:Math.cos(yaw),v:-Math.sin(yaw),
    discs:page?anchors:undefined,radius:page?.92:0,spin:'spin' in body?body.spin:0,inertia:carInertia}
}
type Observer={x:number;z:number;yaw:number;drive:boolean;trip?:unknown;belowStreet?:boolean}

function looseHitAt(lx:number,lz:number,lyaw:number,x:number,z:number,r:number){
  const u=x-lx,v=z-lz,lim=2.6+r
  if(Math.abs(u)>lim||Math.abs(v)>lim)return false
  const dx=Math.cos(lyaw),dz=-Math.sin(lyaw)
  const a=Math.max(0,Math.abs(u*dx+v*dz)-2.24)
  const b=Math.max(0,Math.abs(v*dx-u*dz)-.93)
  return a*a+b*b<r*r
}
function looseHit(l:Loose,x:number,z:number,r:number){
  return looseHitAt(l.x,l.z,l.yaw,x,z,r)
}

export class LooseCars {
  private world:World
  // Everything solid except the free bodies themselves.
  private solid:(x:number,z:number,r:number)=>boolean
  // The movable or fixed thing at a point, for passing a shove on.
  private target:(x:number,z:number,r:number,except:Loose)=>Hit|undefined
  private moving:Loose[]=[]
  constructor(world:World,solid:(x:number,z:number,r:number)=>boolean,target:(x:number,z:number,r:number,except:Loose)=>Hit|undefined){
    this.world=world;this.solid=solid;this.target=target
  }
  obstacle=(x:number,z:number,r:number,except?:Loose)=>{
    for(let i=0;i<releasedList.length;i++){
      const l=releasedList[i]
      if(l!==except&&looseHit(l,x,z,r))return true
    }
    return false
  }
  at(x:number,z:number,r:number){
    for(let i=0;i<releasedList.length;i++)if(looseHit(releasedList[i],x,z,r))return releasedList[i]
  }
  // Free a parked car on its first contact. A mapped bay builds its pose the
  // way vehicle.ts draws it; page cars hand over their drawn pose.
  release(car:ParkedCar|Parked){
    const pose:Parked=Array.isArray(car)?[...car] as Parked:this.pose(car)
    const k=parkedKey(pose[0],pose[2])
    let l=released.get(k)
    if(!l){
      l={pose,x:pose[0],z:pose[2],yaw:pose[3],vx:0,vz:0,spin:0}
      released.set(k,l)
    }
    return l
  }
  // A shoved car's live pose can be far from the page key it still owns.
  take(car:Parked){
    for(const [key,l] of released)if(l.pose===car){
      this.moving=this.moving.filter(other=>other!==l)
      released.delete(key);taken.add(key)
      return
    }
    taken.add(parkedKey(car[0],car[2]))
  }
  private pose(c:ParkedCar):Parked{
    const w=this.world,{x,z,dx,dz,yaw,seed}=c
    const grade=Math.atan2(w.height(x+dx*1.4,z+dz*1.4)-w.height(x-dx*1.4,z-dz*1.4),2.8)
    const roll=Math.atan2(w.height(x+dz*.85,z-dx*.85)-w.height(x-dz*.85,z+dx*.85),1.7)
    return [x,w.height(x,z)+.007,z,yaw,grade,seed,roll,(seed*7.99)%1]
  }
  // A velocity change (ix, iz) at the point (px, pz), like Traffic.shove.
  shove=(l:Loose,ix:number,iz:number,px:number,pz:number)=>{
    tip(l,iz*Math.cos(l.yaw)+ix*Math.sin(l.yaw))
    l.vx+=ix;l.vz+=iz
    // Spin is the rate of the heading angle atan2(dz, dx) = -yaw.
    l.spin=Math.max(-2.5,Math.min(2.5,l.spin+((px-l.x)*iz-(pz-l.z)*ix)/carInertia*rotationGain))
    if(!this.moving.includes(l))this.moving.push(l)
  }
  private touches(x:number,z:number,yaw:number,p:Observer){
    if(p.trip||p.belowStreet)return false
    if(looseHitAt(x,z,yaw,p.x,p.z,p.drive?.94:.34))return true
    if(p.drive){
      const sx=Math.sin(p.yaw)*1.17,cz=Math.cos(p.yaw)*1.17
      if(looseHitAt(x,z,yaw,p.x-sx,p.z+cz,.94))return true
      if(looseHitAt(x,z,yaw,p.x+sx,p.z-cz,.94))return true
    }
    return false
  }
  // The first thing a pose overlaps: another free body, the player or
  // anything solid. `false` means clear.
  private contact(l:Loose,x:number,z:number,yaw:number,p:Observer){
    const dx=Math.cos(yaw),dz=-Math.sin(yaw)
    // Pressed against the player, a body may still slide away from them.
    if(this.touches(x,z,yaw,p)&&!(this.touches(l.x,l.z,l.yaw,p)&&(x-p.x)**2+(z-p.z)**2>(l.x-p.x)**2+(l.z-p.z)**2))return {mass:Infinity} as Hit
    for(const a of anchors){
      const px=x+dx*a,pz=z+dz*a
      const o=this.at(px,pz,radius)
      if(o&&o!==l){
        // A body sitting on another is pushed apart, not held there.
        if(looseHit(o,l.x+dx*a,l.z+dz*a,radius))continue
        return {mass:1,hull:parkedHull(o),vx:o.vx,vz:o.vz,push:(ix:number,iz:number,qx:number,qz:number)=>this.shove(o,ix,iz,qx,qz),px,pz}
      }
      if(this.solid(px,pz,radius)||this.world.wall(px,pz,radius)||this.world.wet(px,pz))
        return {...this.target(px,pz,radius,l)??{mass:Infinity},px,pz}
    }
    return false
  }
  frame(p:Observer,dt:number,wet=false){
    for(let i=this.moving.length-1;i>=0;i--){
      const l=this.moving[i]
      if(!this.step(l,dt,p,wet)){this.moving[i]=this.moving[this.moving.length-1];this.moving.pop()}
    }
  }
  // Returns whether the body is still moving.
  private step(l:Loose,dt:number,p:Observer,wet:boolean){
    // A parked car is braked and in gear: it scrubs off speed faster
    // than a traffic car whose driver lost the lane.
    if(l.rollHit)settle(l,dt)
    const s=Math.hypot(l.vx,l.vz)
    if(s>0){const f=Math.max(0,s-dt*(wet?5.4:7.6))/s;l.vx*=f;l.vz*=f}
    l.spin*=Math.exp(-dt*(wet?2.1:3))
    if(s<.05&&Math.abs(l.spin)<.05){l.vx=l.vz=l.spin=0;return !!l.rollHit}
    const x=l.x+l.vx*dt,z=l.z+l.vz*dt
    let yaw=l.yaw-l.spin*dt
    let hit=this.contact(l,x,z,yaw,p)
    if(hit&&l.spin){
      const straight=this.contact(l,x,z,l.yaw,p)
      if(!straight){hit=false;yaw=l.yaw;l.spin=0}
    }
    if(hit){
      const h=hit as Hit&{px?:number;pz?:number}
      if(h.hull&&h.push){
        const point=contactPatch(x,z,Math.cos(yaw),-Math.sin(yaw),anchors,radius,h.hull,x-l.x,z-l.z)
        if(point){passShove(l,l.x,l.z,1,carInertia,point,h);return true}
      }
      // A tram gives way only along its rails.
      const nx=s>0?l.vx/s:0,nz=s>0?l.vz/s:0,m=railMass(h,nx,nz)
      if(h.push&&s>0&&Number.isFinite(m)){
        const closing=(l.vx-(h.vx??0))*nx+(l.vz-(h.vz??0))*nz
        if(closing>0){
          const j=(1+restitution)*closing/(1+m)
          h.push(nx*j,nz*j,h.px??x,h.pz??z)
          l.vx-=nx*j*m;l.vz-=nz*j*m
        }else{l.vx*=.5;l.vz*=.5}
        l.spin*=.5
        return true
      }
      l.vx=l.vz=l.spin=0
      return !!l.rollHit
    }
    l.x=x;l.z=z;l.yaw=yaw
    const w=this.world,dx=Math.cos(yaw),dz=-Math.sin(yaw),pose=l.pose
    pose[0]=x;pose[2]=z;pose[3]=yaw;pose[1]=w.height(x,z)+.007
    pose[4]=Math.atan2(w.height(x+dx*1.4,z+dz*1.4)-w.height(x-dx*1.4,z-dz*1.4),2.8)
    pose[6]=Math.atan2(w.height(x+dz*.85,z-dx*.85)-w.height(x-dz*.85,z+dx*.85),1.7)
    return true
  }
}
