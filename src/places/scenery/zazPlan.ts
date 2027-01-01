import type {City,Point} from '../../types.ts'
import type {TreeRow} from '../../treeSurvey.ts'

export const hall=476045795,office=476045790

export function withZaz(city:City):City{
  const plant=city.buildings.find(b=>b.id===hall)
  if(!plant||plant.p.length!==4||city.areas.some(a=>a.id===-hall))return city
  const [x,z]=plant.p[0],[a,c]=plant.p[3],w=Math.hypot(a-x,c-z),u=(a-x)/w,v=(c-z)/w
  const at=(s:number,d:number):Point=>[x+u*s-v*d,z+v*s+u*d]
  const row:TreeRow={id:-hall,form:'unknown',p:[at(-45,8),at(65,8)],
    stems:[-45,-36,-27,-18,5,15,24,40,50,60].map((s,i)=>[...at(s,8),i<4?6.2:5.6,3.4])}
  const buildings=city.buildings.slice()
  for(const [id,levels,height] of [[office,3,11.8],[hall,1,14.2]]){
    const i=buildings.findIndex(b=>b.id===id)
    if(i<0)continue
    const b=buildings[i]
    buildings[i]={...b,material:b.material??'plaster',height:b.height??height,levels:b.levels??levels,roof:b.roof??'flat'}
  }
  const trees=city.trees
  // The pedestrian strip runs behind the trees, away from parked cars.
  const p=[at(-48,4),at(64,4),at(64,6.25),at(-48,6.25)]
  return {...city,buildings,areas:[...city.areas,{id:-hall,type:'pedestrian',use:'forecourt',surface:'asphalt',p}],
    trees:trees&&{...trees,rows:[...trees.rows??[],row]}}
}
