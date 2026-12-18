import type {City, Point, Road} from './types.ts'

export const lassaliaBlock=311086361
const laneId=-lassaliaBlock
const street=83903327
const mouth:Point=[2551,-4553.41]
const lane:Point[]=[mouth,[2550.2,-4544.6],[2547.6,-4534.4],[2550.4,-4524.8],[2558.3,-4506.6]]
const front:Point[]=[[2559.97,-4535.19],[2575.09,-4498.71]]

// The west wall faces the shared court. Two proposed stairwells fit this
// 39.5 m run. Their positions and numbering are unverified.
export const lassaliaDoors:Point[]=[.25,.75].map(t=>[
  front[0][0]+(front[1][0]-front[0][0])*t,
  front[0][1]+(front[1][1]-front[0][1])*t
])

export function lassaliaRoads(city:City, roads:Road[]){
  const main=roads.find(r=>r.id===street&&r.p.some(([x,z])=>x===2534.67&&z===-4546.84))
  if(!main||!city.buildings.some(b=>b.id===lassaliaBlock&&front.every(([x,z])=>b.p.some(p=>p[0]===x&&p[1]===z))))return roads
  const before=main.p.findIndex(([x,z])=>x===2534.67&&z===-4546.84)
  // Keep the driveway on the visible break in the verge. Give the road
  // graph an explicit shared node, and keep the short door walks separate.
  const joined={...main,p:[...main.p.slice(0,before+1),mouth,...main.p.slice(before+1)]}
  const drive:Road={id:laneId,type:'service',w:3.6,surface:'asphalt',p:lane}
  const walk=lassaliaDoors.map(([x,z],i):Road=>({
    id:laneId-i-1,type:'footway',w:1.45,surface:'asphalt',
    p:[[x-.8,z+.33],i===0?lane[3]:lane[4]]
  }))
  return [...roads.map(r=>r===main?joined:r),drive,...walk]
}
