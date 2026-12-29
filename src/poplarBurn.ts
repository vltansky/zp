import type {Bank} from './poplarPlan.ts'
import type {Player} from './motion.ts'

export type Front={start:number;offset:number;length:number}
export const speed=3.8
export const returnTime=75

// Distances along the bank use the same centred coordinate as the ground quad.
// The seed mat occupies the inner 80% of the atlas tile.
function project(b:Bank,x:number,z:number){
  const length=Math.hypot(b.dx,b.dz),half=.4*length
  const offset=Math.max(-half,Math.min(half,((x-b.x)*b.dx+(z-b.z)*b.dz)/length))
  const u=b.x+b.dx*offset/length,v=b.z+b.dz*offset/length
  return {length,offset,u,v,gap:Math.hypot(x-u,z-v)}
}

export function aim(p:Player,banks:Bank[],spent:(b:Bank)=>boolean,yard?:(x:number,z:number)=>boolean){
  if(p.drive||p.seat||p.trip||p.swim||p.roof||p.inClub||p.passage||p.belowStreet||p.craft?.active||
    p.pitch>-.18||Math.abs(p.vertical)>.1)return
  const u=Math.sin(p.yaw),v=-Math.cos(p.yaw),reach=Math.min(2.2,1.55/Math.tan(-p.pitch))
  let best=Infinity,target:Bank|undefined,blocked=false
  for(const b of banks){
    if((p.x-b.x)**2+(p.z-b.z)**2>25)continue
    const hit=project(b,p.x+u*reach,p.z+v*reach)
    const x=hit.u-p.x,z=hit.v-p.z
    const across=Math.abs(x*v-z*u),ahead=x*u+z*v
    if(ahead<-.05||x*x+z*z>6.25||across>1.05)continue
    if(hit.gap>1.05&&(ahead>reach||across>.65))continue
    if(spent(b)){if(hit.gap<1.05)blocked=true;continue}
    if(hit.gap<best){target=b;best=hit.gap}
  }
  if(!yard||best<.65||blocked)return target
  // Search around the sight line first, then back towards the player's feet.
  for(let d=reach;d>.1;d-=.35)for(const side of [0,-.32,.32,-.62,.62]){
    const x=p.x+u*d-v*side,z=p.z+v*d+u*side
    if(yard(x,z))return {x,z,dx:-v*1.8,dz:u*1.8,width:1.2,road:false,seed:.5}
  }
  return target
}

export function burnTrail(){
  // Weak keys preserve charred patches across camera moves without retaining
  // discarded street plans. Only the current flash owns strong references.
  const marks=new WeakMap<Bank,Front>(),active=new Set<Bank>()
  let now=0
  const spent=(b:Bank)=>now-(marks.get(b)?.start??-Infinity)<returnTime
  function ignite(first:Bank,banks:Bank[],x:number,z:number){
    if(spent(first)||active.size)return false
    const hit=project(first,x,z)
    marks.set(first,{start:now,offset:hit.offset,length:hit.length})
    active.add(first)
    // Walk touching ends only. A gap or a different surface breaks the trail.
    for(const b of active){
      const front=marks.get(b)!
      for(const side of [-.4,.4]){
        const arrival=front.start+Math.abs(side*front.length-front.offset)/speed
        for(const next of banks){
          if(active.size>=8||arrival-now>1.55)break
          if(spent(next)||next.road!==b.road||Math.abs(next.x-b.x)>5||Math.abs(next.z-b.z)>5)continue
          const q=project(next,b.x+b.dx*side,b.z+b.dz*side)
          if(q.gap>.41)continue
          marks.set(next,{start:arrival+q.gap/speed,offset:q.offset,length:q.length})
          active.add(next)
        }
      }
    }
    return true
  }
  function step(dt:number,wet:boolean){
    now+=dt
    for(const b of active){
      const f=marks.get(b)!
      if(wet){
        if(f.start>now)marks.delete(b)
        else f.start=now-3
      }
      if(wet||now-f.start>2.5)active.delete(b)
    }
  }
  return {ignite,step,spent,marks,active,get now(){return now}}
}
