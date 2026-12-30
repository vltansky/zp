import type {Point} from '../types.ts'

// A circle that holds the place somewhere inside, the same one every time.
const spread=420
export function rough({id,at}:{id:string;at:readonly Point[]}):{p:Point;r:number}{
  let n=7
  for(const c of id)n=n*31+c.charCodeAt(0)>>>0
  const [x,z]=at[at.length>>1],a=n%360*Math.PI/180,d=spread*(.35+n%50/100)
  return {p:[x+Math.cos(a)*d,z+Math.sin(a)*d],r:spread}
}
