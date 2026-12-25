import type {Point} from '../../types.ts'
import type {Barrier,Height} from '../plan.ts'

// Lovers' Stairs, OSM way 226883155: 3 m wide, 157 m long, 168 steps by the
// island guide. The terrain falls 24.7 m along it, so a riser is 14.7 cm and
// the rest of the length must be landings.
const rail=1.68
export const steps=168,half=1.5,cheek=1.88
const riser=.147,tread=.36
const road:Point=[-1831.37,1869.61],view:Point=[-1809.55,1828.81],
  middle:Point=[-1829.13,1813.95],turn:Point=[-1873.94,1779.94],end:Point=[-1875.74,1749.47]

export interface Platform {name:'view'|'rotunda'|'turn';p:Point;r:number}
// The bend is mapped twice as a viewpoint. The rotunda stands on a landing by
// the guide; its mark lies 1.4 m from the axis of the second leg.
export const platforms:Platform[]=[
  {name:'view',p:view,r:3.2},{name:'rotunda',p:middle,r:3},{name:'turn',p:turn,r:2.5},
]
/** `feet` are stations of the lower end of each flight from `a`. */
export interface Leg {a:Point;b:Point;from:number;feet:number[];next?:number;kept:boolean}
export const legs:Leg[]=[
  {a:road,b:view,from:4.5,feet:[9.6,18.2,26.6,35,43.2],next:0,kept:true},
  {a:view,b:middle,from:3.2,feet:[12.2,21.58],next:1,kept:false},
  {a:middle,b:turn,from:3,feet:[13.2,23.4,33.6,43.8,53.76],next:2,kept:false},
  {a:turn,b:end,from:2.5,feet:[11.2,19,26.7],kept:false},
]
/** The mapped path leaves the first landing here, on the left going down. */
const gap=[9,13] as const

export const axis=({a,b}:Leg)=>{
  const l=Math.hypot(b[0]-a[0],b[1]-a[1])
  return [(b[0]-a[0])/l,(b[1]-a[1])/l] as const
}
export const at=(leg:Leg,s:number,side=0):Point=>{
  const [u,v]=axis(leg)
  // Positive side is on the right going down.
  return [leg.a[0]+u*s-v*side,leg.a[1]+v*s+u*side]
}

interface Flight {leg:number;landing:number;start:number;foot:number;top:number;base:number;count:number}
export interface Stairs {flights:Flight[];levels:number[]}

function buildStairs(height:Height):Stairs{
  const crest=(leg:Leg,s:number)=>Math.max(...[-cheek,-1,0,1,cheek].map(d=>height(...at(leg,s,d))))+.08
  const levels=platforms.map(({p,r})=>{
    let y=height(...p)
    for(let i=0;i<24;i++)y=Math.max(y,height(p[0]+r*Math.cos(i*Math.PI/12),p[1]+r*Math.sin(i*Math.PI/12)))
    return y+.08
  })
  const flights:Flight[]=[]
  let y=crest(legs[0],legs[0].from)
  legs.forEach((leg,n)=>{
    let landing=leg.from
    leg.feet.forEach((foot,i)=>{
      const last=i===leg.feet.length-1
      const base=Math.min(y,last&&leg.next!==undefined?levels[leg.next]:crest(leg,foot))
      flights.push({leg:n,landing,start:foot,foot,top:y,base,count:0})
      landing=foot;y=base
    })
    if(leg.next!==undefined)y=levels[leg.next]=Math.min(y,levels[leg.next])
  })
  // Share the counted steps by drop, the largest remainders last.
  const total=flights.reduce((s,f)=>s+f.top-f.base,0)
  const exact=flights.map(f=>(f.top-f.base)/total*steps)
  exact.forEach((v,i)=>{flights[i].count=Math.floor(v)})
  const order=exact.map((v,i)=>[v%1,i]).sort((a,b)=>b[0]-a[0])
  let left=steps-flights.reduce((s,f)=>s+f.count,0)
  for(const [,i] of order)if(left-->0)flights[i].count++
  for(const f of flights)f.start=f.foot-Math.min(f.count*tread,f.foot-f.landing)
  return {flights,levels}
}

const cache=new WeakMap<Height,Stairs>()
export function stairs(height:Height){
  let plan=cache.get(height)
  if(!plan)cache.set(height,plan=buildStairs(height))
  return plan
}

export function stairLevel(x:number,z:number,height:Height){
  if(x< -1880||x> -1804||z<1747||z>1868)return undefined
  const {flights,levels}=stairs(height)
  for(let i=0;i<platforms.length;i++){
    const {p,r}=platforms[i]
    if((x-p[0])**2+(z-p[1])**2<r*r)return levels[i]
  }
  for(const f of flights){
    const leg=legs[f.leg],[u,v]=axis(leg),dx=x-leg.a[0],dz=z-leg.a[1]
    const s=dx*u+dz*v
    if(s<f.landing||s>f.foot||Math.abs(dz*u-dx*v)>cheek)continue
    return s<f.start?f.top:f.top-Math.ceil((s-f.start)/(f.foot-f.start)*f.count)*(f.top-f.base)/f.count
  }
  return undefined
}

/** Rim pieces of a platform, open where a flight arrives. */
export function rim({p:[x,z],r}:Platform,n=14):[Point,Point][]{
  const out:[Point,Point][]=[]
  const open=legs.flatMap(leg=>{
    const [u,v]=axis(leg)
    return [...leg.a[0]===x&&leg.a[1]===z?[[u,v]]:[],...leg.b[0]===x&&leg.b[1]===z?[[-u,-v]]:[]]
  })
  for(let i=0;i<n;i++){
    const spot=(k:number):Point=>[x+(r-.17)*Math.cos(k*2*Math.PI/n),z+(r-.17)*Math.sin(k*2*Math.PI/n)]
    const a=spot(i),b=spot(i+1)
    const blocks=([q,w]:Point)=>open.some(([u,v])=>(q-x)*u+(w-z)*v>0&&Math.abs((w-z)*u-(q-x)*v)<1.62)
    if(!blocks(a)&&!blocks(b)&&!blocks([(a[0]+b[0])/2,(a[1]+b[1])/2]))out.push([a,b])
  }
  return out
}

/** Straight balustrades: station range on one side of a leg. */
export function rails(){
  const out:{leg:Leg;side:number;from:number;to:number}[]=[]
  for(const leg of legs)for(const side of [-rail,rail]){
    const to=leg.feet.at(-1)!-(leg.next===undefined?0:.1)
    if(leg.kept&&side<0)out.push({leg,side,from:leg.from+.3,to:gap[0]},{leg,side,from:gap[1],to})
    else out.push({leg,side,from:leg.from+.3,to})
  }
  return out
}

export function stairBarriers(line:Barrier){
  for(const {leg,side,from,to} of rails())line(at(leg,from,side),at(leg,to,side),.17)
  for(const platform of platforms)if(platform.name!=='rotunda')for(const [a,b] of rim(platform))line(a,b,.15)
  for(const p of columns)line(p,p,.24)
  for(const [a,b] of rotundaRails)line(a,b,.15)
}

// Six columns with the axis of the stairs passing between two pairs.
const [u,v]=axis(legs[2])
const spin=Math.atan2(v,u)
export const columns=Array.from({length:6},(_,i):Point=>{
  const a=spin+(i+.5)*Math.PI/3
  return [middle[0]+2.62*Math.cos(a),middle[1]+2.62*Math.sin(a)]
})
export const rotundaRails:[Point,Point][]=[0,1,3,4].map(i=>[columns[i],columns[i+1]])
