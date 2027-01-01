import type {City,Point} from '../../types.ts'

export const serviceLyceum=378625072

export function withServiceLyceum(city:City):City{
  const i=city.buildings.findIndex(b=>b.id===serviceLyceum)
  if(i<0||city.areas.some(a=>a.id===-serviceLyceum))return city
  const buildings=city.buildings.slice(),b=buildings[i]
  if(b.p.length!==8)return city
  buildings[i]={...b,levels:b.levels??2,height:b.height??7.6,colour:b.colour??'#e7be62'}
  const [x,z]=b.p[0],[a,c]=b.p[7],w=Math.hypot(a-x,c-z),u=(a-x)/w,v=(c-z)/w
  const point=(s:number,d:number):Point=>[x+u*(s+w/2)-v*d,z+v*(s+w/2)+u*d]
  // End on the centre of the existing pavement, way 476045712.
  const p=[point(-9,0),point(9,0),point(9,7),point(2.2,7),point(2.2,40.6),point(-2.2,40.6),point(-2.2,7),point(-9,7)]
  return {...city,buildings,areas:[...city.areas,{id:-serviceLyceum,type:'pedestrian',surface:'asphalt',p}]}
}
