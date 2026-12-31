import type {City} from '../../types.ts'

export const museumId=270929983
export const eaves=9.6,ridge=13.25

// Keep the hipped roof out of the helicopter's flat landing inventory.
export function withTechnologyMuseum(city:City):City{
  const i=city.buildings.findIndex(b=>b.id===museumId)
  if(i<0)return city
  const buildings=city.buildings.slice(),b=buildings[i]
  buildings[i]={...b,type:'public',height:b.height??ridge,roof:b.roof??'hipped',material:'render'}
  return {...city,buildings}
}
