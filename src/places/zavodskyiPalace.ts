import {Face} from '../masonry.ts'
import {inward} from '../classicalParts.ts'
import type {Point} from '../types.ts'
import type {Place} from './place.ts'

// Zavodskyi Palace of Culture at the end of its park, issues #245 and #251.
// A low sand-coloured front with eight square piers, read from the August
// 2016 panorama and older photographs; the plan is OSM. The hall roof behind
// is an estimate. See docs/places/culture-palaces.md.
const id=311086729
type Lod=0|1|2
const wall=0xe6cf9f,pier=0xe9e0c8,trim=0xf2ead6,plinth=0x9b917f,flat=0x76706a,roof=0xb79a6c,dark=0x4a3f36
const H={floor:.35,pier:4.2,band:4.9,front:6.9,wing:5.6,hall:9.2,ridge:11.2}
const south:Point=[4165.66,-4296.06],north:Point=[4147.68,-4345.04]
const near=(a:Point,b:Point)=>Math.hypot(a[0]-b[0],a[1]-b[1])<.3
const seven=7,pitch=2,porch=3.8,block=21.6

function windows(f:Face,from:number,to:number,y:number,lod:Lod,seed:number){
  const n=Math.floor((to-from)/4)
  for(let i=0;i<n;i++){
    const x=from+(i+.5)*(to-from)/n
    f.roomWindow(x,y+1.5,1.7,2.2,.03,(seed*5+i)%12)
    if(lod===2)continue
    f.box(x,y+1.32,2.1,.16,.14,.18,trim)
    f.box(x,y+3.7,2.1,.2,.12,.16,trim)
    for(const s of [-1,1])f.box(x+s*.95,y+1.45,.2,2.3,.09,.12,trim)
    // White grilles, visible on the park side.
    if(lod===0)for(let k=-2;k<=2;k++)f.box(x+k*.33,y+1.5,.03,2.2,.1,.03,0xe9e9e4)
  }
}
function side(f:Face,y:number,bottom:number,lod:Lod,seed:number){
  const w=f.length,b=f.batches
  f.panel(w/2,bottom,w,y+H.floor+.5-bottom,0,plinth,b.basement,1.4)
  f.panel(w/2,y+H.floor+.5,w,H.wing-H.floor-.5,0,wall,b.stucco,2.4)
  f.box(w/2,y+H.wing-.4,w+.4,.4,.35,.4,trim)
  windows(f,.8,w-.8,y,lod,seed)
}
// x grows from the north end here; the piers stand in the southern block.
function front(f:Face,y:number,bottom:number,lod:Lod){
  const w=f.length,b=f.batches,start=w-block,deep=-1.8,from=w-porch-seven*pitch,to=w-porch,mid=(from+to)/2,span=to-from
  f.panel(start/2,bottom,start,y+H.floor+.5-bottom,0,plinth,b.basement,1.4)
  f.panel(start/2,y+H.floor+.5,start,H.wing-H.floor-.5,0,wall,b.stucco,2.4)
  f.box(start/2,y+H.wing-.4,start,.4,.35,.4,trim)
  windows(f,.8,start-.4,y,lod,3)
  // The taller block steps forward from the wing.
  const out=.35
  for(const [a,e] of [[start,from],[to,w]] as const){
    f.box((a+e)/2,bottom,e-a,y+H.band-bottom,out,out,wall)
    if(lod<2)for(let k=1;k<6;k++)f.box((a+e)/2,y+.45+k*.72,e-a+.01,.03,out+.01,.02,0xcfb789)
  }
  f.box(w-block/2,y+H.band,block,H.front-H.band,out,8,wall,true)
  f.box(w-block/2,y+H.band-.05,block,.16,out+.1,.14,trim)
  f.box(w-block/2,y+H.front-.75,block+.5,.35,out+.35,8.6,trim)
  f.box(w-block/2,y+H.front-.4,block+.2,.5,out+.15,8.3,trim,true)
  if(lod===0)for(let x=start;x<=w;x+=.5)f.box(x,y+H.front-.93,.22,.18,out+.22,.22,trim)
  // Porch: dark glass, one open double door and posters behind the piers.
  f.panel(mid,y+H.floor,span,H.pier-H.floor,deep,0xb9a57d,b.stucco,2.4,.8)
  f.box(mid,bottom,span,y+H.floor-bottom,out+.6,out+.6-deep,0xa9a294)
  f.box(mid,y+H.floor-.17,span+.8,.17,out+.95,.4,0xa9a294)
  for(let i=0;i<seven;i++){
    const x=from+(i+.5)*pitch
    if(i>=5&&lod<2)continue
    f.pane(x,y+H.floor+.35,pitch-.5,H.pier-H.floor-.7,deep+.05,i+2,i===3?0x9aa5a8:0x6f7a7d)
    if(lod===2)continue
    f.box(x,y+2.75,pitch-.4,.1,deep+.1,.06,dark)
    if(i===3)f.box(x,y+H.floor,1.3,2.35,deep+.12,.06,0xe8e4da)
    else if(i%2)f.box(x,y+1.6,.55,.75,deep+.12,.03,0xf0eee6)
  }
  for(let i=0;i<=seven;i++)f.box(from+i*pitch,y+H.floor,.55,H.pier-H.floor,out,.6,pier,true)
  f.box(mid,y+H.pier,span+.55,H.band-H.pier,out+.03,out+.03-deep,trim)
}

export const place:Place={name:'zavodskyi-palace',buildings:[[id,{shell:({b,ring,y,bottom,lod,cap})=>{
  let main:Face|undefined
  for(let i=0;i<ring.length;i++){
    const a=ring[i],c=ring[(i+1)%ring.length],f=new Face(a,c,b)
    if(near(a,north)&&near(c,south))front(main=f,y,bottom,lod)
    else side(f,y,bottom,lod,i)
  }
  if(!main)return false
  cap(b,ring,y+H.wing,flat)
  // Auditorium: a plain raised block under a low hipped roof.
  const f=main,mid=f.length-block/2,l=mid-9,r=mid+9,n=-9,e=-46
  const corners=[inward(f,l,n),inward(f,r,n),inward(f,r,e),inward(f,l,e)]
  for(let i=0;i<4;i++){
    const s=new Face(corners[i],corners[(i+1)%4],b),w=s.length
    s.panel(w/2,y+H.wing-.2,w,H.hall-H.wing+.2,0,wall,b.stucco,2.4)
    s.box(w/2,y+H.hall-.3,w+.5,.3,.4,.45,trim)
  }
  const h=y+H.hall,p=y+H.ridge,o=.4
  f.poly([l-o,h,n+o],[r+o,h,n+o],[mid,p,n-9],[mid,p,n-9],roof)
  f.poly([r+o,h,e-o],[l-o,h,e-o],[mid,p,e+9],[mid,p,e+9],roof,.8)
  f.poly([r+o,h,n+o],[r+o,h,e-o],[mid,p,e+9],[mid,p,n-9],roof,.9)
  f.poly([l-o,h,e-o],[l-o,h,n+o],[mid,p,n-9],[mid,p,e+9],roof,.86)
  return true
}}]]}
