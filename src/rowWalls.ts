import {Face,type Batches,type Vertex} from './masonry.ts'
import {archBase} from './courtyardArchPlan.ts'
import type {RowArch} from './passageRows.ts'
import type {Elevation} from './types.ts'
import type {Mouth} from './courtyardArch.ts'
import {curve} from './april.ts'

type Lod=0|1|2
const sand=0xd5b397,light=0xf0dfc7,iron=0x463a36

// Clip each wall independently. An endpoint often sits on a vertex, so
// exactly half of a mouth can belong to the next wall of the same wing.
export function rowCuts(f:Face,arches:RowArch[],grade:Elevation){
  const result:Mouth[]=[]
  for(const a of arches){
    const dot=f.u*a.u+f.v*a.v
    if(Math.abs(dot)<.9)continue
    const front=dot>0,d=front?0:a.length
    const dx=a.x+a.v*d-f.x,dz=a.z-a.u*d-f.z
    if(Math.abs(dx*f.v-dz*f.u)>.37)continue
    const mid=(dx*a.u+dz*a.v)/dot,half=a.half/Math.abs(dot)
    const l=Math.max(0,mid-half),r=Math.min(f.length,mid+half)
    if(l+.002>=r)continue
    result.push({x:(l+r)/2,half:(r-l)/2,front,ceiling:archBase(a,grade)+a.clearance,grand:false,spans:[]})
  }
  // A single ordered pass owns all solid intervals between openings.
  result.sort((a,b)=>a.x-b.x)
  if(result.length){
    let prev=0
    for(const m of result){
      const end=m.x-m.half
      if(end>prev+.001)result[0].spans.push([(prev+end)/2,end-prev])
      prev=m.x+m.half
    }
    if(f.length>prev+.001)result[0].spans.push([(prev+f.length)/2,f.length-prev])
  }
  return result
}

function axisFace(b:Batches,a:RowArch){
  return new Face([a.x-a.u*a.half,a.z-a.v*a.half],[a.x+a.u*a.half,a.z+a.v*a.half],b)
}
export function rowLining(b:Batches,a:RowArch,id:number,grade:Elevation,lod:Lod){
  const f=axisFace(b,a),r=a.half,len=a.length,y=archBase(a,grade),h=a.clearance
  const cinema=id===680080215,clock=id===92417267,hospital=id===113560155,utility=h<4.1
  const stone=utility?0x979189:clock?0xd8bea2:sand
  const spring=cinema?h-r:h
  for(const side of [-1,1]){
    const x=r+side*(r+.07)
    f.box(x,y-2,.14,spring+2,.15,len+.3,utility?0x7d736a:0xa78a74,true)
    f.box(x,y-1.2,.17,1.93,.18,len+.36,0x594d45,true)
    f.box(x,y+.71,.19,.064,.18,len+.36,stone,true)
    if(hospital||clock)continue
    for(const z of [.16,-len+.13]){
      f.box(x,y-1,.34,spring+1,z,.3,stone,true)
      f.box(x,y+spring-.2,.46,.2,z+.084,.48,light,true)
      if(!lod&&!utility)for(let j=0;j<spring-.9;j+=.39)f.box(x,y+.76+j,.36,.021,z+.02,.34,iron,true)
    }
  }
  if(cinema){
    const arc=(i:number,d:number,rad=r):Vertex=>{
      const t=i*Math.PI/24
      return [r-rad*Math.cos(t),y+spring+rad*Math.sin(t),d]
    }
    for(let i=0;i<24;i++){
      f.poly(arc(i,.16),arc(i,-len-.14),arc(i+1,-len-.14),arc(i+1,.16),0x816550)
      for(const d of [.17,-len-.16]){
        const p=arc(i,d),q=arc(i+1,d)
        const t:Vertex=[q[0],y+h,d],s:Vertex=[p[0],y+h,d]
        if(d>0)f.poly(p,q,t,s,stone)
        else f.poly(s,t,q,p,stone)
      }
      if(lod!==2)for(let d=0;d<len;d+=2.4)
        f.poly(arc(i,d*-1,r-.045),arc(i,-d-.12,r-.045),arc(i+1,-d-.12,r-.045),arc(i+1,-d,r-.045),sand)
    }
    curve(f,r,y+spring,r+.12,.26,.25,light)
    curve(f,r,y+spring,r+.32,.28,.096,iron)
    f.box(r,y+h-.19,.42,.62,.4,.51,light,true)
  }else{
    f.box(r,y+h,2*r+.04,.13,.11,len+.24,0x8d7b69,true)
    if(!hospital&&!clock)for(const d of [.32,-len+.12]){
      f.box(r,y+h,2*r+.62,.19,d,.46,stone,true)
      f.box(r,y+h+.17,2*r+.81,.097,d+.04,.54,light,true)
    }
  }
  if(lod!==2){
    for(let d=1;d<len;d+=2.6){
      if(!cinema)f.box(r,y+h-.11,2*r,.12,-d,.23,stone,true)
      f.box(r,y+h-.18,.64,.088,-d,.26,iron,true)
      f.lightStrip(r,y+h-.16,.49,.044,.004-d,0xffdc99)
    }
  }
  if(cinema||clock){
    const point=(x:number,d:number):Vertex=>[x+r,grade(a.x+x*a.u+d*a.v,a.z+x*a.v-d*a.u)+.069,-d]
    for(let j=-1;j<=Math.ceil(len);j++)f.poly(point(-r,j),point(r,j),point(r,j+1),point(-r,j+1),j%2?0x908176:0x958679)
  }
}
