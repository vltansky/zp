import {Face} from '../../../masonry.ts'
import type {Place} from '../../place.ts'
import {archway,leafColumn} from './parts/archway.ts'
import {axes,band,block,sides,type Lod,type Rect} from './parts/masses.ts'
import {dark} from './parts/openings.ts'

// Summer of 2016: the new front is up, the work goes on. Forms follow a photograph of 2020, with
// empty openings, no lettering and no roof lantern. Scaffolds stand inside the mapped outline.
const wall=0xe6dbbb,trim=0xf3edda,block1=0xc9c4b8,roof=0x8a8f94,pipe=0x8d9398,plank=0xa98a5c,net=0x8ba391
const back=-62.4,plane=-1.7,hollow=0x2f3437

/** An opening without a frame yet. */
const gap=(f:Face,x:number,y:number,w:number,h:number,d:number)=>f.panel(x,y,w,h,d+.05,hollow)

function scaffold(f:Face,x0:number,x1:number,y:number,top:number,lod:Lod,covered:readonly number[]){
  const d0=plane+.25,d1=-.25,lifts=Math.floor((top-y)/2),n=Math.max(1,Math.round((x1-x0)/2.1))
  for(let k=1;k<=lifts;k++)f.box((x0+x1)/2,y+2*k-.08,x1-x0,.08,d1,d1-d0,plank,true)
  for(const k of covered)if(k<lifts)f.box((x0+x1)/2,y+2*k+.05,x1-x0,1.9,d1+.06,.03,net,true)
  if(lod===2)return
  const t=.07
  for(let i=0;i<=n;i++)for(const d of [d0+t,d1])f.box(x0+(x1-x0)*i/n,y,t,top-y+.9,d,t,pipe,true)
  if(lod)return
  for(let k=1;k<=lifts;k++)for(const h of [.5,1])f.box((x0+x1)/2,y+2*k+h,x1-x0,t*.7,d1,t*.7,pipe,true)
  for(let i=0;i<n;i++)for(let k=0;k<lifts;k++){
    if((i+k)%2)continue
    const a=x0+(x1-x0)*i/n,b=x0+(x1-x0)*(i+1)/n,l=y+2*k,d=d1+.02
    f.poly([a,l,d],[a+.07,l,d],[b,l+2,d],[b-.07,l+2,d],pipe)
  }
}

function portico(f:Face,m:number,y:number,lod:Lod){
  // The wall behind the arcade stays in deep shade.
  f.panel(m,y+.3,12.8,6.8,plane+.04,0x8d8676)
  const arches=[-3.6,0,3.6],half=1.15,spring=y+5.75,top=y+7.1,x0=m-6.7,x1=m+6.7
  block(f,[x0-.3,x1+.3,plane-.2,0],y-.8,y+.3,0xa9a498)
  for(const [i,a] of arches.entries())
    archway(f,{x0:i?m+a-1.8:x0,x1:i<2?m+a+1.8:x1,x:m+a,r:half,spring,top,d:-.35,t:.9},lod,wall,trim)
  // Each pier is a slab with two slim columns before it.
  for(const [a,b] of [[x0,m-4.75],[m-2.45,m-1.15],[m+1.15,m+2.45],[m+4.75,x1]]){
    const c=(a+b)/2
    f.box(c,y+.3,b-a,5.5,-.5,.6,wall,true)
    f.box(c,spring-.32,b-a+.2,.32,-.2,.95,trim,true)
    for(const q of [-.34,.34])leafColumn(f,c+q*(b-a),-.45,y+.3,spring-.3,.22,lod,trim)
  }
  block(f,[x0,x1,plane-.1,-.3],top,y+8.5,wall)
  for(const [h,t,o] of [[7.1,.25,.1],[8.3,.3,.2],[8.6,.35,.55]])block(f,[x0-o,x1+o,plane-.1,-.55+o],y+h,y+h+t,trim)
  for(const a of arches){gap(f,m+a,y+.3,1.5,2.6,plane);gap(f,m+a,y+3.5,1.5,2.3,plane)}
}

function corner(f:Face,x0:number,x1:number,y:number,lod:Lod){
  const m=(x0+x1)/2,w=x1-x0-.7
  // The glazed bays are still open to the floor slabs.
  gap(f,m,y+.2,w,8.5,plane)
  for(const h of [2.95,5.75])f.box(m,y+h,w,.3,plane+.12,.1,0xb3b0a6)
  for(const q of [-1,1])f.box(m+q*w/6,y+.2,.28,8.5,plane+.1,.08,0xb3b0a6)
  f.box(m,y+8.7,x1-x0+.2,.3,plane+.35,.4,trim)
  f.box(m,y+10.1,x1-x0+.4,.4,plane+.6,.7,trim)
  if(!lod)for(const x of axes(x0+.3,x1-.3,3))f.box(x,y+9.2,.55,.7,plane+.14,.16,trim)
}

export const place:Place={name:'kherson-cinema',buildings:[[130756586,{
  shell({building:{p},b,y,bottom,cap,ring,lod}){
    if(p.length!==5)return false
    const f=new Face(p[0],p[4],b),l=f.length,m=l/2
    const body:Rect=[0,l,back,plane],mid:Rect=[4.5,l-4.5,-16,plane+.02],attic:Rect=[m-5.9,m+5.9,-15,plane+.5]
    block(f,body,bottom,y+10.3,wall)
    band(f,[0,l,back+.15,plane-.15],bottom,y+.5-bottom,.1,0xa9a498)
    block(f,mid,y,y+11.3,wall)
    block(f,[mid[0]-.6,mid[1]+.6,-16.6,plane+.7],y+11.3,y+11.75,trim)
    block(f,[mid[0]-.3,mid[1]+.3,-16.3,plane+.35],y+11.05,y+11.3,trim)
    block(f,attic,y+8.9,y+12.3,wall)
    block(f,[attic[0]-.35,attic[1]+.35,-15.3,plane+.85],y+12.3,y+12.6,trim)
    block(f,[m-3.1,m+3.1,-14,plane+.9],y+8.9,y+12.9,wall)
    block(f,[m-3.4,m+3.4,-14.3,plane+1.2],y+12.9,y+13.2,trim)
    for(const q of [-1.75,0,1.75])gap(f,m+q,y+10,1.35,2,plane+.9)
    for(const s of [-1,1])for(const h of [1.6,4,6.4])gap(f,m+s*8.3,y+h,.95,1,plane+.02)
    corner(f,.1,4.5,y,lod);corner(f,l-4.5,l-.1,y,lod)
    portico(f,m,y,lod)
    const [,right,rear,left]=sides(f,body)
    for(const s of [right,rear,left]){
      // Bare masonry between concrete posts: nothing is known of these sides.
      const n=Math.round(s.length/6)
      s.box(s.length/2,y+.5,s.length-.02,9,.03,.04,block1)
      for(let i=0;i<=n;i++)s.box(.25+(s.length-.5)*i/n,y+.5,.5,9.3,.1,.12,0xb3b0a6)
      for(const h of [5,9.8])s.box(s.length/2,y+h,s.length,.35,.1,.12,0xb3b0a6)
    }
    cap(b,ring,y+10.35,roof)
    block(f,[3,l-3,-40,-17],y+10.3,y+12.2,block1)
    block(f,[2.8,l-2.8,-40.2,-16.8],y+12.2,y+12.4,roof)
    scaffold(f,.2,4.6,y,y+10.1,lod,[2,3])
    scaffold(f,l-6.4,l-.2,y,y+10.1,lod,[1,2,3,4])
    return true
  }
}]]}
