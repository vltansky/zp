import type {City,Road} from './types.ts'

// Streets whose tags disagree with the 2016 panoramas. Lengths in metres,
// read against the 2.4 m camera height: docs/places/road-lanes.md.
const main=/^(trunk|primary|secondary|tertiary)$/
const hrebelna=new Set([29012440,198421045,521359560,521359562,521359564,534994017,833443649,1276443044,1276443045])
// Continuous undivided carriageway at Bazarna between the two medians.
// Keep the mapped cross-section of 542262042 through both approaches.
const bazarna=[29498195,504984636,1082859189,542262041]
const measured=new Map<number,Partial<Road>>([
  ...bazarna.map(id=>[id,{w:13.4,lanes:4}] as const),
  // The uphill carriageway carries two lanes as far as вулиця Перемоги.
  [36771912,{w:6.7,lanes:2}],
  // Four lanes with a double line, the same section as Аванкамерний міст.
  ...[...hrebelna].map(id=>[id,{w:13.4,lanes:4}] as const),
])

/** A two-way road without a lane count carries as many lanes each way.
 * Dividing its width alone gave three on every eleven metre avenue. */
function evenLanes(r:Road){
  if(r.oneway||r.lanes||!main.test(r.type))return r.lanes
  return Math.round(r.w/3.4)===3?4:undefined
}

export function withLanes(city:City):City{
  return {...city,roads:city.roads.map(r=>{
    const fixed=measured.get(r.id)
    if(fixed)r={...r,...fixed}
    const lanes=evenLanes(r)
    return lanes===r.lanes?r:{...r,lanes}
  })}
}
