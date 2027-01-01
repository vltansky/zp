import type {City} from '../../types.ts'

export const hall=475839437,annex=475839436
// Centres along the street elevation from the southwest corner. The
// left end is obscured by trees. Continue the visible spacing to it.
export const piers=[.52,6.62,12.72,18.82,24.92,31.02,37.12]
export const depth=1.48

export function withPravoberezhnyiMarket(city:City):City{
  const i=city.buildings.findIndex(b=>b.id===hall)
  if(i<0)return city
  const front=city.buildings[i]
  if(front.p.length!==4||front.height!=null||front.levels!=null)return city
  const buildings=city.buildings.slice()
  buildings[i]={...front,levels:2,height:8.1,roof:'flat'}
  // The low roof behind the two-storey corner is visible from the
  // parking entrance. No view inside the market or of the far row.
  const j=buildings.findIndex(b=>b.id===annex)
  const rear=buildings[j]
  if(rear?.p.length===4&&rear.height==null&&rear.levels==null)
    buildings[j]={...rear,levels:1,height:4.2,roof:'flat'}
  return {...city,buildings,areas:[...city.areas,{id:-hall,type:'pedestrian',use:'forecourt',surface:'asphalt',
    p:[front.p[3],[-4234,-2905],[-4198,-2933],[-4187,-2943],[-4201,-2958],front.p[2]]}]}
}
