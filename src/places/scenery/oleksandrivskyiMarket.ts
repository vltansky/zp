import type {Area,Building,City,Point} from '../../types.ts'

const outline=307714126
// Local axes follow the Chumachenka edge of the mapped envelope.
// Distances and bay spacing are estimates, see docs/places/oleksandrivskyi-market.md.
const angle=Math.atan2(25.93,119.85),u=Math.cos(angle),v=Math.sin(angle)
const marketPoint=(s:number,d:number):Point=>[8044.7+s*u-d*v,7916.24+s*v+d*u]
const blue=0x3979b3,light=0xe3dfca,brown=0x734f42
export const rows:{building:Building;color:number;half:number;length:number;hall:boolean}[]=[]
function row(start:number,end:number,depth:number,color:number,width=4.4,hall=false){
  const half=width/2
  const building:Building={id:-273097793-rows.length,type:'shed',levels:1,height:hall?4:3.15,roof:hall?'flat':'gabled',
    p:[marketPoint(start,depth-half),marketPoint(end,depth-half),marketPoint(end,depth+half),marketPoint(start,depth+half)]}
  rows.push({building,color,half,length:end-start,hall})
}
// Two cross aisles separate the groups of long roofs. Keep the step
// in the back wall and the setback of the easternmost group.
for(const [i,color] of [brown,light,blue,light,blue,blue,blue,light].entries()){
  const depth=3.5+i*8
  row(.8,i<4?50:i<6?35:48,depth,color)
  if(i<6)row(i<4?56:72,118,depth,color)
  if(i>0&&i<6)row(124,149,depth,i===1?brown:light)
}
row(40,67,41,brown,18,true)

export function withOleksandrivskyiMarket(city:City):City{
  const site=city.buildings.find(b=>b.id===outline)
  if(site?.p.length!==8||Math.hypot(site.p[1][0]-8044.7,site.p[1][1]-7916.24)>1)return city
  const yard:Area={id:-outline,type:'pedestrian',use:'forecourt',surface:'asphalt',p:site.p}
  return {...city,areas:[...city.areas,yard],buildings:city.buildings.filter(b=>b!==site).concat(rows.map(r=>r.building))}
}
