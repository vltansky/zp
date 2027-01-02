import {Face,hash,type Batches} from '../../../../masonry.ts'
import {cap} from '../../../../roofline.ts'
import {halfDisc} from '../../../../turnedForms.ts'
import type {Point} from '../../../../types.ts'

/** Heights in metres above the building grade, then x,z pairs. */
export type Row=readonly [base:number,top:number,plan:readonly number[]]
export type Block={ring:Point[];base:number;top:number}
export type Strip={a:Point;b:Point;from:number;to:number;block:Block;start:boolean;end:boolean}
export type Lod=0|1|2
export interface Skin {
  wall:number;trim:number;roof:number
  /** Storey height, bay width and opening, in metres. `first` raises the grid. */
  floor:number;bay:number;wide:number;high:number;sill:number;first?:number
  parapet:number;cornice:number
  /** Floor bands between rows of windows. */
  band?:number
  arched?:(floor:number)=>boolean
  surround?:boolean
  /** Cells of the shared window atlas. */
  glass:readonly number[]
}

export const points=(plan:readonly number[]):Point[]=>Array.from({length:plan.length/2},(_,i)=>[plan[2*i],plan[2*i+1]])

/** Face looks outward when the ring runs this way round. */
export function outward(ring:readonly Point[]):Point[]{
  let sum=0
  for(const [i,p] of ring.entries()){const q=ring[(i+1)%ring.length];sum+=p[0]*q[1]-q[0]*p[1]}
  return sum>0?[...ring].reverse():[...ring]
}

const inside=(ring:readonly Point[],x:number,z:number)=>{
  let yes=false
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [ax,az]=ring[i],[bx,bz]=ring[j]
    if((az>z)!==(bz>z)&&x<ax+(bx-ax)*(z-az)/(bz-az))yes=!yes
  }
  return yes
}

export const blocksOf=(rows:readonly Row[]):Block[]=>rows.map(([base,top,plan])=>({base,top,ring:outward(points(plan))}))

/** Walls left visible where stacked and adjoining volumes cover each other. */
export function strips(blocks:readonly Block[]):Strip[]{
  const out:Strip[]=[]
  for(const block of blocks)for(const [i,a] of block.ring.entries()){
    const b=block.ring[(i+1)%block.ring.length],dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz)
    if(length<.3)continue
    const u=dx/length,v=dz/length,cuts=[0,length]
    for(const other of blocks)if(other!==block)for(const [x,z] of other.ring){
      const s=(x-a[0])*u+(z-a[1])*v,d=(z-a[1])*u-(x-a[0])*v
      if(Math.abs(d)<1.2&&s>.3&&s<length-.3&&cuts.every(c=>Math.abs(c-s)>.3))cuts.push(s)
    }
    cuts.sort((p,q)=>p-q)
    let open:{s:number;e:number;from:number;to:number}[]=[]
    const done:typeof open=[]
    for(let k=0;k+1<cuts.length;k++){
      const s=cuts[k],e=cuts[k+1],m=(s+e)/2,x=a[0]+m*u-.35*v,z=a[1]+m*v+.35*u
      let free:[number,number][]=[[block.base,block.top]]
      for(const other of blocks)if(other!==block&&other.top>block.base&&inside(other.ring,x,z))
        free=free.flatMap(([p,q])=>[[p,Math.min(q,other.base)],[Math.max(p,other.top),q]] as [number,number][]).filter(([p,q])=>q-p>.05)
      const next:typeof open=[]
      for(const [from,to] of free){
        const same=open.find(o=>o.from===from&&o.to===to)
        if(same){same.e=e;next.push(same)}else next.push({s,e,from,to})
      }
      done.push(...open.filter(o=>!next.includes(o)))
      open=next
    }
    for(const {s,e,from,to} of [...done,...open])out.push({a:[a[0]+s*u,a[1]+s*v],b:[a[0]+e*u,a[1]+e*v],from,to,block,start:s===0,end:e===length})
  }
  return out
}

/** A flat underside, for bridges and overhangs. */
export function soffit(b:Batches,ring:Point[],y:number,tint:number){
  const buf=b.plain,start=buf.indices.length
  cap(b,ring,y,tint)
  for(let i=start;i<buf.indices.length;i+=3)[buf.indices[i],buf.indices[i+1]]=[buf.indices[i+1],buf.indices[i]]
}

export function archedPane(f:Face,x:number,y:number,w:number,h:number,d:number,glass:number,trim:number,lod:Lod){
  const r=w/2
  f.pane(x,y,w,h-r,d,glass)
  halfDisc(f,x,y+h-r,r,d,0x39444a,lod?5:8)
  if(lod)return
  halfDisc(f,x,y+h-r,r+.2,d+.05,trim,8,r)
  for(const s of [-1,1])f.panel(x+s*(r+.1),y,.2,h-r,d+.05,trim)
  f.panel(x,y+h-r,.09,r,d+.02,trim)
}

/** One flat wall with its window grid. Heights are above `y`. */
export function grid(f:Face,y:number,from:number,to:number,bottom:number,skin:Skin,lod:Lod,seed=0){
  const {length}=f,{floor,wide,high,sill,parapet,cornice,trim}=skin,first=skin.first??0
  const low=from===0?bottom:y+from
  f.panel(length/2,low,length,y+to-low,0,skin.wall)
  const n=length<2.2?0:Math.max(1,Math.floor((length-.5)/skin.bay)),step=n?length/n:0
  const w=n?Math.min(wide,step-.35):0
  const start=Math.max(0,Math.ceil((from-first-sill)/floor-.01))
  for(let k=start;;k++){
    const at=first+k*floor+sill
    if(at+high>to-parapet+.01)break
    if(n){
      if(lod===2)f.panel(length/2,y+at,length*w/step,high,.04,0x5d676c)
      else for(let i=0;i<n;i++){
        const x=(i+.5)*step,cell=skin.glass[Math.floor(hash(seed+k*31+i*7)*skin.glass.length)]
        if(skin.arched?.(k)){archedPane(f,x,y+at,w,high,.05,cell,trim,lod);continue}
        f.pane(x,y+at,w,high,.05,cell)
        if(lod===0&&skin.surround)f.box(x,y+at+high,w+.3,.16,.16,.16,trim)
        if(lod===0)f.box(x,y+at-.14,w+.16,.14,.14,.14,trim)
      }
    }
    if(lod===0&&skin.band&&first+k*floor>from+.5)f.box(length/2,y+first+k*floor-skin.band/2,length,skin.band,.13,.13,trim)
  }
  if(cornice&&lod<2)f.box(length/2,y+to-cornice,length+.1,cornice,.28,.28,trim,true)
}

/** All volumes of one building: exposed walls, flat roofs and undersides. */
export function drawBlocks(b:Batches,y:number,bottom:number,blocks:readonly Block[],walls:readonly Strip[],skin:Skin,lod:Lod,own?:(f:Face,s:Strip)=>boolean){
  for(const [i,s] of walls.entries()){
    const f=new Face(s.a,s.b,b)
    if(!own?.(f,s))grid(f,y,s.from,s.to,bottom,s.to<s.block.top-.01?{...skin,cornice:0}:skin,lod,i*17)
  }
  for(const {ring,base,top} of blocks){
    cap(b,ring,y+top,skin.roof)
    if(base)soffit(b,ring,y+base,skin.trim)
  }
}
