import type {City} from '../../types.ts'

export const zaitseva24=105331197

// Keep the roof used by flight and collision at the same elevation as the
// street model. The window bands do not establish internal storey counts.
export function withZaitsevaAtb(city:City):City{
  const i=city.buildings.findIndex(b=>b.id===zaitseva24)
  if(i<0)return city
  const b=city.buildings[i]
  if(b.p.length!==4||b.height!=null)return city
  const buildings=city.buildings.slice()
  buildings[i]={...b,height:23.4,roof:'flat',material:'brick'}
  return {...city,buildings}
}
