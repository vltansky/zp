import type {Face} from '../../../../masonry.ts'
import {stroke} from './openings.ts'

/** Two line-drawn masks on tilted squares: comedy, then tragedy. */
export function theatreMasks(f:Face,x:number,y:number,size:number,d:number,c:number){
  const w=.055
  const draw=(cx:number,cy:number,tilt:number,mood:number)=>{
    const at=(u:number,v:number):[number,number]=>[cx+size*(u*Math.cos(tilt)-v*Math.sin(tilt)),cy+size*(u*Math.sin(tilt)+v*Math.cos(tilt))]
    const path=(points:readonly (readonly [number,number])[])=>{
      for(let i=0;i+1<points.length;i++)stroke(f,...at(...points[i]),...at(...points[i+1]),w,d,c)
    }
    const arc=(u:number,v:number,r:number,bend:number)=>Array.from({length:7},(_,i)=>{
      const t=-1+i/3
      return [u+r*t,v+bend*(t*t-.5)] as const
    })
    path([[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5],[-.5,-.5]])
    path([[-.34,.3],[-.3,-.1],[0,-.42],[.3,-.1],[.34,.3]])
    path(arc(0,.3,.34,.05))
    for(const s of [-1,1])path(arc(s*.15,.1,.09,-.05*mood))
    path(arc(0,-.14,.18,.14*mood))
    path([[0,.1],[-.04,-.02],[.04,-.02]])
  }
  draw(x-size*.56,y+size*.3,-.3,1)
  draw(x+size*.56,y-size*.3,.3,-1)
}
