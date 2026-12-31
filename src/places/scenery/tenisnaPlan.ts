import type {City} from '../../types.ts'

export const palace=311086246

export function withTenisna(city:City):City{
  const i=city.buildings.findIndex(b=>b.id===palace&&b.p.length===12&&!b.levels)
  if(i<0)return city
  const buildings=city.buildings.slice()
  // Three photographed rows. Estimate the cornice from the 56.6 m frontage.
  buildings[i]={...buildings[i],levels:3,height:buildings[i].height??13.2}
  return {...city,buildings}
}
