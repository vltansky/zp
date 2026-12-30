import type {Point,Seat} from './types.ts'

type Path={a:Point;b:Point;r:{type:string;w?:number}}
const walks=new Set(['footway','path','pedestrian'])

type Wall=(x:number,z:number,r:number)=>boolean
// Nobody sets a yard bench to look at a house (#194). True when a wall stands
// within 7 m in front of the boards. Yaw as in drawBench: the front is (sin, cos).
export function facesHouse(wall:Wall,x:number,z:number,angle:number){
  const u=Math.sin(angle),v=Math.cos(angle)
  for(let d=.6;d<=7;d+=.4)if(wall(x+u*d,z+v*d,.2))return true
  return false
}

// No direction is tagged in the local extract. Prefer the side of a nearby
// path, penalizing dead ends where the segment direction becomes ambiguous.
// With no path near, the fallback must not leave the seat staring at a house.
export function benchAngle([x,z]:Point,edges:Path[],fallback:number,wall?:Wall){
  let angle=fallback,best=6
  for(const {a,b,r} of edges){
    if(!walks.has(r.type))continue
    const dx=b[0]-a[0],dz=b[1]-a[1],n=Math.hypot(dx,dz)
    if(n<.1)continue
    const u=((x-a[0])*dx+(z-a[1])*dz)/n
    const side=((z-a[1])*dx-(x-a[0])*dz)/n
    // A broad pedestrian avenue may place seats more than six metres
    // from the centreline. Rank that avenue by its near edge.
    const width=r.w??0,extra=r.type==='pedestrian'&&width>6?width/2:0
    const score=Math.max(0,Math.abs(side)-extra)+Math.max(0,-u,u-n)*2
    if(score>=best)continue
    best=score
    angle=Math.atan2(-dz,dx)+(side>0?Math.PI:0)
  }
  if(best===6&&wall&&facesHouse(wall,x,z,angle)&&!facesHouse(wall,x,z,angle+Math.PI))angle+=Math.PI
  return angle
}

// The ground worker and the rendered bench must reserve the same length beside a door.
export const entranceBench={seats:3,backrest:true} as const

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

// Sunflower-seed husks spat out in front of a bench: an everyday sight in
// 2010s Zaporizhzhia yards, drawn as an artistic detail with no survey of
// any particular bench. Most land near the feet of whoever sat there.
const husk=[0x272725,0x2f302d,0x46463f,0x8a8676]
export function husks(seed:number,length:number){
  if(seed%3===0)return []
  let state=seed*2654435761>>>0
  const random=()=>{state=Math.imul(state^state>>>15,2246822519)>>>0;state=(state^state>>>13)>>>0;return state/4294967296}
  const out:[number,number,number,number][]=[]
  // One or two sitters, each leaving a small drift of shells.
  for(let k=0,n=1+seed%2;k<n;k++){
    const centre=(random()-.5)*(length-.5)
    for(let i=0,m=14+Math.floor(random()*18);i<m;i++){
      const r=.07+.3*random()**1.6,t=random()*Math.PI*2
      out.push([centre+r*Math.cos(t)*1.4,.42+r*Math.sin(t),random()*Math.PI,husk[Math.floor(random()**1.4*husk.length)]])
    }
  }
  return out
}
