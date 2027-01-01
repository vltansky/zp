import type {Area,City,Point} from '../../types.ts'
import type {TreeRow} from '../../treeSurvey.ts'
import {side,theatre} from '../entrances/youthTheatre.ts'

export function withYouthTheatre(city:City):City{
  const b=city.buildings.find(b=>b.id===theatre)
  if(!b||b.p.length!==4||city.areas.some(a=>a.id===-theatre))return city
  const [x,z]=b.p[1],[a,c]=b.p[0],w=Math.hypot(a-x,c-z),u=(a-x)/w,v=(c-z)/w
  const at=(s:number,d:number):Point=>[x+s*u-d*v,z+s*v+d*u]
  const m=w/2
  // Tie into the existing circus square, leaving the two planted corners free.
  const forecourt:Area={id:-theatre,type:'pedestrian',use:'forecourt',surface:'asphalt',
    p:[at(0,0),at(w,0),at(w,5.3),at(m+5,5.3),at(m+5,22),at(m-5,22),at(m-5,5.3),at(0,5.3)]}
  const [e,h]=b.p[2],l=Math.hypot(e-x,h-z),i=(x-e)/l,j=(z-h)/l
  const lane=(s:number,d:number):Point=>[e+(side.center+s)*i-d*j,h+(side.center+s)*j+d*i]
  const path:Area={id:-theatre-1,type:'pedestrian',use:'forecourt',surface:'asphalt',
    p:[lane(-10,0),lane(10,0),lane(10,7),lane(3,9),lane(3,31),lane(-3,31),lane(-3,9),lane(-10,7)]}
  const trees=city.trees
  const row:TreeRow={id:-theatre,form:'needleleaved',p:[at(m-9,8),at(m+9,8)],
    stems:[[...at(m-9,8),9,5],[...at(m+9,8),9,5]]}
  return {...city,areas:[...city.areas,forecourt,path],trees:trees&&{...trees,rows:[...trees.rows??[],row]}}
}
