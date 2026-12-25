import type {City} from '../../types.ts'

// Бульвар Вінтера, 10 on площа Енергетиків (#22): the office block with the
// corner turret. Height read from the August 2016 panoramas, about 15 m from
// the street to the cornice, plus the fall of the ground to the averaged grade.
export const vinterId=475843824
export function withVinter(city:City):City{
  return {...city,buildings:city.buildings.map(b=>b.id===vinterId?{...b,levels:3,height:16.3}:b)}
}
