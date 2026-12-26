import type {Area,City,Point,Road} from './types.ts'

// The two corners are visible on the pre-renovation and 2017 imagery.
// Tie the exposed edges to the service grid without extending either apron
// through the residential planting or creating another traffic route.
const aprons:(Area&{id:number})[]=[
  {id:-95949648,type:'pedestrian',use:'forecourt',surface:'asphalt',
    p:[[1520.4,903.2],[1525.5,894],[1542.6,873.2],[1557.78,872.67],[1564.45,875.7],
      [1579.9,885.5],[1595.5,878.4],[1599,883.6],[1583.6,902.3],[1560.3,932.1],
      [1552.8,930.8],[1530.1,911.7]]},
  {id:-60908568,type:'pedestrian',use:'forecourt',surface:'asphalt',
    p:[[1657.59,1034.25],[1672.74,1045.97],[1674.6,1048.8],[1670.6,1055.8],[1668.8,1060.7],
      [1660.3,1053.9],[1648.2,1044.4],[1651.1,1039.8]]},
  // Paved from the glass of the Intourist to its parking lane, August 2016
  // panoramas (docs/places/intourist.md). The outer edge follows the lane.
  {id:-1489174938,type:'pedestrian',use:'forecourt',surface:'paving_stones',
    p:[[2024,1225.6],[2070.2,1174],[2086.8,1179.2],[2037.2,1238.8],[2030.5,1233.2]]}
]

const neck:Point[]=[[1437.67,948.96],[1439.54,947.28],[1443.22,943.2],[1447.81,937.9]]

function fitLane(road:Road):Road{
  const [,a,b]=road.p
  if(road.id!==722319558||road.p.length!==5||a[0]!==1432.31||a[1]!==954.9||b[0]!==1452.74||b[1]!==932.26)return road
  // Balance the car footprint between the two corners while retaining the
  // mapped south access and junction with 722319560.
  return {...road,p:[...road.p.slice(0,2),...neck,...road.p.slice(2)]}
}

export function addMetalYards26sw(city:City){
  const areas=aprons.filter(a=>
    city.buildings.some(b=>b.id===-a.id)&&!city.areas.some(existing=>existing.id===a.id))
  return {...city,areas:[...city.areas,...areas],roads:city.roads.map(fitLane)}
}
