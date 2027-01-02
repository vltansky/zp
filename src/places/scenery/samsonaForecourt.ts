import type {City} from '../../types.ts'

// Parked perpendicular to the service lane in the August 2016 panoramas.
// Preserve the lane, pedestrian crossing and gaps at the ends of the rows.
// Positions represent occupancy, not the vehicles on the day of the survey.
export function withSamsonaForecourt(city:City):City{
  const west=city.buildings.find(b=>b.id===1116599279)
  if(!west||west.p.length!==6||west.levels!==1)return city
  const lot=city.areas.find(a=>a.type==='parking'&&a.p.length===8&&
    Math.hypot(a.p[0][0]-8237.21,a.p[0][1]-7234.34)<.1)
  if(!lot||lot.parking)return city
  const cars:[number,number,number][]=[]
  for(const x of [8247,8250.2,8256.7,8260,8269.4,8272.6,8275.8,8282,8300,8306.5,8309.7,8316.2,8325.6]){
    const z=7238.49+(x-8294.1)*.22+5.35+(x-8247)*.003
    cars.push([x,z,Math.atan2(1,.22)])
  }
  // The named food pavilion gets the tall hall fallback despite its
  // single floor. Its low eaves line up with those of the east row.
  return {...city,
    buildings:city.buildings.map(b=>b===west&&b.height==null?{...b,height:3,roof:'flat'}:b),
    areas:city.areas.map(a=>a===lot?{...a,parking:{id:-195056679,cars}}:a)}
}
