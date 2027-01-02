import type {Staircase} from './entrances.ts'
import type {Area,City,Point,Road} from './types.ts'

export const dontsova6=157613082
export const romashkaStair:Staircase={edge:2,center:.071,width:3.36,landing:.82,count:3,rise:0,flare:0}
export const romashkaFrontage=11.2

const firstWalk=-260600
const walk=(n:number,w:number,p:Point[]):Road=>({id:firstWalk-n,type:'footway',w,p,surface:'asphalt'})

// The narrow opening in the 2016 panorama matches the break in both
// aerials. Fit the threshold through it, keeping the carriageway separate.
const walks=[
  walk(0,1.55,[[2565.69,1564.94],[2550.3,1557],[2544.55,1561.41],[2536.25,1571.45],[2529.5,1573.5]]),
  walk(1,1.83,[[2454.7,1511.2],[2471.5,1525.3],[2492,1542.2],[2510.2,1557.25],[2529.5,1573.5]]),
  walk(2,1.63,[[2490.7,1541.15],[2486.8,1546.8],[2481.1,1540.3]]),
  walk(3,1.76,[[2536.25,1571.45],[2527.8,1581.7],[2513.6,1599.3],[2495.2,1622],[2499,1628]]),
  walk(4,1.68,[[2432.6,1648.75],[2445.65,1632.69],[2462.65,1611.84],[2477,1594.2]]),
  walk(5,1.82,[[2414.9,1716.8],[2428.6,1699.7],[2442.4,1682.5],[2457.4,1664],[2462.8,1658.4]]),
  walk(6,1.66,[[2383.5,1678.9],[2397.2,1689.2],[2409.9,1698.75],[2412.94,1691.81]])
]

// Paved mouths are visible on both archive years. Their outer margins
// are fitted to the shared yard walk and the existing sidewalk.
const courtPaving:Area[]=[
  // The short paved path to AFRICANA meets the existing sidewalk.
  // Street view of 17 August 2016, docs/places/africana.md.
  {id:-260612,type:'pedestrian',use:'footway',surface:'paving_stones',p:[
    [2459.94,1691.66],[2461.64,1689.56],[2470.7,1697.52],[2468.87,1699.57]
  ]},
  {id:-260610,type:'pedestrian',use:'footway',surface:'asphalt',p:[
    [2482.7,1646.8],[2486.5,1642.3],[2496.7,1649.5],[2505.1,1655.9],[2505.3,1661.8],[2499.1,1658.6],[2492.76,1653.16]
  ]},
  {id:-260611,type:'pedestrian',use:'footway',surface:'paving_stones',p:[
    [2507.9,1629.25],[2514.75,1620.9],[2521.14,1626.28],[2514.4,1634.65]
  ]}
]

// Pale trunks on the street side of the entrance are visible in the
// 2016 panorama. Fit their stems within the surviving grass pockets.
export const gagarinaBirches:[x:number,z:number,height:number,diameter:number][]=[
  [2499.85,1643.9,11.6,7.1],[2488.15,1659.3,12.1,7.5]
]

export const gagarina129Crowns:[x:number,z:number,height:number,diameter:number][]=[
  [2466.3,1527.1,10.2,8.4],[2475.4,1534.8,10.3,7.9],[2500.7,1555.7,11.2,8.7],
  [2511.2,1568.6,10.5,8.4],[2521.5,1576.1,9.7,7.5],[2509.5,1591.8,10.7,9.3],
  [2497.1,1601.8,10.8,8.5],[2488.7,1612,10.2,8.3],[2484.6,1620.9,11.1,9.4],
  [2470.2,1639.1,9.9,8.8],[2464.7,1650.2,10.8,8.5],[2478.2,1653.5,9.1,7.6],
  [2453.4,1663.6,9.4,7.5],[2421.6,1683.7,10.7,8.8],[2419.2,1706.2,10.4,8.2],
  [2389.8,1673.3,10.1,8.1],[2398.7,1693.9,9.3,7.5]
]

export function addGagarina129(city:City):City{
  if(!city.buildings.some(b=>b.id===dontsova6)||city.roads.some(r=>r.id===firstWalk))return city
  // Four rows of balconies above the street shops are visible in 2016.
  const buildings=city.buildings.map(b=>b.id===dontsova6
    ?{...b,type:'apartments',levels:5,material:'brick',colour:'#ba9e81'}
    :b)
  return {...city,buildings,roads:[...city.roads,...walks],areas:[...city.areas,...courtPaving]}
}
