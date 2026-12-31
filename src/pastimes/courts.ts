import {arenaCentre,arenaDisplay,arenaTilt} from '../arenaPlan.ts'
import {sportCourt} from '../courtFootprint.ts'
import {osnovaHoop} from '../edu/osnovaPlan.ts'
import {fields} from '../footballPlan.ts'
import {key,size,type World} from '../geography.ts'
import {courtPosts,type MapDetail} from '../mapDetail.ts'
import type {Point} from '../types.ts'

// Goals and hoops the city already draws, in the same numbers the models use.
/** A mouth across the court's long axis at `u`, opening away from `dir`. */
type Goal={u:number;half:number;height:number;depth:number;dir:number}
/** The middle of a ring and the board behind it, over the ground at the pole. */
type Hoop={u:number;v:number;board:number;pole:number;dir:number}
export type Court={id:string;kind:'foot'|'basket';p:Point;angle:number;goals:Goal[];hoops:Hoop[];display?:typeof arenaDisplay}
export const ring={radius:.226,height:3.05}

export const onCourt=(c:Court,u:number,v:number):Point=>{
  const s=Math.sin(c.angle),k=Math.cos(c.angle)
  return [c.p[0]+u*k-v*s,c.p[1]+u*s+v*k]
}
export const toCourt=(c:Court,x:number,z:number):Point=>{
  const s=Math.sin(c.angle),k=Math.cos(c.angle),dx=x-c.p[0],dz=z-c.p[1]
  return [dx*k+dz*s,dz*k-dx*s]
}
const both=<A>(make:(dir:number)=>A)=>[make(-1),make(1)]
const stadium=(id:string,p:Point,angle:number,line:number,half:number,height:number):Court=>
  ({id,kind:'foot',p,angle,hoops:[],goals:both(dir=>({u:dir*line,half,height,depth:1.6,dir}))})
const large:Court[]=[
  ...fields.map((f,i)=>stadium('metalurh-'+i,[f.x,f.z],f.angle,f.l-3,f.small?2.5:3.66,f.small?2:2.44)),
  {...stadium('arena',arenaCentre,-arenaTilt-Math.PI/2,52.5,3.66,2.44),display:arenaDisplay},
  // The pole stands at the wall and the ring looks at the clearing.
  {id:'osnova',kind:'basket',p:osnovaHoop.p,angle:Math.PI/2-osnovaHoop.yaw,goals:[],
    hoops:[{u:1.95,v:0,board:1.655,pole:0,dir:-1}]}
]
function mapped(r:MapDetail):Court|undefined{
  const plot=sportCourt(r)
  if(!plot||plot.sport==='tennis'||plot.sport==='volleyball')return
  const basket=plot.sport==='basketball',half=plot.length/2,posts=courtPosts(half,plot.width,basket)
  const court:Court={id:r.id,kind:basket?'basket':'foot',p:plot.point,angle:plot.angle,goals:[],hoops:[]}
  if(basket)court.hoops=both(dir=>({u:dir*(posts.end-1.1),v:0,board:dir*(posts.end-.82),pole:dir*posts.end,dir}))
  else court.goals=both(dir=>({u:dir*posts.post,half:posts.span,height:Math.min(1.91,posts.span*1.24),depth:Math.abs(posts.end-posts.post)+.06,dir}))
  return court
}
const known=new WeakMap<MapDetail,Court|null>()
export function courtsNear(w:World,x:number,z:number,reach=90){
  const found=new Map<string,Court>()
  for(const c of large)if(Math.hypot(c.p[0]-x,c.p[1]-z)<reach)found.set(c.id,c)
  const i=Math.floor(x/size),j=Math.floor(z/size),n=Math.ceil(reach/size)
  for(let a=i-n;a<=i+n;a++)for(let b=j-n;b<=j+n;b++)for(const r of w.cells.get(key(a,b))?.details??[]){
    if(!r.sport)continue
    let court=known.get(r)
    if(court===undefined)known.set(r,court=mapped(r)??null)
    if(court&&Math.hypot(court.p[0]-x,court.p[1]-z)<reach)found.set(court.id,court)
  }
  return [...found.values()]
}
