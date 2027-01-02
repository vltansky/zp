import type {Building,City,Point} from '../../types.ts'
import type {MapDetail,PlayUnit} from '../../mapDetail.ts'

export const school49=98977339,gym49=-9897733901,entry49=-9897733902

// Site grid: u across the schoolyard, v along the classroom wing.
const at=(u:number,v:number):Point=>[-4169.3+.66*u+.752*v,3718.25-.752*u+.66*v]
const angle=Math.atan2(.66,.752)
const rect=(u:number,v:number,w:number,d:number):Point[]=>[
  at(u-w/2,v-d/2),at(u+w/2,v-d/2),at(u+w/2,v+d/2),at(u-w/2,v+d/2)]
function pitch(sport:'soccer'|'basketball',u:number,v:number,length:number,width:number):MapDetail{
  return {id:'school49/'+sport,kind:'pitch',sport,estimated:true,surface:sport==='soccer'?'grass':'asphalt',
    p:rect(u,v,width+2,length+2),court:{point:at(u,v),angle,length,width}}
}
function bar(kind:PlayUnit['kind'],u:number,v:number,length:number,width:number):PlayUnit{
  const [x,z]=at(u,v)
  return {kind,x,z,angle,length,width}
}
const bed=(u:number,v:number):Point[]=>Array.from({length:12},(_,i)=>at(u+2.3*Math.cos(i*Math.PI/6),v+1.5*Math.sin(i*Math.PI/6)))

// OSM w98977339 (v6) has the complete outer ring, but one height. The 2012
// photographs show the low entry and gym against the three-storey block.
// Yard uses and approximate positions are player recollections; no dated
// reference gives the dimensions or the equipment count.
export function withSchool49(city:City):City{
  const b=city.buildings.find(o=>o.id===school49),p=b?.p
  if(!b||!p||p.length!==28||p[0][0]!==-4200.34||p[9][1]!==3728.84||city.buildings.some(o=>o.id===gym49))return city
  const main:Building={...b,p:[...p.slice(0,3),...p.slice(9)],levels:3,roof:'flat',material:'brick',colour:'#d9d4c5',entrances:undefined}
  const gym:Building={id:gym49,type:'school',p:p.slice(3,9),levels:1,height:4.7,roof:'flat',material:'brick',colour:'#d9d4c5'}
  const entry:Building={id:entry49,type:'school',p:[p[2],p[3],p[8],p[9]],levels:1,height:3.05,roof:'flat',material:'brick',colour:'#8f4840'}
  const courts=[pitch('soccer',-30,141,48,36),pitch('basketball',20,145,25,14)]
  const workout:MapDetail={id:'school49/workout',kind:'playground',estimated:true,p:rect(20,125,13,9),
    play:[bar('bar',16,124,3,.6),bar('horizontal',20,124,3,1),bar('bar',24,124,3,.6)]}
  return {...city,buildings:city.buildings.map(o=>o===b?main:o).concat(gym,entry),
    details:[...city.details??[],...courts,workout],areas:[...city.areas,
      {id:-school49,type:'pedestrian',use:'forecourt',surface:'paving_stones',p:[p[9],p[8],p[7],p[6],at(38,63),at(1,63)]},
      ...courts.map(({p})=>({type:'pitch',p})),{type:'playground',p:workout.p},
      ...[bed(34,75),bed(40,78)].map(p=>({type:'flowerbed',p}))]}
}
