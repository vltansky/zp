import {isDrive,random} from './geography.ts'
import {asphaltRepairs,finishFor} from './roadFinish.ts'
import type {Point,Road} from './types.ts'

type Mark={depth:number;x:number;z:number;u:number;v:number;rim:Point[];cracks:Point[][]}

// Replay the original sequence including cracks. A repair has no broken rim.
// Both the ground worker and the car use the full way, independent of tiles.
export function yardMarks(r:Road){
  const marks:Mark[]=[]
  if(r.type!=='service'||r.w<3||r.w>=5.4||r.footway||!isDrive(r)||finishFor(r)!=='asphalt')return marks
  // Neighbouring OSM ids often differ by one. Mix the id before the first
  // draw so adjacent drives don't all start with the same state of repair.
  const keep=random(Math.imul(r.id,0x9e3779b1)),age=keep()
  if(age<.30)return marks
  // Separate streams preserve the location and outline of every old patch.
  const roll=random(r.id),small=random(r.id^0x3ac1562d),depth=random(r.id^0x726fab31)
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
      marks.push({x:x+next*u-shift*v,z:z+next*v+shift*u,u,v,rim,cracks,
        depth:rim.length?.035+depth()*.065:0})
      // Place short spalls in the clear gap between two original marks.
      if(small()<.42&&next+3.7<len){
        const offset=(small()-.5)*Math.min(1.7,r.w-1.2),radius=.21+small()*.15
        const lip:Point[]=[]
        for(let j=0;j<13;j++){
          const t=j*Math.PI*2/13,d=radius*(.84+small()*.16)
          lip.push([Math.cos(t)*d,Math.sin(t)*d*.8])
        }
        marks.push({x:x+(next+3.2)*u-offset*v,z:z+(next+3.2)*v+offset*u,
          u,v,rim:lip,cracks:[],depth:.012+depth()*.02})
      }
    }
    next-=len
  }
  // Keep clusters on rough drives and isolated defects on the rest. Filter
  // after replay so the ground mask and suspension retain identical outlines.
  return age<.75?marks.filter(()=>keep()<.32):marks
}

// Cache only the broken rims for driven roads. Sample the same star-shaped
// polygon as the ground mask, with a rounded bottom and a steep outer lip.
type Bowl=Omit<Mark,'cracks'>
const cache=new WeakMap<Road,Bowl[]>()
export function bowls(r:Road){
  let list=cache.get(r)
  if(!list){
    list=yardMarks(r).filter(m=>m.depth).map(({x,z,u,v,rim,depth})=>({x,z,u,v,rim,depth}))
    cache.set(r,list)
  }
  return list
}

export function depression(list:Bowl[],x:number,z:number){
  let depth=0
  for(const m of list){
    const dx=x-m.x,dz=z-m.z
    if(dx*dx+dz*dz>1.12)continue
    const a=dx*m.u+dz*m.v,b=dz*m.u-dx*m.v
    const n=m.rim.length,i=(Math.floor(Math.atan2(b,a)*n/(2*Math.PI))+n)%n
    const [p,q]=m.rim[i],[s,t]=m.rim[(i+1)%n]
    const fraction=(a*(t-q)-b*(s-p))/(p*t-q*s)
    if(fraction<1)depth=Math.max(depth,m.depth*(1-fraction**4))
  }
  return depth
}

// Settlement follows the existing transverse cuts. Only a sparse subset
// of the longitudinal wheel-path repairs have broken open in the game.
type Cut={x:number;z:number;u:number;v:number;length:number;width:number;depth:number}
const repairs=new WeakMap<Road,{cuts:Cut[];holes:Mark[]}>()
export function avenueWear(r:Road){
  if(r.name!=='Соборний проспект'&&r.name!=='проспект Соборний')return
  const known=repairs.get(r)
  if(known)return known
  const cuts:Cut[]=[],holes:Mark[]=[]
  asphaltRepairs(r,({kind,x,z,angle,length,width,offset,seed})=>{
    const u=Math.cos(angle),v=Math.sin(angle)
    if(kind==='cut')cuts.push({x,z,u,v,length,width,depth:.008+.012*seed/4294967296})
    // Leave the gutter and median-side lane clear where carriageways converge.
    if(kind!=='rut'||Math.abs(offset)>r.w*.5-1.1||(r.oneway&&offset< -1.1))return
    const roll=random(seed)
    if(roll()>=.26||holes.some(h=>Math.hypot(h.x-x,h.z-z)<60))return
    const radius=Math.min(length*.42,.40+roll()*.34),rim:Point[]=[]
    for(let j=0;j<13;j++){
      const t=j*Math.PI*2/13,d=radius*(.72+roll()*.28)
      rim.push([Math.cos(t)*d,Math.sin(t)*d*.62])
    }
    holes.push({x,z,u,v,rim,cracks:[],depth:.025+.04*roll()})
  })
  const profile={cuts,holes}
  repairs.set(r,profile)
  return profile
}
