import * as T from 'three'
import type {World} from '../geography.ts'
import type {Site} from '../landmarks.ts'
import type {Point} from '../types.ts'
import {at,axis,cheek,columns,half,legs,platforms,rails,rim,rotundaRails,stairs} from './plans/belvederesStairs.ts'

const lime=0xe9e7df,worn=0x96948a,concrete=0x8f8a80,timber=0x8a5a34
const slab=new T.CylinderGeometry(1,1,1,28)
const globe=new T.SphereGeometry(.5,14,10)
const lathe=(rows:number[][],n:number)=>new T.LatheGeometry(rows.map(([r,y])=>new T.Vector2(r,y)),n)
const pear=lathe([[.06,.0],[.035,.1],[.085,.24],[.04,.46],[.05,.53]],6)
const post=lathe([[.31,0],[.31,.13],[.25,.17],[.25,.86],[.32,.93],[.32,1.02],[.001,1.05]],4).rotateY(Math.PI/4)
// Fluted column with its tall square pedestal below and moulded cap.
const flutes=new T.ExtrudeGeometry((()=>{
  const s=new T.Shape()
  for(let i=0;i<=40;i++){
    const a=i*Math.PI/20,r=i%2?.165:.195
    if(i)s.lineTo(r*Math.cos(a),r*Math.sin(a))
    else s.moveTo(r,0)
  }
  return s
})(),{depth:1,bevelEnabled:false}).rotateX(-Math.PI/2)
const collar=lathe([[.29,0],[.29,.06],[.21,.12],[.2,.18]],16)

/** Box between two points, its top edge following the slope. */
export function beam(s:Site,a:Point,ya:number,b:Point,yb:number,width:number,height:number,tint:number,m?:T.Material){
  const dx=b[0]-a[0],dz=b[1]-a[1],run=Math.hypot(dx,dz)
  const local=s.local
  s.at((a[0]+b[0])/2,(ya+yb)/2,(a[1]+b[1])/2,Math.atan2(dx,dz))
  s.put(0,0,0,width,height,Math.hypot(run,yb-ya),tint,undefined,m,0,
    new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-Math.atan2(yb-ya,run)))
  s.local=local
}

function balustrade(s:Site,a:Point,ya:number,b:Point,yb:number,tint:number,full:boolean){
  const run=Math.hypot(b[0]-a[0],b[1]-a[1])
  beam(s,a,ya+.1,b,yb+.1,.3,.24,tint)
  if(!full)return
  beam(s,a,ya+.82,b,yb+.82,.25,.13,tint)
  const n=Math.max(1,Math.floor(run/.4))
  for(let i=0;i<n;i++){
    const t=(i+.5)/n
    s.put(a[0]+(b[0]-a[0])*t,ya+(yb-ya)*t+.22,a[1]+(b[1]-a[1])*t,1,1,1,tint,pear)
  }
}

function bench(s:Site,x:number,y:number,z:number,yaw:number){
  s.at(x,y,z,yaw)
  for(const v of [.1,.24,.38])s.put(0,.44,v-.05,1.9,.04,.12,timber)
  for(const h of [.6,.78])s.put(0,h,-.05-.12*(h-.44),1.9,.13,.035,timber)
  for(const d of [-.84,.84]){
    s.bar(d,0,.4,d,.44,.32,.08,0x5a3a26)
    s.bar(d,0,-.12,d,.9,-.14,.08,0x5a3a26)
    s.put(d,.41,.13,.07,.07,.56,0x5a3a26)
  }
}

function rotunda(s:Site,y:number,[cx,cz]:Point){
  for(const [x,z] of columns){
    s.at(x,y,z,Math.atan2(x-cx,z-cz))
    s.put(0,.48,0,.52,.96,.52,worn)
    s.put(0,.99,0,.6,.08,.6,worn)
    s.put(0,1.03,0,1,1,1,worn,collar)
    s.put(0,1.15,0,1,2.45,1,worn,flutes)
    s.put(0,3.72,0,1.05,-1,1.05,worn,collar)
    s.put(0,3.76,0,.58,.1,.58,worn)
  }
  // A plain six-sided architrave, open to the sky since the roof was lost.
  s.at(0,0,0)
  columns.forEach((a,i)=>{
    const b=columns[(i+1)%6],long=(p:Point,q:Point,k:number):Point=>[p[0]+(p[0]-q[0])*k,p[1]+(p[1]-q[1])*k]
    beam(s,long(a,b,.06),y+4,long(b,a,.06),y+4,.44,.4,worn)
    beam(s,long(a,b,.12),y+4.26,long(b,a,.12),y+4.26,.66,.13,worn)
  })
  for(const [a,b] of rotundaRails)balustrade(s,a,y,b,y,worn,true)
}

