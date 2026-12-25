import {vinterId} from './scenery/vinterPlan.ts'
import {Face,type Batches} from '../masonry.ts'
import type {Point} from '../types.ts'
import type {Place} from './place.ts'

type Cap=(b:Batches,ring:Point[],y:number,tint:number)=>void
const render=0xdedcd4,trim=0xeeece5,shade=0xc3c1b9,stone=0xe4dfd2,frame=0x7a4540,balcony=0xa9533f
const bay=3.7,sills=[1.45,5.85,10.25]

/** Slender steel frame, the glass and its cross bar. */
function light(f:Face,x:number,y:number,w:number,h:number,seed:number,lod:number,wood:boolean){
  const tint=wood?frame:0xeceae4
  f.panel(x,y-.06,w+.14,h+.12,.03,tint)
  f.pane(x,y,w,h,.045,1+seed%5,0x93a4ad)
  if(lod)return
  for(const t of [-1/6,1/6])f.box(x+t*w,y,.06,h,.05,.03,tint)
  f.box(x,y+h*.66,w,.07,.05,.03,tint)
}

/** Street fronts: end bays with balconies between pilasters, medallions between floors. */
function street(f:Face,base:number,bottom:number,ground:(x:number)=>number,lod:number,edge:number){
  const w=f.length,end=7.2,count=Math.round((w-2*end)/bay),pitch=(w-2*end)/count
  f.panel(w/2,bottom,w,base-.35-bottom,.1,stone,f.batches.basement)
  f.box(w/2,base-.35,w+.1,.32,.1,.16,trim)
  f.box(w/2,base+13.55,w+.3,.36,.02,.35,trim)
  f.box(w/2,base+13.95,w+.9,.4,.02,.7,trim)
  if(lod<2)for(let x=.4;x<w;x+=lod?1.6:.8)f.box(x,base+13.3,.22,.28,.02,.4,shade)
  for(let k=0;k<count;k++){
    const x=end+pitch*(k+.5),seed=k*3+edge
    f.box(x-pitch/2,base,.62,13.5,.02,.18,trim)
    for(const [j,s] of sills.entries())light(f,x,base+s,1.95,2.15,seed+j*7,lod,edge%2===1&&(k+j)%3!==0)
    if(lod===2)continue
    // Square panels under the second row, round medallions under the third.
    f.box(x,base+4.35,.8,.8,.02,.07,trim);f.box(x,base+4.55,.4,.4,.09,.05,shade)
    for(let i=0;i<3;i++){
      const r=.62-.18*i,d=.02+.05*i
      f.box(x,base+9.25-r,r*1.24,2*r,d,.05,i%2?shade:trim)
      f.box(x,base+9.25-r*.62,2*r,r*1.24,d,.05,i%2?shade:trim)
    }
    // Arched basement lights appear where the street falls away.
    if(base-ground(x)>2){
      f.box(x,base-2.05,2.1,1.35,.1,.03,0x8d897f);f.pane(x,base-1.95,1.8,1.15,.14,seed%5,0x7f8d92)
      f.box(x,base-.8,1.3,.22,.1,.05,0x8d897f)
    }
    if(!lod&&(k*5+edge)%3===0){
      f.box(x+pitch*.42,base+7.2,.8,.56,.1,.34,0xd9dad6)
    }
  }
  f.box(w-end,base,.62,13.5,.02,.18,trim)
  for(const c of [end/2,w-end/2]){
    for(const t of [-1,1]){
      f.box(c+t*2.35,base,.95,13.1,.02,.34,trim)
      if(!lod)for(const g of [-.25,0,.25])f.box(c+t*2.35+g,base+.4,.06,12.2,.36,.02,shade)
      f.box(c+t*2.35,base+13.05,1.2,.3,.02,.42,shade)
    }
    for(const [j,s] of sills.entries()){
      light(f,c,base+s,2.1,2.4,edge+j,lod,true)
      if(!j||lod===2)continue
      f.box(c,base+s-.5,3.3,.18,.02,.95,shade)
      f.box(c,base+s+.42,3.3,.07,.9,.06,balcony)
      if(!lod)for(let i=0;i<=12;i++)f.box(c-1.6+i*3.2/12,base+s-.32,.1,.76,.91,.04,balcony)
      else f.panel(c,base+s-.32,3.3,.76,.92,balcony)
    }
  }
  // Roof balustrade over the cornice.
  f.box(w/2,base+15.2,w,.14,-.5,.24,trim)
  if(lod<2)for(let x=.3,i=0;x<w;x+=lod?1.15:.46,i++){
    const pier=i%(lod?4:8)===0
    f.box(x,base+14.35,pier?.42:.13,.86,pier?-.52:-.44,pier?.28:.13,trim)
  }else f.panel(w/2,base+14.35,w,.86,-.4,shade)
}

