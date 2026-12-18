import type {Face,Vertex} from './masonry.ts'
import {strip} from './fittings.ts'
import type {Lod} from './poliakStone.ts'

type Style='clock'|'timber'|'east'|'low'
const eave=0x775046,iron=0x514d4a

// Roof depth follows each street wall rather than spanning the entire
// concave footprint. Setbacks and open passages stay outside the red slopes.
export function wingRoof(f:Face,top:number,lod:Lod,style:Style){
  const w=f.length,clock=style==='clock',gable=style==='timber'
  const depth=clock?14.38:style==='low'?12.08:13.06
  const rise=clock?2.011:style==='low'?1.723:2.614
  const pitch=top+rise,r=depth*.5
  const start=gable?0:r,finish=style==='east'?w:w-r
  const a:Vertex=[start,pitch,-r],b:Vertex=[finish,pitch,-r]
  const l:Vertex=[-.16,top,.24],q:Vertex=[w+.16,top,.24]
  const s:Vertex=[-.16,top,-depth],t:Vertex=[w+.16,top,-depth]
  f.poly(l,q,b,a,clock?0x995944:0xa05b47)
  f.poly(t,s,a,b,0x7e5149)
  f.poly(s,l,a,a,0x875341)
  f.poly(q,t,b,b,0x95523f)
  f.box(w*.5,top-.061,w+.451,.112,.293,.428,eave,true)
  const stacks=Math.max(2,Math.round(w/(clock?14.3:10.12)))
  for(let i=0;i<stacks;i++){
    const x=(i+.651)*w/stacks,d=-r*.66
    f.box(x,top+.924,1.136,1.978,d,1.159,0xd6b692,true)
    f.box(x,top+2.832,1.27,.143,d+.055,1.273,0x806453,true)
    if(lod===2)continue
    f.box(x,top+2.716,1.183,.111,d+.033,1.214,0xb4987a)
    if(!clock||i%2)continue
    f.box(x+1.638,top+.368,1.474,.824,-1.294,1.731,0xc19872,true)
    f.panel(x+1.638,top+.584,.961,.515,-1.266,iron)
    for(const sign of [-1,1])strip(f,x+1.638,top+1.694,x+1.638+sign*.882,top+1.126,-1.19,.152,eave)
    f.poly([x+.79,top+1.143,-1.27],[x+2.482,top+1.143,-1.27],[x+1.638,top+1.672,-1.27],[x+1.638,top+1.672,-1.27],0xb4947d)
  }
  if(lod===2)return
  for(const y of [.459,.692])f.panel(w*.5,top+y,w,.03,-.171,iron)
  for(let i=.343;i<w;i+=lod?1.42:.739)f.panel(i,top+.103,.026,.619,-.175,iron)
  if(lod===1)return
  // Standing seams stop on the hips. Converging all lines to the ridge
  // would create a conspicuous fan above the shallow clock façade.
  for(let x=.194;x<w;x+=.717){
    const t=Math.min(1,gable?1:x/r,style==='east'?1:(w-x)/r)
    const h=top+rise*t+.042,d=.24-t*(r+.24)
    f.poly([x,top+.042,.24],[x+.029,top+.042,.24],[x+.029,h,d],[x,h,d],0x7e4434)
  }
  for(const t of [.251,.767]){
    const x=w*t
    f.box(x,top+.86,.043,3.17,-2.435,.062,iron,true)
    for(const h of [3.572,3.986])f.panel(x,top+h,1.377,.033,-2.39,iron)
  }
}
