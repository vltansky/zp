import type {City} from '../../types.ts'
import {palace} from '../entrances/metalurhivPalace.ts'

export const museumId=270929983
export const eaves=9.6,ridge=13.25

// Keep both ridges inside the flight envelope and off the landing list.
export function withCulturalRoofs(city:City):City{
  const buildings=city.buildings.slice()
  for(let i=0;i<buildings.length;i++){
    const b=buildings[i]
    if(b.id!==museumId&&b.id!==palace)continue
    const museum=b.id===museumId
    buildings[i]={...b,type:'public',levels:2,material:'render',
      height:b.height??(museum?ridge:16.3),roof:b.roof??(museum?'hipped':'gabled')}
  }
  return {...city,buildings}
}
