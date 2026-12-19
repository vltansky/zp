import type {Solid} from './places/place.ts'

// East wing of Sobornyi 153 (OSM 164367169), the avenue front p[1]-p[2]
// beside the "вул. Сталеварів" stop. See docs/places/sobornyi-153.md.
export const sobornyi153East=164367169
export const sobornyi153Front=1

// Restaurant «Звезда Востока»: zabor.zp.ua (archived 2016-08-19) places it
// in the basement "на проспекте" with massive steps. The exact door, the
// second entrance and the pit size are not documented: the pit sits in the
// clear wall between the mapped shops and has typical areaway dimensions.
// Distances run from the Сталеварів corner p[2] towards p[1].
export const zvezdaPit={center:28.4,length:5.2,depth:1.55}

// Renderer and collision share the pit, so the open stair void is never
// walkable and stays closed after a visual tile is evicted.
export function zvezdaSolids(edgeLength:number):Solid[]{
  const {center,length,depth}=zvezdaPit
  // Approach measures laterally from the edge midpoint in the p[2]->p[1] sense.
  return [[center-edgeLength/2,depth/2,length,depth]]
}
