import {Face,type Batches} from '../../../../masonry.ts'
import type {Point} from '../../../../types.ts'

type Vertex=[number,number,number]

/** A frame along the map axes: along is east, outward is south, from `origin`. */
export const compass=(b:Batches,[x,z]:Point)=>new Face([x,z],[x+1,z],b)

/** A roof plane that always faces up, whichever way its corners run. */
export function slope(f:Face,p:Vertex,q:Vertex,r:Vertex,s:Vertex,col:number,shade=1){
  let up=0
  const v=[p,q,r,s]
  for(const [i,a] of v.entries()){const c=v[(i+1)%4];up+=(a[2]-c[2])*(a[0]+c[0])}
  if(up>0)f.poly(p,q,r,s,col,shade)
  else f.poly(s,r,q,p,col,shade)
}

/** Hipped or, with no run, gabled roof over four corners; the ridge joins sides 1-2 and 3-0. */
export function hipped(b:Batches,ring:readonly Point[],y:number,rise:number,run:number,col:number,gable=col,eave=.3){
  const cx=ring.reduce((n,p)=>n+p[0],0)/4,cz=ring.reduce((n,p)=>n+p[1],0)/4,f=compass(b,[cx,cz])
  const [p,q,r,s]=ring.map(([x,z]):Vertex=>{const l=Math.hypot(x-cx,z-cz);return [(x-cx)*(1+eave/l),y,(z-cz)*(1+eave/l)]})
  const mid=(a:Vertex,c:Vertex):Vertex=>[(a[0]+c[0])/2,y+rise,(a[2]+c[2])/2]
  const m=mid(q,r),n=mid(s,p),l=Math.hypot(m[0]-n[0],m[2]-n[2]),k=run/l
  const e:Vertex=[m[0]+(n[0]-m[0])*k,m[1],m[2]+(n[2]-m[2])*k],w:Vertex=[n[0]+(m[0]-n[0])*k,n[1],n[2]+(m[2]-n[2])*k]
  slope(f,p,q,e,w,col)
  slope(f,r,s,w,e,col,.9)
  for(const [a,c,t] of [[q,r,e],[s,p,w]]){
    if(run){slope(f,a,c,t,t,col,.82);continue}
    f.poly(a,c,t,t,gable,.9)
    f.poly(c,a,t,t,gable,.9)
  }
}

/** Square post standing on the map axes. */
export const post=(b:Batches,[x,z]:Point,base:number,top:number,w:number,col:number)=>compass(b,[x,z]).box(0,base,w,top-base,w/2,w,col,true)
