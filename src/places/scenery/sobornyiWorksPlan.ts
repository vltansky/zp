import type {City} from '../../types.ts'

export const works=354831716
export const officeWidth=59,officeHeight=17.55,hallHeight=9.48

// Single mapped outline. The short northern section is four storeys high,
// the rest of the street elevation is a lower workshop with a clerestory.
export function withSobornyiWorks(city:City):City{
  const b=city.buildings.find(b=>b.id===works)
  if(!b||b.height===officeHeight)return city
  const buildings=city.buildings.slice()
  buildings[buildings.indexOf(b)]={...b,type:'industrial',height:officeHeight,levels:4,material:'render'}
  return {...city,buildings}
}
