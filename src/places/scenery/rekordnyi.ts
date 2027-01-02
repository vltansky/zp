import type {Area,Building,City} from '../../types.ts'

// The way lost its building tag in 2025. Keep the August 2016 outline,
// including the recessed wing. See docs/places/rekordnyi.md.
export const rekordnyi=381309074
export function withRekordnyi(city:City):City{
  if(!city.buildings.some(b=>b.id===381310947)||city.buildings.some(b=>b.id===rekordnyi))return city
  const hall:Building={id:rekordnyi,name:'ТЦ «Рекордний»',type:'retail',material:'cladding',levels:2,height:7.5,roof:'flat',
    p:[[-120.53,-1349.48],[-116.15,-1346.03],[-105.32,-1359.71],[-96.1,-1362.7],
      [-89.53,-1371.43],[-96.9,-1377.63],[-102.66,-1369.7],[-106.7,-1373.38],[-119.26,-1358.44]]}
  const p=hall.p
  // The paved apron narrows to meet the sidewalk at the right-hand corner.
  const apron:Area={id:-rekordnyi,type:'pedestrian',use:'forecourt',surface:'paving_stones',
    p:[p[1],p[2],p[3],p[4],[-87.95,-1370.19],[-110.23,-1341.41]]}
  // Modern shop pins on the same frontage are not evidence for 2016 tenants.
  const later=new Set([13437164861,13437164862,13437164863])
  return {...city,buildings:[...city.buildings,hall],areas:[...city.areas,apron],
    items:city.items.filter(i=>!later.has(i.node!))}
}
