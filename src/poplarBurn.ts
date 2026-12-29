import type {Bank} from './poplarPlan.ts'
import type {Player} from './motion.ts'

export type Front={start:number;offset:number;length:number}
export const speed=3.8
export const returnTime=150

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

const directions=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]
const cellKey=(x:number,z:number)=>Math.round(x)*65536+Math.round(z)
type Cover=(x:number,z:number)=>boolean

export function burnTrail(){
  const marks=new WeakMap<Bank,Front>(),active=new Set<Bank>(),pending=new Set<Bank>()
  const yard=new Map<number,Bank>(),loose=new WeakSet<Bank>()
  let now=0,cleanup=0,banks:Bank[]=[],cover:Cover|undefined
  const spent=(b:Bank)=>now-(marks.get(b)?.start??-Infinity)<returnTime
  const cleared=(x:number,z:number)=>{
    const b=yard.get(cellKey(x,z))
    return !!b&&spent(b)
  }

  function schedule(b:Bank,start:number,offset:number,length:number){
    if(pending.has(b)){
      if(marks.get(b)!.start<=start)return
    }else if(spent(b)||active.has(b))return
    marks.set(b,{start,offset,length})
    active.add(b)
    pending.add(b)
  }
  function deposit(x:number,z:number,start:number,u:number,v:number){
    const key=cellKey(x,z)
    let b=yard.get(key)
    if(!b){
      b={x,z,dx:1.8*u,dz:1.8*v,width:1.2,road:false,seed:Math.abs(Math.sin(key*31))}
      yard.set(key,b)
      loose.add(b)
    }
    schedule(b,start,0,1.8)
  }
  function spread(b:Bank,f:Front){
    const onGround=loose.has(b)
    if(cover&&onGround){
      for(const [u,v] of directions){
        const x=b.x+u,z=b.z+v,d=Math.hypot(u,v)
        if(!cover(x,z)||!cover(b.x+u*.5,b.z+v*.5))continue
        // Do not cut diagonally around the corner of a bare path.
        if(u&&v&&!cover(b.x+u,b.z)&&!cover(b.x,b.z+v))continue
        deposit(x,z,f.start+d/speed,u/d,v/d)
      }
    }else if(cover){
      // Sample the same centre line that the moving flame follows.
      const steps=Math.ceil(.8*f.length/.45)
      for(let i=0;i<=steps;i++){
        const t=.8*(i/steps-.5),x=b.x+t*b.dx,z=b.z+t*b.dz
        if(cover(x,z))deposit(x,z,f.start+Math.abs(t*f.length-f.offset)/speed,b.dx/f.length,b.dz/f.length)
      }
    }
    for(const next of banks){
      if(Math.abs(next.x-b.x)>5||Math.abs(next.z-b.z)>5||spent(next)&&!pending.has(next))continue
      if(onGround){
        const q=project(next,b.x,b.z)
        if(q.gap<=.65&&cover?.((q.u+b.x)/2,(q.v+b.z)/2))schedule(next,f.start+q.gap/speed,q.offset,q.length)
        continue
      }
      if(next.road!==b.road)continue
      function contact(t:number){
        const q=project(next,b.x+b.dx*t,b.z+b.dz*t)
        if(q.gap>.41)return
        const start=f.start+(Math.abs(t*f.length-f.offset)+q.gap)/speed
        schedule(next,start,q.offset,q.length)
      }
      // Overlapping mats can meet at the ignition point, either end
      // of either mat, or where their centre lines cross.
      contact(f.offset/f.length)
      for(const side of [-.4,.4]){
        contact(side)
        contact(project(b,next.x+next.dx*side,next.z+next.dz*side).offset/f.length)
      }
      const cross=b.dx*next.dz-b.dz*next.dx
      if(cross){
        const t=((next.x-b.x)*next.dz-(next.z-b.z)*next.dx)/cross
        if(Math.abs(t)<=.4)contact(t)
      }
    }
  }
  // Advance in arrival order. Bound work per frame, not the length of a trail.
  function advance(){
    for(let budget=64;budget>0&&pending.size;budget--){
      let first:Bank|undefined,earliest=Infinity
      for(const b of pending){
        const {start}=marks.get(b)!
        if(start<earliest){first=b;earliest=start}
      }
      if(!first||earliest>now+.4)break
      pending.delete(first)
      spread(first,marks.get(first)!)
    }
  }
  function ignite(first:Bank,nearby:Bank[],x:number,z:number,ground?:Cover){
    if(active.size||spent(first))return false
    if(ground&&!nearby.includes(first)){
      if(cleared(first.x,first.z)||!ground(first.x,first.z))return false
      yard.set(cellKey(first.x,first.z),first)
      loose.add(first)
    }
    banks=nearby;cover=ground
    const hit=project(first,x,z)
    schedule(first,now,hit.offset,hit.length)
    advance()
    return true
  }
  function step(dt:number,wet:boolean){
    now+=dt
    const cancelled=wet&&active.size>0
    if(wet)pending.clear()
    else if(pending.size)advance()
    for(const b of active){
      const f=marks.get(b)!
      if(wet){
        if(f.start>now)marks.delete(b)
        else f.start=Math.min(f.start,now-3)
      }
      if(wet||!pending.has(b)&&now-f.start>2.5)active.delete(b)
    }
    if(yard.size&&(cancelled||now>=cleanup)){
      for(const [key,b] of yard)if(!spent(b))yard.delete(key)
      cleanup=now+.5
    }
    if(!active.size&&banks.length)banks=[]
    if(!active.size)cover=undefined
  }
  return {ignite,step,spent,isYard:(b:Bank)=>loose.has(b),cleared,marks,active,yard,get now(){return now}}
}
