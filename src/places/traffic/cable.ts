import type {Road} from '../../types.ts'

// 30 March 2024 circulation plan, see docs/places/cable-fork.md.
// Keep the imported vertex order for deck profiles, guard rails and kerbs.
// Only the traffic graph needs the temporary contra-flow arrangement.
const shared=new Set([23566454,949070054,263983536,890160610])
const toRoundabout=new Set([889621706,889621707])
export function trafficRoad(road:Road):Road{
  // Route 13. The tip of the northbound Metalurhiv lane lies on the
  // last segment of Pivnichne. Keep the imported street mesh unchanged.
  if(road.id===36553931)return {...road,p:[...road.p.slice(0,-1),[201.64,-1712.93],road.p[road.p.length-1]]}
  if(shared.has(road.id))return {...road,oneway:false}
  if(toRoundabout.has(road.id))return {...road,p:road.p.slice().reverse()}
  return road
}

// A 103° right turn from Metalurhiv onto Velychara is outside the
// default 101° turn limit. Rank it after the through movement so that
// drivers can take it (traffic previews the best two choices).
export const islandTurn=(from:number,to:number)=>from===162975657&&to===23566454
export const cableDeck=890160610
