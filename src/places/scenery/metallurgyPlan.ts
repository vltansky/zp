import type {City,Point} from '../../types.ts'
import type {MapDetail} from '../../mapDetail.ts'

export const lyceum=311086447
export const crossingPoint:Point=[4660.56,-3592.76]
export const crossingId=-25352467

// Gate in the existing footway 1442830754, facing the zebra on Perspektyvna.
// The approach ends at the central doorway on 1442830761.
const fences:Point[][]=[
  [[4663.9,-3556],[4652.7,-3586.8]],
  [[4650.9,-3591.2],[4641.5,-3613.9],[4594.4,-3595.4]],
]

export function withMetallurgyLyceum(city:City):City{
  const i=city.buildings.findIndex(b=>b.id===lyceum)
  if(i<0||city.buildings[i].type==='school')return city
  const buildings=city.buildings.slice()
  buildings[i]={...buildings[i],type:'school',levels:3,height:12.55,material:'render',roof:'gabled',
    name:'Запорізький професійний металургійний ліцей'}
  const railings=fences.map((p,i):MapDetail=>({kind:'fence',fenceType:'metal_bars',estimated:true,
    height:1.58,id:'metallurgy/school'+i,p}))
  // The June 2016 photo shows stripes, but no signposts. Build the
  // untagged residential zebra rather than inferring elevated signs.
  const items=city.items.some(o=>o.type==='crossing'&&Math.hypot(o.p[0]-crossingPoint[0],o.p[1]-crossingPoint[1])<4)
    ?city.items:[...city.items,{type:'crossing',node:crossingId,p:crossingPoint}]
  return {...city,buildings,items,details:[...city.details??[],...railings]}
}
