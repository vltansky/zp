import rows from '../data/vergeCrowns.json' with {type:'json'}
import streets from '../data/streetCrowns.json' with {type:'json'}
import {key,size} from './grid.ts'

type Crown=[x:number,z:number,height:number,diameter:number,source:0|1|2|3|4]
// The same page owns the crown, stem and root across all detail levels.
// Index once so streaming a cell never needs to search the whole survey.
export const vergeCrowns=new Map<number,Crown[]>()
for(const row of (rows as Crown[]).concat(streets as Crown[])){
  const k=key(Math.floor(row[0]/size),Math.floor(row[1]/size))
  if(!vergeCrowns.has(k))vergeCrowns.set(k,[])
  vergeCrowns.get(k)!.push(row)
}

// The verge survey is indexed separately from the woodland peaks.
// A planting near a page edge can compete with a trunk on the other side.
export function nearVergeTree(x:number,z:number,r:number){
  for(let i=Math.floor((x-r)/size);i<=Math.floor((x+r)/size);i++){
    for(let j=Math.floor((z-r)/size);j<=Math.floor((z+r)/size);j++){
      if(vergeCrowns.get(key(i,j))?.some(([u,v])=>(x-u)**2+(z-v)**2<r*r))return true
    }
  }
  return false
}
