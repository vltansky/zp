import type {Cell,World} from './geography.ts'
import {key,size} from './grid.ts'
import {decodeCrowns} from './treeSurvey.ts'
import type {Point} from './types.ts'

// Decode only touched pages and share their stems between furniture plans.
// Border queries include adjacent pages without creating empty cells.
const cache=new WeakMap<Cell,Point[]>()
export function nearStem(w:World,x:number,z:number,r:number,except?:Point){
  for(let i=Math.floor((x-r)/size);i<=Math.floor((x+r)/size);i++){
    for(let j=Math.floor((z-r)/size);j<=Math.floor((z+r)/size);j++){
      const c=w.cells.get(key(i,j))
      if(!c?.crowns)continue
      let stems=cache.get(c)
      if(!stems){
        stems=Array.from(decodeCrowns(i,j,c.crowns),([u,v]):Point=>[u,v])
        cache.set(c,stems)
      }
      if(stems.some(([u,v])=> (x-u)**2+(z-v)**2<r*r&&(!except||u!==except[0]||v!==except[1])))return true
    }
  }
  return false
}
