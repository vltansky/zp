import type {TreeRow} from '../../treeSurvey.ts'
import type {Area,City,Point} from '../../types.ts'
import {palace,stair} from '../entrances/titanPalace.ts'

export function withTitanPalace(city:City):City{
  const b=city.buildings.find(b=>b.id===palace)
  if(!b||b.p.length!==8||city.areas.some(a=>a.id===-palace))return city
  const [x,z]=b.p[7],[a,c]=b.p[6],w=Math.hypot(a-x,c-z),u=(a-x)/w,v=(c-z)/w
  const at=(s:number,d:number):Point=>[x+s*u-d*v,z+s*v+d*u]
  const m=stair.center*w
  // Main walk across the sloping square. The eastern corner ends short of
  // the roadway, and the two strips leave the existing service lane open.
  const paving=(id:number,p:Point[]):Area=>({id,type:'pedestrian',surface:'asphalt',use:'forecourt',p})
  const upper=paving(-palace,[at(0,0),at(w,0),at(w,2.7),at(0,3.4)])
  const lower=paving(-palace-1,[at(m-10,7.5),at(m+10,7.5),at(m+10,23),at(76,26),at(77,31),
    [3003.2,1391],[2996.3,1430],at(31,54),at(28,38),at(m-10,32)])
  const trees=city.trees
  const row:TreeRow={id:-palace,form:'needleleaved',p:[at(10,14),at(44,17)],
    stems:[[...at(10,14),11,6],[...at(22,14),10,6],[...at(34,16),13,7],[...at(44,17),10,6]]}
  const buildings=city.buildings.slice()
  buildings[buildings.indexOf(b)]={...b,levels:2,height:20,material:'render'}
  return {...city,buildings,areas:[...city.areas,upper,lower],trees:trees&&{...trees,rows:[...trees.rows??[],row]}}
}
