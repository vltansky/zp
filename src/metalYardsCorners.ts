import type {Area,City} from './types.ts'

// The exposed edges on both sides of the park path match in the July 2013,
// August 2017 and March 2020 imagery. Where the roof masks the wall edge,
// join the visible surface to the footprint and leave the eastern lawn intact.
const praktikForecourt:Area={
  id:-92417269,type:'pedestrian',use:'forecourt',surface:'asphalt',
  p:[[-12,-467.4],[-5,-472.2],[3.5,-477.8],[15.5,-485.4],[21.36,-485.56],
    [15.6,-481],[11,-477.5],[6.5,-468.6],[0,-466],[-8.5,-464.5]]
}

export function addMetalYardsCorners(city:City){
  if(!city.buildings.some(b=>b.id===92417269)||city.areas.some(a=>a.id===praktikForecourt.id))return city
  return {...city,areas:[...city.areas,praktikForecourt]}
}
