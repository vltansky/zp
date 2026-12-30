import {nearest} from '../geography.ts'
import type {Point} from '../types.ts'
import type {Discovery} from './places.ts'

type Spot=Pick<Discovery,'id'|'at'|'reach'>
// Seconds to stay within reach. A jump across the map or a fast car that only
// clips the edge finds nothing.
export const dwell=1.2
export function closest({at}:Pick<Spot,'at'>,x:number,z:number){
  let p=at[0],d=Math.hypot(p[0]-x,p[1]-z)
  for(let i=1;i<at.length;i++){
    const q:Point=nearest(x,z,at[i-1],at[i]),n=Math.hypot(q[0]-x,q[1]-z)
    if(n<d){p=q;d=n}
  }
  return {p,d}
}
// Where the player is among the places, whatever those are.
export function finder<S extends Spot>(spots:readonly S[]){
  let here:S|undefined,time=0
  return {
    get here(){return time>=dwell?here:undefined},
    // Returns a place once per visit, as soon as the player has stayed there.
    step(x:number,z:number,dt:number):S|undefined{
      let next:S|undefined,best=Infinity
      for(const s of spots){
        const {d}=closest(s,x,z)
        if(d<=s.reach&&d<best){next=s;best=d}
      }
      if(next!==here){here=next;time=0;return}
      if(!here)return
      const before=time
      time+=dt
      return before<dwell&&time>=dwell?here:undefined
    },
    leave(){here=undefined;time=0}
  }
}
