import type {TreeRow} from '../../treeSurvey.ts'
import type {City,Point} from '../../types.ts'

export const palace=119030694
export function withZtr(city:City):City{
  const b=city.buildings.find(b=>b.id===palace)
  if(!b||b.p.length!==4||city.areas.some(a=>a.id===-palace))return city
  const [x,z]=b.p[3],[a,c]=b.p[2],w=Math.hypot(a-x,c-z),u=(a-x)/w,v=(c-z)/w
  if(w<98||u<.94)return city
  const at=(s:number,d:number):Point=>[x+u*s-v*d,z+v*s+u*d]
  // From two August 2016 views. Leave the eastern trees on the lawn and
  // the centre of the square open all the way to the street.
  const p=[at(0,0),at(w,0),at(w,4),at(56,4),at(56,45),at(8,45),at(8,4),at(0,4)]
  const trees=city.trees
  const row:TreeRow={id:-palace,form:'needleleaved',p:[at(63,16),at(89,7)],
    stems:[[...at(63,16),12,6],[...at(75,12),13,7],[...at(89,7),12,6]]}
  const buildings=city.buildings.slice()
  buildings[buildings.indexOf(b)]={...b,levels:3,height:20,material:'render'}
  return {...city,buildings,trees:trees&&{...trees,rows:[...trees.rows??[],row]},
    areas:[...city.areas,{id:-palace,type:'pedestrian',use:'forecourt',surface:'asphalt',p}]}
}
