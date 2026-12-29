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
export function selectPorches(sources:PorchLamp[],eye:Position){
  const ranked=[]
  for(const source of sources){
    const dx=source.x-eye.x,dy=source.y-eye.y,dz=source.z-eye.z
    if(Math.abs(dx)>=56||Math.abs(dz)>=56)continue
    if(source.shopRow!==undefined&&!openAt(source.shopRow,shopHour.value))continue
    // A lamp across a solid pier should fade before one above the viewer.
    // Penalise lateral distance continuously to avoid a jump at the jamb.
    const outside=source.halfSpan?Math.max(0,Math.abs(dx*source.nz-dz*source.nx)-source.halfSpan):0
    const range=dx*dx+dy*dy+dz*dz+9*outside*outside
    if(range<56*56)ranked.push({source,range})
  }
  // Compare against the first excluded fixture. When two cross the
  // budget boundary both approach zero before their order flips.
  ranked.sort((a,b)=>a.range-b.range||a.source.x-b.source.x||a.source.z-b.source.z||a.source.y-b.source.y)
  const edge=Math.sqrt(ranked[limit]?.range??56*56)
  const fade=(n:number)=>{
    const x=Math.min(1,Math.max(0,n))
    return x*x*(3-2*x)
  }
  return ranked.slice(0,limit).map(({source,range})=>{
    const d=Math.sqrt(range)
    return {source,weight:fade((56-d)/23)*fade((edge-d)/4)}
  })
}
