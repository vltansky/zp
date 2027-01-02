import {kerbStones} from './kerbRun.ts'
import type {Edge} from './geography.ts'
import {calm,type poplarPlan} from './poplarPlan.ts'
import * as T from 'three'
import {whiteKerb} from './sobornyiMedian.ts'
import type {Batch} from './street.ts'
import type {Elevation} from './types.ts'

interface Run {x:number;z:number;dx:number;dz:number;span:number}
type Cut=(x:number,z:number)=>boolean

export function kerbSections(run:Run,near:boolean,cut:Cut){
  const {x,z,dx,dz,span}=run
  // Endpoints are shared by consecutive stones. Keep the same subdivision
  // around crossings at both LODs so the slope cannot jump as pages stream.
  const at=(u:number)=>cut(x+dx*u,z+dz*u)
  const first=at(-.5),last=at(.5),middle=at(0)
  const count=near||first!==last||first!==middle?Math.ceil(span/1.25):1
  const sections=[]
  let lowA=first
  for(let i=0;i<count;i++){
    const u=(i+.5)/count-.5
    const lowB=i===count-1?last:at((i+1)/count-.5)
    sections.push({x:x+dx*u,z:z+dz*u,dx:dx/count,dz:dz/count,span:span/count,lowA,lowB})
    lowA=lowB
  }
  return sections
}

const shapes=new Map<number,T.BufferGeometry>()
export function kerbShape(lowA:boolean,lowB:boolean){
  const key=+lowA*2+Number(lowB)
  const cached=shapes.get(key)
  if(cached)return cached
  const positions:number[]=[],uv:number[]=[],colors:number[]=[],indices:number[]=[]
  // Both faces get a worn arris. A recessed toe and dark ends keep the
  // mortar line visible without a separate draw for each joint.
  function profile(low:boolean){
    const h=low?.022:.115
    return [[-.095,-.085,.32],[-.095,h-.019,.74],[-.076,h,1],
      [.076,h,1],[.095,h-.019,.74],[.095,-.085,.32]]
  }
  const a=profile(lowA),b=profile(lowB)
  function vertex(x:number,[z,y,light]:number[],u:number,v:number,tint=1){
    positions.push(x,y,z)
    uv.push(u,v)
    colors.push(light*tint,light*tint,light*tint)
  }
  for(let i=0;i<5;i++){
    const n=positions.length/3,v=[0,.145,.165,.28,.3,.445]
    for(const j of [i,i+1])vertex(-.5,a[j],0,v[j])
    for(const j of [i,i+1])vertex(.5,b[j],.76,v[j])
    indices.push(n,n+1,n+2,n+1,n+3,n+2)
  }
  for(const side of [-1,1]){
    const n=positions.length/3
    for(const p of side<0?a:b)vertex(side*.5,p,p[0],p[1],.60)
    for(let j=1;j<5;j++){
      if(side<0)indices.push(n,n+j+1,n+j)
      else indices.push(n,n+j,n+j+1)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  shapes.set(key,geo)
  return geo
}

export function drawKerb(batch:Batch,material:T.Material,height:Elevation,run:Run&{angle:number;n?:number},
  near:boolean,aged:boolean,cut:Cut){
  const {angle}=run,paint=run.n===undefined?undefined:whiteKerb(run.x,run.z,run.n)
  for(const {x,z,dx,dz,span,lowA,lowB} of kerbSections(run,near,cut)){
    const a=height(x-dx/2,z-dz/2),b=height(x+dx/2,z+dz/2)
    const q=new T.Quaternion().setFromEuler(new T.Euler(0,angle,Math.atan2(b-a,span),'YXZ'))
    // Position-based variation must not advance the parking or grass RNG.
    const grain=Math.sin(x*73.7+z*37.3)
    let tone=(aged?.8:1.28)*(.95+.14*grain)
    // Bare stones between the painted ones are worn and dark.
    if(paint===false)tone*=.55
    const tint=paint?new T.Color(2.9,3.05,3.5):new T.Color(tone*.8,tone,tone*1.2)
    const gap=Math.min(span*.1,.0045+.0015*grain)
    batch.stamp(kerbShape(lowA,lowB),material,x,(a+b)/2,z,Math.hypot(span,b-a)-gap,aged?.7:1,1,q,tint)
    if(near&&!lowA&&!lowB)batch.shadow(x,(a+b)/2,z,span*1.85,.53,angle)
  }
}

export function* drawKerbRun(batch:Batch,material:T.Material,height:Elevation,e:Edge,near:boolean,
  blockRoad:boolean,blocked:Cut,cut:Cut,fluff:ReturnType<typeof poplarPlan>){
  for(const stone of kerbStones(e)){
    const {x,z,n}=stone
    if(n%6===0)yield
    if(blocked(x,z))continue
    const aged=blockRoad&&Math.hypot(x,z+156)<155
    if(fluff&&!cut(x,z))fluff.kerb(x,z,stone.dx,stone.dz,e.a[0],e.a[1],calm(e.r))
    drawKerb(batch,material,height,stone,near,aged,cut)
  }
}
