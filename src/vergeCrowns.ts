import rows from '../data/vergeCrowns.json' with {type:'json'}
import {key,size} from './geography.ts'

type Crown=[x:number,z:number,height:number,diameter:number,source:0|1|2|3]
// The same page owns the crown, stem and root across all detail levels.
// Index once so streaming a cell never needs to search the whole survey.
export const vergeCrowns=new Map<number,Crown[]>()
for(const row of rows as Crown[]){
  const k=key(Math.floor(row[0]/size),Math.floor(row[1]/size))
  if(!vergeCrowns.has(k))vergeCrowns.set(k,[])
  vergeCrowns.get(k)!.push(row)
}
