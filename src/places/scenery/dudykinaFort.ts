import type {Area,City} from '../../types.ts'

export const fort=119505724

export function withDudykinaFort(city:City):City{
  const i=city.buildings.findIndex(b=>b.id===fort)
  if(i<0)return city
  const b=city.buildings[i]
  if(b.p.length!==11||b.height!=null||b.levels!=null)return city
  const buildings=city.buildings.slice()
  buildings[i]={...b,type:'retail',levels:3,height:12,roof:'flat'}
  const apron:Area={id:-fort,type:'pedestrian',use:'forecourt',surface:'paving_stones',
    p:[b.p[0],[-4408,-2528],[-4396,-2518],[-4370,-2488],[-4347,-2508],[-4357,-2519],b.p[5],...b.p.slice(6)]}
  // Representative bays at either end of the forecourt. Leave a clear
  // route from the junction to both shop doors.
  const west:Area={type:'parking',p:[[-4408,-2528],[-4413,-2523],[-4401,-2513],[-4396,-2518]],
    parking:{id:-fort,access:'yes',surface:'asphalt',cars:[
      [-4409,-2523,.876],[-4406.5,-2521,.876],[-4401.5,-2517,.876]]}}
  const east:Area={type:'parking',p:[[-4357,-2519],[-4347,-2508],[-4335,-2519],b.p[5]],
    parking:{id:-fort-1,access:'yes',surface:'asphalt',cars:[
      [-4352,-2520,.71],[-4350,-2517.65,.71],[-4348,-2515.3,.71]]}}
  return {...city,buildings,areas:[...city.areas,apron,west,east]}
}