export function loversStairs(w:World,s:Site){
  const {flights,levels}=stairs(w.height)
  s.at(0,0,0)
  for(const f of flights){
    const leg=legs[f.leg],[u,v]=axis(leg),yaw=Math.atan2(u,v),tint=leg.kept?0x8b8178:concrete
    const drop=(s0:number,s1:number)=>Math.min(...[s0,s1].flatMap(q=>[-cheek,cheek].map(d=>w.height(...at(leg,q,d)))))-.3
    const block=(s0:number,s1:number,y:number,width:number,colour:number)=>{
      const [x,z]=at(leg,(s0+s1)/2),low=Math.min(drop(s0,s1),y-.3)
      s.at(x,(y+low)/2,z,yaw)
      s.put(0,0,0,width,y-low,s1-s0,colour)
    }
    const run=(f.foot-f.start)/f.count,rise=(f.top-f.base)/f.count
    // Landings are cut every four metres: a shorter side wall on a slope.
    const cuts=Math.max(1,Math.ceil((f.start-f.landing)/4))
    for(let i=0;i<cuts;i++)block(f.landing+(f.start-f.landing)*i/cuts,f.landing+(f.start-f.landing)*(i+1)/cuts,f.top,cheek*2,leg.kept?0x9b948a:0x86827a)
    for(let i=0;i<f.count;i++){
      block(f.start+run*i,f.start+run*(i+1),f.top-rise*(i+1),cheek*2,i%3?tint:tint-0x060606)
    }
  }
  s.at(0,0,0)
  const level=(leg:number,q:number)=>{
    for(const f of flights)if(f.leg===leg&&q<=f.foot+.01)return q<=f.start?f.top:f.top-(q-f.start)/(f.foot-f.start)*(f.top-f.base)
    return flights.filter(f=>f.leg===leg).at(-1)!.base
  }
  const pillar=(p:Point,y:number,tint:number,orb:boolean)=>{
    s.at(p[0],y-.05,p[1],legYaw)
    s.put(0,0,0,1,1,1,tint,post)
    if(orb)s.put(0,1.22,0,.4,.4,.4,tint,globe)
  }
  let legYaw=0
  for(const {leg,side,from,to} of rails()){
    const n=legs.indexOf(leg),[u,v]=axis(leg),tint=leg.kept?lime:worn
    legYaw=Math.atan2(u,v)
    const breaks=[from]
    for(const f of flights)if(f.leg===n)for(const q of [f.start,f.foot])if(q-breaks.at(-1)!>1&&to-q>1)breaks.push(q)
    breaks.push(to)
    s.at(0,0,0)
    breaks.slice(1).forEach((q,i)=>{
      s.at(0,0,0)
      balustrade(s,at(leg,breaks[i],side),level(n,breaks[i]),at(leg,q,side),level(n,q),tint,leg.kept)
    })
    breaks.forEach((q,i)=>{if(leg.kept||i%3===0)pillar(at(leg,q,side),level(n,q),tint,leg.kept&&i%2===0)})
  }
  platforms.forEach((p,i)=>{
    const [x,z]=p.p,y=levels[i],tint=i?worn:lime
    let low=y
    for(let k=0;k<12;k++)low=Math.min(low,w.height(x+p.r*Math.cos(k*Math.PI/6),z+p.r*Math.sin(k*Math.PI/6)))
    s.at(x,(y+low-.4)/2,z)
    s.put(0,0,0,p.r,y-low+.4,p.r,i?0x86827a:0x9b948a,slab)
    if(p.name==='rotunda'){rotunda(s,y,p.p);return}
    legYaw=0
    for(const [a,b] of rim(p)){
      s.at(0,0,0)
      balustrade(s,a,y,b,y,tint,true)
    }
  })
  const [vx,vz]=platforms[0].p
  bench(s,vx+2.05,levels[0],vz-1.1,-1.08)
  const [x,z]=at(legs[0],14.6,-half+.3),[u,v]=axis(legs[0])
  bench(s,x,level(0,14.6),z,Math.atan2(-v,u))
}
