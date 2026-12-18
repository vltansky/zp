import type {MapDetail} from './mapDetail.ts'

// Centroids, roof axes and lengths from the two surviving 2015 OSM outlines.
// These are stand-alone structures behind independently placed stop markers.
export const shelterRoofs:readonly MapDetail[]=[
  {id:'osm/w357792339',kind:'shelter_roof',p:[[4163.505,1088.56]],angle:-.234,shelterRoof:{length:3.29,depth:3.10}},
  {id:'osm/w362148228',kind:'shelter_roof',p:[[4186.986,2219.875]],angle:.894,shelterRoof:{length:4.57,depth:2.64}},
]
