import type {Building,Point,Road} from './types.ts'

// The 1:2000 plan shows a service lane missing from the OSM loop. Keep an
// explicit negative ID for the inferred centreline so OSM attribution is distinct.
export const courtDrive:Road={id:-164372305,w:3.92,type:'service',p:[[-44.178,-188.175],[-95.415,-124.822]]}
export const slabPercents=[.15,.47,.8] as const
export function slabPoint(u:number,d:number):Point{
  return [-37.02-.628837*u-.777537*d,-165.46+.777537*u-.628837*d]
}
export const slabWalks=slabPercents.map(t=>[slabPoint(t*47.01,0),slabPoint(t*47.01,19.85)])
export const arborPosts=[1.02,3.77,6.52]
export const arborDepth=4.3
export const tyreCentres=[[11.81,3.95],[13.07,4.28],[14.18,4.09]] as const

// Use №6 as the local datum for the municipal plan. Only shorten the east
// return of the corner block. Translating the whole L would occupy 12 April.
export function alignNeighbour(building:Building):Building{
  if(building.id===164372326&&building.p.length===4){
    return {...building,p:[[-45.72,-196.17],[-38.35,-204.82],[-13.37,-184.75],[-20.52,-175.78]]}
  }
  if(building.id===164433990&&building.p.length===6){
    const p=building.p.slice()
    p[2]=[-42.36,-213.38]
    p[3]=[-50.64,-203.09]
    return {...building,p}
  }
  return building
}

// The southern verge at No. 5 is narrow in both the listing photograph
// and the 1:2000 plan. Let the drive meet Patriotychna at the same angle.
export function schoolAlignment(road:Road):Road{
  if(road.id===528866315)return {...road,p:[[-52.87,-195.37],[-35.30,-217.69]]}
  if(road.id!==1451573413||road.p.length!==2)return road
  return {...road,w:4.31,p:[[39.42,-158.17],[-5.67,-101.74],[-12.96,-91.24],[-43.77,-54.04],[-51.33,-45.21]]}
}
