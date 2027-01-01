import type {City} from '../../types.ts'
import {hall} from '../entrances/peremohy24.ts'

// The four points projecting into the court trace the open portico.
// Keep the approach walkable between the columns.
export function withPeremohy24(city:City):City{
  const i=city.buildings.findIndex(b=>b.id===hall)
  if(i<0)return city
  const b=city.buildings[i],p=b.p
  if(p.length!==8||p[1][0]!==-368.94||p[6][0]!==-343.48)return city
  const buildings=city.buildings.slice()
  buildings[i]={...b,p:[p[0],p[1],p[6],p[7]],type:'public',levels:3,height:12.9,roof:'flat'}
  return {...city,buildings}
}
