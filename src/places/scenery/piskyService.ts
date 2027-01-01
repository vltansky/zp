import type {Area,Building,City} from '../../types.ts'

export const service=113418384
// 16 August 2016, docs/places/pisky-service.md. The supplemental roof follows
// the same walls with an extra jog and the modern extract has only the shop tag.
export function withPiskyService(city:City):City{
  if(!city.roads.some(r=>r.id===113244934)||city.buildings.some(b=>b.id===service))return city
  const hall:Building={id:service,name:'Автосервіс',type:'commercial',levels:2,height:10.1,material:'cladding',roof:'flat',
    p:[[4934.2,6839.78],[4928.18,6860.62],[4899.7,6887.07],[4912.53,6901.9],[4949.45,6865.83],[4955.07,6846.2]]}
  const buildings=city.buildings.slice()
  const i=buildings.findIndex(b=>b.id===93_000_014_478)
  if(i<0)buildings.push(hall)
  else buildings[i]=hall
  const p=hall.p
  const apron:Area={id:-service,type:'pedestrian',use:'forecourt',surface:'asphalt',
    p:[p[3],p[4],p[5],[4970,6850.5],[4967.12,6859.51],[4936.73,6890.63],[4913,6910],[4909.5,6905.5]]}
  return {...city,buildings,areas:[...city.areas,apron]}
}
