import type {Staircase} from './entrances.ts'
import type {MapDetail} from './mapDetail.ts'
import type {Area,City,Point,Road} from './types.ts'

export const honcharenka11=1446986838
export const west153DoorOffset=9.2
export const sobornyi153Main=164367202


// The two 2013 yard photos resolve a tall entrance by the western return
// and a low pedimented one towards the eastern corner of the main wing.
export const sobornyi153Entries:Staircase[]=[
  {edge:7,center:.174,cheek:.54,width:2.17,landing:1.06,count:6,rise:0,flare:0},
  {edge:7,center:.813,cheek:.34,width:1.74,landing:.83,count:2,rise:0,flare:0},
]

export const honcharenkaShop:Staircase={edge:0,center:.083,width:2.54,landing:.83,count:3,rise:0,flare:0}

const firstWalk=-210600
const walk=(n:number,w:number,p:Point[]):Road=>({id:firstWalk-n,type:'footway',w,p,surface:'asphalt'})

// Align the exposed strips in the two aerials. Interpolate their short
// joins under the canopy, keeping the historic play site and service axes clear.
const walks=[
  walk(0,1.82,[[1181.2,476.3],[1203.8,493.7],[1221.9,507.7],[1241.6,523],[1265.7,541.8]]),
  walk(1,1.72,[[1257.2,557],[1274.7,570.9],[1288.3,582.2],[1285.47,590.51]]),
  walk(2,1.82,[[1187.9,568],[1206.8,583.1],[1220.9,594.3],[1233.7,604.8],[1248.4,617.6]]),
  walk(3,1.85,[[1221.9,520.71],[1223.4,529.8],[1223.1,536.1],[1221,540.8],[1216.2,550.8]]),
  // Bend the short western approach around the photographed masonry
  // cheeks. Keep the exposed lengths on their original survey line.
  walk(4,1.7,[[1025.5,360],[1028.8,366.92],[1034.64,371.64],[1040.6,373.9],[1061.6,391.2],[1081.4,407.7]]),
  walk(5,1.68,[[972.3,336.7],[977.5,344.1],[971,358.5],[978.4,366.8],[986.2,375.4]]),
  walk(6,1.77,[[1102.8,433.5],[1096.1,437.9],[1086.7,431.9],[1079.5,426.5]]),
  walk(7,1.82,[[989.4,411.9],[992.6,417.8],[979.3,431.5],[964.6,449.2],[958.5,457.4]]),
  walk(8,1.82,[[908.8,441.4],[920.4,450.6],[935.1,462.6],[946,461.2],[957,458.6]]),
  walk(9,1.83,[[1040.9,509.9],[1046.5,519],[1062.3,531],[1080.1,541.8]]),
  walk(10,1.81,[[1082.97,681.79],[1089.1,674.2],[1097.1,666.1],[1113.6,662.4],[1120.6,653.2]]),
  walk(11,1.79,[[1265.3,611.9],[1249.8,631.4],[1234.5,650.5],[1221.8,666.3],[1208.6,682.5]]),
  walk(12,1.48,[[1032.41,368.14],[1031.58,369.17]]),
  walk(13,1.32,[[1076.42,401.76],[1075.56,402.83]])
]

const place=(side:number,depth:number):Point=>[966.2-.632*side-.775*depth,332.08+.775*side-.632*depth]

// In the 2016 panorama the orange rail turns back to the left jamb;
// the right-hand bed is separated from the drive by a shallow kerb.
const rail:MapDetail={id:'quarter21/honcharenka-rail',kind:'fence',fenceType:'arched_railing',material:'orange',height:.59,p:[
  place(-9.2,4.35),place(-2.63,4.35),place(-2.57,.84)
]}
const beds:Area[]=[
  {id:-210620,type:'flowerbed',p:[place(3.9,6.7),place(9.45,6.7),place(9.2,8.3),place(5.1,8.4)]},
  {id:-210621,type:'flowerbed',p:[place(-3.85,1.3),place(-2.61,1.13),place(-2.89,4.37),place(-3.99,4.25)]}
]

const shopApron:Area={id:-210622,type:'pedestrian',use:'footway',surface:'paving_stones',p:[
  place(3.56,.1),place(8.6,.1),place(9.92,6.65),place(3.21,6.65)
]}

// Both aerial releases contain these mature groups. Centre the stems under
// the visible crowns, allowing the street pass to reject paved placements.
export const quarter21Crowns:[x:number,z:number,height:number,diameter:number][]=[
  [1186,497,10.1,8.2],[1198,509,10.2,8.1],[1237,545,9.8,8.2],
  [1249,564,10.4,9.4],[1260,573,9.1,7.7],[1227,596,9.9,8.1],
  [1214,609,8.6,7.4],[1199,617,10.5,8.9],[1175,608,9.7,8.1],
  [979,345,9.8,7.1],[970,356,10.7,8.6],[985,373,10.4,9.1],
  [1026,383,9.7,7.6],[1041,391,9.5,8],[1053,415,11,8.7],
  [979,404,9.5,7.9],[990,453,9.8,8.3],[976,455,10.2,8.4],
  [1032,489,8.9,6.8],[1020,503,9.3,7.7],[1075,511,9.5,7.9],
  [1063,553,9.7,7.8],[1066,628,10,8.8],[1134,665,9.9,8.7],
  [1106,674,9.6,8.1],[1240,653,10.3,8.1],[1257,629,10.2,8.4]
]

// Photo 10 (2013) looks into the recess between the two western walls.
// Park against its back edge, leaving both the passage axis and steps clear.
const recess=(u:number,v:number):Point=>[1022.86+.778*u-.628*v,355.98+.628*u+.778*v]
const yardParking:Area={id:-210623,type:'parking',
  p:[recess(-18,-7),recess(-1.6,-7),recess(-1.6,6),recess(2,13.6),recess(-7,14),recess(-13,5)],
  parking:{id:-210623,surface:'asphalt',cars:[
    [...recess(-14.6,-3),-Math.atan2(.628,.778)],
    [...recess(-10.3,-4),Math.atan2(.778,.628)],
    [...recess(-7.1,-4),Math.atan2(.778,.628)]
  ]}}

export function addQuarter21(city:City):City{
  if(!city.buildings.some(b=>b.id===honcharenka11)||city.roads.some(r=>r.id===firstWalk))return city
  return {...city,roads:[...city.roads,...walks],areas:[...city.areas,shopApron,...beds,...(city.buildings.some(b=>b.id===sobornyi153Main)?[yardParking]:[])],details:[...city.details??[],rail]}
}
