import {isDrive,random} from './geography.ts'
import {finishFor} from './roadFinish.ts'
import type {Point,Road} from './types.ts'

type Mark={x:number;z:number;u:number;v:number;rim:Point[];cracks:Point[][]}

// Replay the original sequence including cracks. A repair has no broken rim.
// Both the ground worker and the car use the full way, independent of tiles.
export function yardMarks(r:Road){
  const marks:Mark[]=[]
  if(r.type!=='service'||r.w<3||r.w>=5.4||r.footway||!isDrive(r)||finishFor(r)!=='asphalt')return marks
  const roll=random(r.id)
  let next=2+roll()*7
  for(let i=1;i<r.p.length;i++){
    const [x,z]=r.p[i-1],[a,b]=r.p[i],len=Math.hypot(a-x,b-z)
    for(;next<len;next+=6+roll()*15){
      const u=(a-x)/len,v=(b-z)/len,shift=(roll()-.5)*(r.w-2.2)
      const rim:Point[]=[],cracks:Point[][]=[]
      if(roll()>=.34)for(let j=0;j<13;j++){
        const t=j*Math.PI*2/13,d=.35+roll()*.43
        rim.push([Math.cos(t)*d*1.35,Math.sin(t)*d*.84])
      }
      for(const side of [-1,1]){
        const line:Point[]=[]
        for(let j=0;j<7;j++)line.push([side*(.39+j*.248),side*j*.097+roll()*.38-.19])
        cracks.push(line)
      }
      marks.push({x:x+next*u-shift*v,z:z+next*v+shift*u,u,v,rim,cracks})
    }
    next-=len
  }
  return marks
}

// Measure the broken core across its centre, excluding the hairline cracks.
// The 13 samples start along +u. Edges 3–4 and 9–10 straddle the v axis.
function intercept([a,b]:Point,[c,d]:Point){
  return b-a*(d-b)/(c-a)
}
// Retain only contact intervals for roads actually driven on.
function holes(r:Road){
  return yardMarks(r).filter(m=>m.rim.length).map(({x,z,u,v,rim})=>({
    x,z,u,v,left:intercept(rim[9],rim[10]),right:intercept(rim[3],rim[4])
  }))
}
const cache=new WeakMap<Road,ReturnType<typeof holes>>()
export function crossesHole(r:Road,x:number,z:number,dx:number,dz:number,yaw:number){
  let list=cache.get(r)
  if(!list){
    list=holes(r)
    cache.set(r,list)
  }
  const wx=.77*Math.cos(yaw),wz=.77*Math.sin(yaw)
  for(const {x:cx,z:cz,u,v,left,right} of list){
    const along=dx*u+dz*v
    if(Math.abs(along)<1e-9)continue
    for(const side of [-1,1]){
      const a=x-cx+side*wx,b=z-cz+side*wz
      const t=-(a*u+b*v)/along
      if(t<=0||t>1)continue
      const lateral=(b+t*dz)*u-(a+t*dx)*v
      if(lateral>=left&&lateral<=right)return true
    }
  }
  return false
}
