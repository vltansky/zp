import type {MapDetail} from './mapDetail.ts'
import type {Area,City,Point,Road} from './types.ts'

export const pivdenna3a=47497957
// The 2016 sightline puts the glazed porch on the drive-facing wall.
// The landing envelope fits the visible guard. Parked cars hide the tread count.
export const pivdenna3aStair={edge:0,center:.398,width:3.28,landing:1.27,count:2,rise:0,flare:0}
export const pivdenna3aGuard={
  inner:.69,outer:1.64,thickness:.074,height:.79
}

const firstWalk=-180600
const walk=(n:number,w:number,p:Point[]):Road=>({id:firstWalk-n,type:'footway',w,p,surface:'asphalt'})

// Both aerials show the exposed strips. Short connections under the canopy
// are fitted to the existing service roads and the courtyard faces.
const walks=[
  walk(0,1.75,[[830.9,-10.2],[817.6,6],[801.2,26],[784.3,45.7],[798.81,49.21]]),
  walk(1,1.65,[[841.7,40.6],[853.1,50],[870.6,64.5],[887.8,78.8]]),
  walk(2,1.8,[[869,112],[885.5,124.7],[899.2,134.5],[912.4,116.6],[931.8,91.1]]),
  walk(3,1.75,[[853.4,-33.5],[860.5,-42.4],[869,-52.8],[882.8,-59]]),
  walk(4,1.9,[[861.9,-32],[876.8,-33],[890,-22],[884.7,-12]]),
  walk(5,1.55,[[914.6,-28.5],[929.4,-16.7],[949.2,-.9]]),
  walk(6,1.65,[[960.89,37.37],[950.6,42],[940.5,54.6],[934.6,61.3]]),
  walk(7,1.8,[[937,-65.1],[955,-50.5],[980.1,-30.1],[999.1,-14.6],[996.5,-6.2]])
]

// The two images support a hard apron at 3-A. Render it as paving without
// inferring parking bays, recreation equipment or a modern surface pattern.
const apron:Area={id:-180610,type:'pedestrian',use:'footway',surface:'asphalt',p:[
  [868.8,5.8],[886.7,-15.2],[894,-8.1],[890.7,1.9],[883.7,10.5],[876.7,12]
]}

// Visible groups in both aerials. Heights and stem centres under the
// canopy are estimates for the mature broadleaf trees.
export const quarter18Crowns:[x:number,z:number,height:number,diameter:number][]=[
  [803,22.7,9,7],[809.7,33.3,9.7,7.4],[831.9,28,10.1,8.2],
  [852.8,37.2,9.5,7.6],[870.2,33.9,10.3,8.8],[882.4,52.4,10.1,8.2],
  [897.5,65,10.6,9.5],[910.2,78.7,10.6,8.4],[903.3,94.8,9.2,7.5],
  [886.4,104,9,7],[894.5,112.5,9.8,7.6],[865.4,18.7,9.2,7.6],
  [899.7,11.7,9.4,7.9],[914.8,1.2,10.5,8.7],[931.8,-.3,9.1,7.6],
  [905.5,-15.8,9.2,7.2],[875.2,-44,9.7,8],[911,-57.1,9.8,7.7],
  [959.8,-23.8,10,8.3],[980.5,-8.6,9.4,7.8],[975.7,7,9.7,7.5]
]

// The 2016 panorama shows low bowed iron spans enclosing the lawn
// on the No. 3 side of the drive. Fit the returns clear of the kerbs.
const lawnRail:MapDetail={id:'quarter18/pivdenna3-rail',kind:'fence',fenceType:'arched_railing',height:.54,p:[
  [829.2,-53.3],[822.5,-45.2],[823.4,-43.8],[830.6,-38.3],[840.1,-38.8]
]}

const brickColours=new Map([[1486400478,'#b9b0a3'],[47497964,'#b4a999']])

export function addQuarter18(city:City):City{
  if(!city.buildings.some(b=>b.id===47497954)||city.roads.some(r=>r.id===firstWalk))return city
  // The brick returns are visible from both street entrances. Carry the
  // finish around the shells while keeping the existing bay and door plans.
  const buildings=city.buildings.map(b=>{
    const colour=brickColours.get(b.id)
    return colour?{...b,material:'brick',colour}:b
  })
  return {...city,buildings,roads:[...city.roads,...walks],areas:[...city.areas,apron],
    details:[...city.details??[],lawnRail]}
}
