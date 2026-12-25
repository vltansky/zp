import {addedSubstations,mappedSubstations} from '../centre/notesPlan.ts'
import {Face} from '../masonry.ts'
import type {Place} from './place.ts'
import type {Point} from '../types.ts'

// City transformer substations: a windowless rendered box, steel double doors
// with louvres on the long side, a flat roof with a thin overhang. The type is
// common to the whole city; the doors' side and the paint are inferred.
const renders=[0xb9b4a8,0xa8a59c,0xc4b79a,0xada08c],doors=[0x5c6b62,0x6d7072,0x55656f,0x7a5a45]
const numbers=new Map([[434876751,'ТП-620']])
const signed=(p:Point[])=>p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a[0]*b[1]-b[0]*a[1]},0)

export const place:Place={name:'substations',buildings:[...addedSubstations.map(b=>b.id),...mappedSubstations].map(id=>[id,{replace:({b,building,elevation,lod,cap})=>{
  const p=signed(building.p)>0?[...building.p].reverse():building.p
  const g=p.map(q=>elevation(...q)),low=Math.min(...g)-.3,y=Math.max(...g)+.12,n=Math.abs(id)%4
  const fs=p.map((q,i)=>new Face(q,p[(i+1)%p.length],b)),h=3.7,tint=renders[n],steel=doors[(Math.abs(id)>>2)%4]
  const front=fs.reduce((a,f)=>f.length>a.length+.05?f:a)
  for(const f of fs){
    const L=f.length
    f.panel(L/2,low,L,y+.35-low,.03,0x85817a)
    f.panel(L/2,y+.35,L,h-.35,0,tint,b.stucco)
    f.box(L/2,y+h,L+.5,.22,.26,.3,0x8b8983)
    if(f===front||lod===2)continue
    for(let x=1.3;x<L-1;x+=2.6)f.box(x,y+2.75,.9,.45,.03,.03,0x4b4f4e)
  }
  cap(b,p,y+h+.2,0x5d5b58)
  const L=front.length,count=Math.max(1,Math.min(3,Math.floor((L-.6)/2.4)))
  for(let i=0;i<count;i++){
    const x=L*(i+.5)/count
    front.box(x,y,1.96,2.5,.05,.05,0x3f4442)
    for(const s of [-1,1]){
      front.box(x+s*.46,y+.06,.88,2.36,.085,.035,steel)
      if(lod)continue
      for(let k=0;k<6;k++)front.box(x+s*.46,y+.4+k*.075,.56,.035,.105,.02,0x474d4b)
      for(let k=0;k<4;k++)front.box(x+s*.46,y+1.86+k*.075,.56,.035,.105,.02,0x474d4b)
    }
    if(lod)continue
    front.box(x+.08,y+1.12,.05,.16,.12,.04,0x2e3231)
    // Yellow warning triangle on every left leaf.
    front.poly([x-.6,y+1.42,.09],[x-.32,y+1.42,.09],[x-.46,y+1.66,.09],[x-.46,y+1.66,.09],0xe0b321)
    front.poly([x-.475,y+1.46,.094],[x-.445,y+1.46,.094],[x-.455,y+1.58,.094],[x-.47,y+1.58,.094],0x1d1d1b)
    front.box(x,low,2.3,y-low+.03,.9,.9,0x908c84)
  }
  const label=numbers.get(id)
  if(label&&lod<2)front.text(label,L/2,y+2.95,.34,.03,0x9c2f27)
  return true
}}])}
