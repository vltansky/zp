import {key,size} from './geography.ts'
import type {Blocker} from './street.ts'

// Seats belong to the page holding their midpoint. The end of a long
// bench, and a basket set beside it, can extend into the adjacent page.
export function overlapsBlock(pages:ReadonlyMap<number,{blocks:Blocker[]}>,x:number,z:number,r:number){
  const margin=r+2.8
  for(let i=Math.floor((x-margin)/size);i<=Math.floor((x+margin)/size);i++){
    for(let j=Math.floor((z-margin)/size);j<=Math.floor((z+margin)/size);j++){
      const page=pages.get(key(i,j))
      if(page?.blocks.some(([a,b,d])=>(x-a)**2+(z-b)**2<(r+d)**2))return true
    }
  }
  return false
}
