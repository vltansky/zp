import type {Point,Seat} from './types.ts'

type Path={a:Point;b:Point;r:{type:string}}
const walks=new Set(['footway','path','pedestrian'])

// No direction is tagged in the local extract. Prefer the side of a nearby
// path, penalizing dead ends where the segment direction becomes ambiguous.
export function benchAngle([x,z]:Point,edges:Path[],fallback:number){
  let angle=fallback,best=6
  for(const {a,b,r} of edges){
    if(!walks.has(r.type))continue
    const dx=b[0]-a[0],dz=b[1]-a[1],n=Math.hypot(dx,dz)
    if(n<.1)continue
    const u=((x-a[0])*dx+(z-a[1])*dz)/n
    const side=((z-a[1])*dx-(x-a[0])*dz)/n
    const score=Math.abs(side)+Math.max(0,-u,u-n)*2
    if(score>=best)continue
    best=score
    angle=Math.atan2(-dz,dx)+(side>0?Math.PI:0)
  }
  return angle
}

export function seatShape(seat:Seat={}){
  return {length:seat.seats?seat.seats*.5:1.98,back:seat.backrest!==false,
    arms:seat.armrest??seat.forged??false,forged:!!seat.forged}
}

export function offset([x,z]:Point,angle:number,d:number):Point{
  return [x+Math.cos(angle)*d,z-Math.sin(angle)*d]
}

// The former central circle blocked space in front but let people pass
// through both ends. Use the same length and yaw as the boards.
export function seatBlocks(p:Point,angle:number,length:number){
  const run=length-.44,n=Math.max(1,Math.ceil(run/.37))
  const blocks:[number,number,number][]=[]
  for(let i=0;i<=n;i++)blocks.push([...offset(p,angle,run*(i/n-.5)),.285])
  return blocks
}
