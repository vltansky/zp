import {openAt,shopHour} from './shopHours.ts'

type Position={x:number;y:number;z:number}
type Wall={x:number;z:number;u:number;v:number}
type Lamp='globe'|'hood'|'round'|'box'
type Mount='entry'|'passage'|'shop'
export type PorchLamp=Position&{nx:number;nz:number;kind:Lamp;mount:Mount;halfSpan?:number;shopRow?:number}

// Each mounting point is expressed in the face's own frame, just like
// the physical shade. It leaves the stream with the owning wall.
export function fixture(face:Wall,u:number,y:number,d:number,kind:Lamp,mount:Mount='entry'):PorchLamp{
  const {x,z,u:tx,v:tz}=face
  return {x:x+u*tx-d*tz,y,z:z+u*tz+d*tx,nx:-tz,nz:tx,kind,mount}
}

// Face spans the tunnel mouth from its left jamb. The half span is also
// the cut-off for light that would otherwise leak into the adjacent passage.
export function ceilingStrip(face:Wall,halfSpan:number,y:number,d:number):PorchLamp{
  return {...fixture(face,halfSpan,y,d,'hood','passage'),halfSpan}
}

// The terrain already reaches the minimum WebGL2 sampler budget. Two
// vec4s per local light avoid a new sampler and per-tile shader variants.
export const limit=10
const fade=(n:number)=>{
  const x=Math.min(1,Math.max(0,n))
  return x*x*(3-2*x)
}
const better=(ra:number,a:PorchLamp,rb:number,b:PorchLamp)=>
  ra!==rb?ra<rb:a.x!==b.x?a.x<b.x:a.z!==b.z?a.z<b.z:a.y<b.y

const topSources:PorchLamp[]=new Array(limit+1)
const topRanges=new Float64Array(limit+1)
// Populates top limit+1 fixtures in scratch buffers with zero allocations.
export function pickPorches(sources:PorchLamp[],eye:Position,visit:(source:PorchLamp,weight:number)=>void){
  const want=limit+1,hour=shopHour.value,ex=eye.x,ey=eye.y,ez=eye.z
  let found=0
  for(let i=0;i<sources.length;i++){
    const source=sources[i],dx=source.x-ex,dz=source.z-ez
    if(Math.abs(dx)>=56||Math.abs(dz)>=56)continue
    if(source.shopRow!==undefined&&!openAt(source.shopRow,hour))continue
    // A lamp across a solid pier should fade before one above the viewer.
    // Penalise lateral distance continuously to avoid a jump at the jamb.
    const outside=source.halfSpan?Math.max(0,Math.abs(dx*source.nz-dz*source.nx)-source.halfSpan):0
    const dy=source.y-ey,range=dx*dx+dy*dy+dz*dz+9*outside*outside
    if(range>=56*56)continue
    if(found===want&&!better(range,source,topRanges[found-1],topSources[found-1]))continue
    let k=found<want?found++:found-1
    while(k>0&&better(range,source,topRanges[k-1],topSources[k-1])){
      topSources[k]=topSources[k-1];topRanges[k]=topRanges[k-1];k--
    }
    topSources[k]=source;topRanges[k]=range
  }
  // Compare against the first excluded fixture. When two cross the
  // budget boundary both approach zero before their order flips.
  const edge=Math.sqrt(found>limit?topRanges[limit]:56*56)
  const count=Math.min(found,limit)
  for(let i=0;i<count;i++){
    const d=Math.sqrt(topRanges[i])
    visit(topSources[i],fade((56-d)/23)*fade((edge-d)/4))
  }
}
export function selectPorches(sources:PorchLamp[],eye:Position){
  const out:{source:PorchLamp;weight:number}[]=[]
  pickPorches(sources,eye,(source,weight)=>out.push({source,weight}))
  return out
}
