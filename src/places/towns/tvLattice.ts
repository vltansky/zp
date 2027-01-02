import {Face,type Batches,type Vertex} from '../../masonry.ts'
import type {Elevation,Point} from '../../types.ts'
import type {FarTier} from '../place.ts'
import {bar} from './mykolaiv/parts/lattice.ts'

const red=0xc2483d,white=0xe9e9e6,zinc=0xa9adb0,concrete=0x9c9a93

/** Half a side by height, both as shares of the base and of the whole mast. */
const profile=[[0,1],[.08,.8],[.23,.5],[.64,.27],[.641,.16],[.93,.12]] as const
/** Half a side at a share of the height; the antenna above .93 is a thin rod. */
const share=(t:number)=>{
  if(t>.93)return .06
  const i=Math.max(1,profile.findIndex(([h])=>h>=t)),[h0,a]=profile[i-1],[h1,c]=profile[i]
  return a+(c-a)*(t-h0)/(h1-h0)
}
const decks=[.23,.385,.475,.56,.64,.75,.93]

/** The same outline past the streamed streets. The sides stand in at .55 of
 * the legs, because a lattice lets most of the sky through. */
export function tvLatticeFar(height:number,side:number):FarTier[]{
  const half=(side/2-1.2)*.55,tiers:FarTier[]=[]
  for(let band=0;band<9;band++){
    const ends=[band/9,...profile.map(([h])=>h).filter(h=>h>band/9&&h<(band+1)/9),(band+1)/9]
    for(let i=1;i<ends.length;i++){
      const low=ends[i-1],high=ends[i]
      tiers.push({low:low*height,high:high*height,foot:half*share(low),head:half*share(high),tint:band%2?white:red})
    }
  }
  return tiers
}

/** Four-legged television mast over its surveyed square footprint. The tier
 * heights follow the common lattice series, not a survey of either mast. */
export function tvLattice(b:Batches,ring:readonly Point[],height:number,elevation:Elevation,lod:0|1|2){
  const n=ring.length,x=ring.reduce((s,p)=>s+p[0],0)/n,z=ring.reduce((s,p)=>s+p[1],0)/n
  const [p,q,r]=ring,u=Math.hypot(q[0]-p[0],q[1]-p[1]),v=Math.hypot(r[0]-q[0],r[1]-q[1])
  const f=new Face([x,z],[x+(q[0]-p[0])/u,z+(q[1]-p[1])/u],b)
  const y0=elevation(x,z),base=Math.min(u,v)/2-1.2,top=height*.93
  const half=(y:number)=>base*share(Math.min(.93,y/height))
  const paint=(y:number)=>Math.floor(y/height*9)%2?white:red
  const at=(side:number,along:number,y:number):Vertex=>{
    const h=half(y),c=[1,0,-1,0][side],s=[0,1,0,-1][side]
    return [c*h-s*h*along,y0+y,s*h+c*h*along]
  }
  const thick=[1,1.3,1.8][lod],waist=.64*height
  for(let y=.8;y<top-.5;){
    const step=Math.min(Math.max(2.9,half(y)*[1.25,1.7,2.4][lod]),top-y)
    const next=y<waist&&y+step>waist-2?waist+.2:y+step,col=paint(y)
    const leg=(y<.23*height?.55:y<waist?.42:.3)*thick,web=(y<.23*height?.26:y<waist?.22:.16)*thick
    for(let side=0;side<4;side++){
      bar(f,at(side,-1,y),at(side,-1,next),leg,col)
      bar(f,at(side,-1,next),at(side,1,next),web,col)
      bar(f,at(side,-1,y),at(side,1,next),web,col)
      bar(f,at(side,1,y),at(side,-1,next),web,col)
    }
    y=next
  }
  for(const share of decks){
    const y=share*height-.01,w=2*(half(y)+1)
    f.box(0,y0+y,w,.18,w/2,w,zinc,true)
    if(lod===0)for(const rise of [.55,1.1])for(const s of [-1,1]){
      f.box(0,y0+y+rise,w,.06,s*w/2+.03,.06,zinc,true)
      f.box(s*w/2,y0+y+rise,.06,.06,w/2,w,zinc,true)
    }
  }
  bar(f,[0,y0+top,0],[0,y0+height,0],.4*thick,red)
  for(const sx of [-1,1])for(const sz of [-1,1]){
    const a=sx*base,d=sz*base,ground=elevation(x+a*f.u-d*f.v,z+a*f.v+d*f.u)
    f.box(a,ground-1,2.4,Math.max(1.4,y0+.8-ground+1),d+1.2,2.4,concrete,true)
  }
}
