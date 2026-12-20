import type {MapDetail} from './mapDetail.ts'
import type {Area,Building,City} from './types.ts'

// Hard surfaces persist on the 2013, 2017 and 2020 imagery. Fit the shaded
// edges against the footprint and the existing service line. The aprons
// belong to the ground layer, so vehicle routes and curb placement stay shared.
const aprons:(Area&{id:number})[]=[
  {id:-176074424,type:'pedestrian',use:'forecourt',surface:'asphalt',
    p:[[301.62,-199.19],[337.73,-170.31],[336.1,-168.05],[332,-167.94],
      [320.5,-177.18],[308.5,-186.72],[298.5,-195.9]]},
  {id:-52501585,type:'pedestrian',use:'forecourt',surface:'asphalt',
    p:[[405.3,-135.9],[416.93,-147.45],[447.05,-121.8],[445.4,-116.6],
      [421.6,-135.1],[416.3,-138.25],[412.4,-135.9],[406.3,-130.4],[402.7,-132.9]]}
]

// In the 2016 ground view the capped stone edge encloses planting beside
// the Pravdy lane mouth. Follow the photographed side of the drive and
// keep both the sidewalk and vehicle line outside the walls.
const pravdyBed:MapDetail[]=[
  {id:'quarter16/pravdy-bed',kind:'wall',material:'stone',height:.53,
    p:[[-6.9,-230.7],[-9.25,-227.8],[-.6,-221]]},
  {id:'quarter16/pravdy-bed-end',kind:'wall',material:'stone',height:.75,
    p:[[-9.56,-228.05],[-9.13,-227.7]]},
  {id:'quarter16/pravdy-bed-shrubs',kind:'fence',fenceType:'hedge',height:.71,
    p:[[-7.77,-228.19],[-4.8,-226.13]]},
]

// Microsoft Global ML Building Footprints, quadkey 120330021 (ODbL).
// The player recalls garages here. Allow half a metre for the rear eave
// of the short wing and face the long row onto service way 516076218.
const krutGarages:Building={
  id:90120330021,type:'garages',levels:1,height:3,
  p:[[6.17,-275.43],[15.18,-285.01],[11.13,-288.8],[-2.59,-274.23],[4.57,-267.52],[9.28,-272.52]]
}
const krutApron:Area={id:-krutGarages.id,type:'pedestrian',use:'forecourt',surface:'asphalt',
  p:[krutGarages.p[2],krutGarages.p[3],[-4.3,-275.65],[8.05,-291.3]]}

export function addMetalYards16sw(city:City){
  if(city.buildings.some(b=>b.id===118587614)&&city.roads.some(r=>r.id===516076218)
      &&!city.buildings.some(b=>b.id===krutGarages.id||b.p.some(([x,z])=>Math.hypot(x-6,z+278)<12))){
    city={...city,buildings:[...city.buildings,krutGarages],areas:[...city.areas,krutApron]}
  }
  const newAreas=aprons.filter(a=>
    city.buildings.some(b=>b.id===-a.id)&&!city.areas.some(existing=>existing.id===a.id))
  const details=city.details??[]
  const beds=city.buildings.some(b=>b.id===118587612)&&!details.some(d=>d.id===pravdyBed[0].id)?pravdyBed:[]
  return newAreas.length||beds.length?{...city,areas:[...city.areas,...newAreas],details:[...details,...beds]}:city
}
