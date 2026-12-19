import type {Road} from './types.ts'

export const labourAxis=87175745

// The old north–south axis is on the 2010 OSM map. Preserve junction
// vertices from the current extract so paths, furniture and movement agree.
const earthTrails=new Set([
  556890859,556890860,556890861,556890862,556890863,
  1354158875,1354158876,1354158877,1354158878,1354158879,1354158880,1354158882,
  1354158886,1354158887,1354162207,1354162208,1496951647,1496951648,
])

export function labourParkRoad(road:Road):Road{
  if(road.surface||road.widthTagged)return road
  if(road.id===labourAxis)return {...road,surface:'asphalt',w:3.35}
  if(earthTrails.has(road.id))return {...road,surface:'ground',w:Math.min(1.45,road.w)}
  return road
}

export function labourParkSouth(x:number,z:number){
  // Keep the street-side sidewalks and the sculpture garden north of
  // Патріотична on their own furniture plans.
  return x>Math.max(331,388-Math.max(0,z-678)*.68)&&x<589&&z>=305&&z<881
}
