import type {Area,City} from './types.ts'

export const praktikPavilion=92417269

// The exposed edges on both sides of the park path match in the July 2013,
// August 2017 and March 2020 imagery. Where the roof masks the wall edge,
// join the visible surface to the footprint and leave the eastern lawn intact.
const praktikForecourt:Area={
  id:-praktikPavilion,type:'pedestrian',use:'forecourt',surface:'asphalt',
  p:[[-12,-467.4],[-5,-472.2],[3.5,-477.8],[15.5,-485.4],[21.36,-485.56],
    [15.6,-481],[11,-477.5],[6.5,-468.6],[0,-466],[-8.5,-464.5]]
}

export function addMetalYardsCorners(city:City){
  if(!city.buildings.some(b=>b.id===praktikPavilion))return city
  const buildings=city.buildings.map(b=>b.id===praktikPavilion?{...b,levels:1,height:3.4}:b)
  const areas=city.areas.some(a=>a.id===praktikForecourt.id)?city.areas:[...city.areas,praktikForecourt]
  return {...city,buildings,areas}
}
