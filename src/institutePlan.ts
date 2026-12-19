import type {Area,City,Point} from './types.ts'

export const instituteId=475839945
export const instituteStorey=3.72
export const instituteStair={edge:4,center:.5,width:16.4,landing:2.56,count:4,rise:.62}
export const instituteColumns=[-6.52,-4.83,-3.14,3.14,4.83,6.52]
export const instituteColumnDepth=1.83
export const instituteRail={start:-38,end:-10.3,depth:-7.91}

// Use the southeast projection as the common basis for steps, paths and
// planting. The southwest wing is recessed 9.36 m behind this wall.
const angle=Math.atan2(-10.2,14.19)
const c=Math.cos(angle),s=Math.sin(angle)
export function courtPoint(u:number,d:number):Point{
  return [-3167.755+c*u-s*d,-2412.24+s*u+c*d]
}

export const institutePaving:[number,number,number,number,number][]=[
  [...courtPoint(0,16.4),6.4,25.7,angle],
  [...courtPoint(-14.7,5.55),28.3,1.86,angle],
  [...courtPoint(-11,12.15),1.9,13.2,angle],
  [...courtPoint(-12.65,15.72),1.53,3.32,angle],
  [...courtPoint(-23.5,-4.4),31.2,1.78,angle],
  [...courtPoint(-27,1),1.83,9.2,angle],
]

export const instituteTrees:[number,number,number,number,number?][]=[
  [...courtPoint(-16,15),9,1],
  [...courtPoint(-16.8,8.6),12,1],
  [...courtPoint(-9.5,11.5),7.8,1],
  [...courtPoint(-7.9,7.1),6.9,2,1.45],
  [...courtPoint(5.8,8.7),11.5,1,3.17],
  [...courtPoint(-22.8,16),11.4,1],
  [...courtPoint(-32,10),12.9,2],
  [...courtPoint(-35,19),10.3,1],
  [...courtPoint(7.4,19),10.6,1],
  [...courtPoint(11.5,8),12.1,2],
]

const parkingId=-instituteId
const stallYaw=angle+Math.PI/2
const parking:Area={
  id:parkingId,type:'parking',
  p:[[-3180.5,-2354],[-3184,-2362.5],[-3144,-2396],[-3113,-2358],[-3110,-2347],
    [-3126,-2340],[-3152,-2339],[-3173,-2341]],
  parking:{id:parkingId,access:'permissive',surface:'asphalt',
    // Cars follow the rows visible in the period aerial. The centre stays
    // clear so the narrow access serves both directions without a gate.
    cars:[[-3175.1,-2364.2,stallYaw],[-3168.9,-2369.1,stallYaw],[-3164,-2373,stallYaw],
      [-3158.4,-2378.2,stallYaw],[-3152.5,-2383,stallYaw],[-3147.4,-2387.5,stallYaw],
      [-3134.7,-2380.8,-angle],[-3130.7,-2375.7,-angle],[-3127.2,-2370.9,-angle],
      [-3122.7,-2365.2,-angle],[-3120.9,-2348.5,stallYaw],[-3129.5,-2345.7,stallYaw],
      [-3138.4,-2344.7,stallYaw]]}
}

// 2009 and 2020 aerials show the same access from the T junction and
// detached low sheds on the factory side. Roof-to-wall offsets are estimated.
export function withInstituteSite(city:City):City{
  if(!city.buildings.some(b=>b.id===instituteId)||city.areas.some(a=>a.id===parkingId))return city
  return {...city,
    areas:[...city.areas,parking],
    buildings:[...city.buildings,
      {id:parkingId-1,type:'industrial',levels:1,height:4.1,colour:'#aca99d',
        p:[[-3129.7,-2389.1],[-3120.8,-2395.8],[-3108.3,-2378.8],[-3117.3,-2372.4]]},
      {id:parkingId-2,type:'industrial',levels:1,height:3.65,colour:'#b5b1a7',
        p:[[-3118.1,-2369.5],[-3108.4,-2376.5],[-3098.4,-2362.5],[-3107.8,-2355.7]]}],
    roads:[...city.roads,
      {id:parkingId,type:'footway',widthTagged:true,w:1.95,surface:'paving_stones',
        p:[[-3189,-2371.2],[-3182.7,-2367.3],[-3173,-2375.8],[-3150.5,-2390.7]]},
      {id:parkingId-1,type:'footway',widthTagged:true,w:1.72,surface:'paving_stones',
        p:[[-3189,-2371.2],[-3184.1,-2356.1],[-3174.8,-2345.5],[-3176.8,-2308.3],[-3182.5,-2270.2]]}]
  }
}
