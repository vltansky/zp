import type {City,Point} from '../../types.ts'
import type {TreeRow} from '../../treeSurvey.ts'

export function withMotorSich(city:City):City{
  const id=161851495,b=city.buildings.find(b=>b.id===id)
  if(!b||b.p.length!==4||city.areas.some(a=>a.id===-id))return city
  const [x,z]=b.p[3],[a,c]=b.p[2],w=Math.hypot(a-x,c-z),u=(a-x)/w,v=(c-z)/w
  const at=(s:number,d:number):Point=>[x+u*s-v*d,z+v*s+u*d]
  const row:TreeRow={id:-id,form:'Picea',p:[at(0,6),at(w,6)],
    stems:[4,10,16,w-16,w-10,w-4].map(s=>[...at(s,6),2.8,2.1])}
  const p=[at(19,0),at(w-19,0),at(w-19,10),at(19,10)]
  const trees=city.trees
  return {...city,areas:[...city.areas,{id:-id,type:'pedestrian',use:'forecourt',surface:'asphalt',p}],
    trees:trees&&{...trees,rows:[...trees.rows??[],row]}}
}