/** Octagonal turret over the corner with a low dome, flagpole and flag. */
function turret(b:Batches,[x,z]:Point,base:number,lod:number,cap:Cap){
  const ring=(r:number):Point[]=>Array.from({length:8},(_,i)=>{
    const a=(i+.5)*Math.PI/4
    return [x-r*Math.cos(a),z+r*Math.sin(a)] as Point
  })
  const drum=(r:number,low:number,high:number,tint:number,windows=false)=>{
    const p=ring(r)
    for(const [i,a] of p.entries()){
      const f=new Face(a,p[(i+1)%8],b),w=f.length
      f.panel(w/2,low,w,high-low,0,tint,b.stucco)
      if(!windows||lod===2)continue
      f.pane(w/2,low+.5,w*.46,high-low-.95,.03,2,0x7f929b)
      for(const s of [.16,.84])f.box(w*s,low,.3,high-low,.02,.16,trim)
    }
    cap(b,p,high,0xb9b8b1)
  }
  drum(3.1,base+14.4,base+16.2,trim)
  drum(2.35,base+16.2,base+20,render,true)
  drum(2.85,base+20,base+20.5,trim)
  for(const [r,h] of [[2.2,.5],[1.7,.95],[1,1.3],[.35,1.9]])drum(r,base+20.5,base+20.5+h,0xbfc2bd)
  if(lod===2)return
  const f=new Face([x-1,z],[x+1,z],b)
  f.box(1,base+22,.07,3,0,.07,0xc9c9c4)
  f.box(1.62,base+24.35,1.15,.32,0,.02,0x2f6fc0,true)
  f.box(1.62,base+24.03,1.15,.32,0,.02,0xf0c92e,true)
}

export const place:Place={name:'vinter10',buildings:[[vinterId,{
  facade({b,building,ring,y,bottom,lod,elevation,cap}){
    const base=y+1.4
    for(const [i,a] of ring.entries()){
      const c=ring[(i+1)%ring.length],f=new Face(a,c,b),w=f.length
      f.panel(w/2,bottom,w,base+14.4-bottom,0,render,b.stucco)
      const front=w>95?1:w>49&&w<51?2:0
      if(front){
        street(f,base,bottom,x=>elevation(f.x+f.u*x,f.z+f.v*x),lod,front)
        // The door on the boulevard, six metres from the corner.
        if(front===1){
          const back=building.p[9],near=Math.hypot(back[0]-a[0],back[1]-a[1])<1?6.2:w-6.2
          const x=f.x+f.u*near,z=f.z+f.v*near,g=elevation(x,z)
          f.box(near,g-.1,2.5,3,.1,.12,0x8d897f);f.pane(near,g,1.9,2.6,.23,13,0x9a7a60)
          f.box(near,g+2.9,3.2,.2,.1,1.1,shade)
        }
        continue
      }
      // Courtyard sides are plain.
      f.box(w/2,base+13.95,w+.3,.35,.02,.3,trim)
      const n=Math.max(1,Math.round(w/4.2))
      for(let k=0;k<n;k++)for(const [j,s] of sills.entries())
        light(f,w*(k+.5)/n,base+s,1.7,2,k*3+j,Math.max(lod,1),false)
    }
    const [p,q,r]=[building.p[9],building.p[0],building.p[8]]
    const inward=(e:Point)=>{const l=Math.hypot(e[0]-p[0],e[1]-p[1]);return [(e[0]-p[0])/l,(e[1]-p[1])/l]}
    const [u,v]=[inward(q),inward(r)]
    turret(b,[p[0]+4.6*(u[0]+v[0]),p[1]+4.6*(u[1]+v[1])],base,lod,cap)
    return true
  }
}]]}
