import type {City} from '../../types.ts'

export const bank57=311086221

// The pale ridge and two hips are visible in the August 2017 aerial.
// Assign the roof before flight clearance and drawing choose their decks.
export function withSymchycha57(city:City):City{
  const i=city.buildings.findIndex(b=>b.id===bank57&&b.p.length===4&&!b.roof)
  if(i<0)return city
  const buildings=city.buildings.slice()
  buildings[i]={...buildings[i],roof:'hipped'}
  return {...city,buildings}
}
