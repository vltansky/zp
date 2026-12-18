import {instituteSeats} from '../src/instituteCourt.ts'
import {forecourtSeats} from '../src/restaurantCourt.ts'
import {poolSeats,collegeSeat,campusSeats,squareSeats,courtSeats} from '../src/siteSeats.ts'
import {boulevardLights} from '../src/boulevard.ts'
import {alleyBeds,alleyLight} from '../src/hardscape.ts'
import {courtLights} from '../src/islandCourt.ts'
import {edgeLamps,landingID} from '../src/quayPlan.ts'
import {lampSite} from '../src/trolleySupports.ts'
import type {World} from '../src/geography.ts'
import type {Point} from '../src/types.ts'

// Hand-placed furniture is independent of the park and street generators.
// A two-globe pole counts once. Road lighting is outside this pedestrian survey.
export function siteFixtures(w:World){
  const points:[string,Point][]=[]
  for(const area of w.city.areas){
    const beds=alleyBeds(area)
    for(const [i,bed] of beds.entries()){
      const p=alleyLight(bed,i,beds.length/2)
      if(p)points.push(['lamp',p])
    }
  }
  const clock=w.city.items.find(i=>i.type==='clock')
  if(clock)for(const p of boulevardLights(clock.p))points.push(['lamp',p])
  if(w.city.shore?.piers?.some(d=>d.id===landingID))for(const p of edgeLamps)points.push(['lamp',p])
  for(const p of courtLights)if(lampSite(w,...p))points.push(['lamp',p])
  for(const [x,z] of [...poolSeats,...courtSeats])if(!w.wall(x,z,1))points.push(['seat',[x,z]])
  for(const [x,z] of [...instituteSeats,...campusSeats])if(!w.wall(x,z,1.1))points.push(['seat',[x,z]])
  for(const [x,z] of [...forecourtSeats,...squareSeats,collegeSeat])points.push(['seat',[x,z]])
  return points
}
