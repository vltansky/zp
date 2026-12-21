import {cushion,type TablePlan} from './cafeTable.ts'

// The two runs start outside the paired doors in the 2012 photograph.
// Both outer ends stop at 13 m from the middle of the frontage so the
// rendered rail and its collision radius clear the two carriage openings.
export const dumkaVenue = 4178423391
export const dumkaBays=4
export const dumkaRailDepth = 4.42
export const dumkaTerraces = [
  {offset:-8.065,width:9.87},
  {offset:8.035,width:9.93},
] as const

// Recessed street edge 14 of OSM way 680080215. The paved apron joins
// the existing avenue footway before either carriageway.
export const dumkaApron: [number,number,number,number,number] = [275.42,-345.72,29,12.1,.67688]

// One round table in each canopy bay, with two facing upholstered benches.
export const dumkaTable:TablePlan={
  style:'tavern',supports:[0],width:1.18,depth:1.18,
  chairs:[-1,1].flatMap(side=>[-1,1].map(column=>({
    u:column*.31,v:side*.78,y:cushion,yaw:side>0?0:Math.PI,
    cup:[column*.24+side*.1,side*.31],napkin:[column*.24-side*.12,side*.31],
    outward:[column*Math.SQRT1_2,side*Math.SQRT1_2]
  })))
}
