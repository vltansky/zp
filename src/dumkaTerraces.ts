import {cushion,type TablePlan} from './cafeTable.ts'

// The two runs start outside the paired doors in the 2012 photograph.
// Both outer ends stop at 13 m from the middle of the frontage so the
// rendered rail and its collision radius clear the two carriage openings.
export const dumkaVenue = 4178423391
export const dumkaBays=4
export const dumkaRailDepth = 3.74
export const dumkaTerraces = [
  {offset:-8.065,width:9.87},
  {offset:8.035,width:9.93},
] as const

// Recessed street edge 14 of OSM way 680080215. The paved apron joins
// the existing avenue footway before either carriageway.
export const dumkaApron: [number,number,number,number,number] = [275.42,-345.72,29,12.1,.67688]

// Inferred furniture inside the 2012 canopy runs. Three opposite pairs
// close into a hexagon without changing their order along either edge.
export const dumkaTable:TablePlan={
  style:'tavern',supports:[-.6,0,.6],width:1.96,depth:.76,
  chairs:[-1,1].flatMap(side=>[-1,0,1].map(column=>({
    u:column*.62,v:side*.61,y:cushion,yaw:side>0?0:Math.PI,
    cup:[column*.62+side*.12,side*.23],napkin:[column*.62-side*.14,side*.24],
    outward:[column*Math.sqrt(3)/2,side*(column?.5:1)]
  })))
}
