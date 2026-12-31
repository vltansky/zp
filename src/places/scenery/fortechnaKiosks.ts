import type {Area,Building,City} from '../../types.ts'

// Registered 4.2 m towards the road to clear the through walk (674897649).
// The continuous strip opposite the road, excluding the uncertain corner turn.
export const row:Building={id:-27344053,type:'retail',levels:1,height:3.14,roof:'flat',
  p:[[4381.7,3216.66],[4418.82,3185.53],[4416.05,3181.52],[4379.17,3213.32]]}

export function withFortechnaKiosks(city:City):City{
  if(!city.buildings.some(b=>b.id===164033402)||city.buildings.some(b=>b.id===row.id))return city
  const walk:Area={id:row.id,type:'pedestrian',use:'forecourt',surface:'asphalt',
    p:[row.p[0],row.p[1],[4422.54,3189.97],[4385.42,3221.1]]}
  return {...city,buildings:[...city.buildings,row],areas:[...city.areas,walk]}
}
