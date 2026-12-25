import type {MapDetail} from './mapDetail.ts'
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
  // The wing walk runs on to the side gate on the lane, from #179.
  [...courtPoint(-47.8,-4.4),19.4,1.78,angle],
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
      [-3134.7,-2380.8,-angle],[-3130.7,-2375.7,-angle],
      [-3122.7,-2365.2,-angle],[-3120.9,-2348.5,stallYaw],[-3129.5,-2345.7,stallYaw],
      [-3138.4,-2344.7,stallYaw],
      // Second row and the south side, from the satellite picture. Cars that
      // would close the turning loop or stand on the old siding are left out.
      [-3158.6,-2371.9,stallYaw],[-3155.4,-2374.6,stallYaw],[-3149.7,-2377.2,stallYaw],[-3145,-2378.6,stallYaw],
      [-3130.2,-2363.2,stallYaw],[-3126.7,-2360.9,stallYaw],[-3117.6,-2350.8,stallYaw],[-3114.4,-2353.2,stallYaw],
      [-3132.6,-2344.9,stallYaw],[-3141.6,-2342.6,stallYaw]]}
}

// The fence line of 2016. A panorama from Кияшка shows two brick posts with a
// dark ornate fence and a clipped hedge at the end of the drive, right where
// the main court walk leaves the college ground. Post spacing is estimated.
export const gateHalf=3.6,fenceDepth=24.6
export const frontPosts=[-38.5,-33.5,-28.5,-23.5,-18.5,-13.5,-8.5,-gateHalf,gateHalf,8,12.4]
export const sidePosts:[number,number][]=[[-38.5,24.6],[-40.4,19.4],[-42.3,14.2],[-44.2,9],[-46.1,3.8],[-47.9,-1.2],[-49.8,-7.6]]
// «ЗАПОРІЖКРАН» in steel letters on a stone wall at the corner of the drive,
// and low concrete parapets on both sides of it.
export const craneWall:[Point,Point]=[[-3182.6,-2289.4],[-3182.3,-2302.2]]
// Siding on the south edge and its branch through the lot. The course follows
// the satellite picture, moved up to 6 m to clear the mapped lane.
export const siding:Point[]=[[-3254,-2349],[-3225,-2345.2],[-3197,-2341.5],[-3171,-2336.6],[-3145,-2333.4],[-3106,-2329.6],[-3067,-2326]]
export const branch:Point[]=[[-3197,-2341.5],[-3186,-2342.8],[-3175,-2344.4],[-3164,-2347.8],[-3154,-2352.4],[-3144,-2358.6],
  [-3134,-2366.6],[-3126,-2373.6],[-3117.4,-2380.9],[-3109,-2387.6],[-3099.9,-2394.6]]

// The crane works behind the lot (#180). OSM gives the outlines without a
// height, so they came out as one-storey sheds. The heights are estimated
// from the rows of roof lanterns and the crane bays in the satellite picture.
const halls=new Map([[475839985,14.5],[475839970,12],[475839974,12],[475839946,11]])

function yardDetails():MapDetail[]{
  const line=(id:string,a:Point,b:Point,rest:Partial<MapDetail>):MapDetail=>
    ({id:'zieit/'+id,kind:'fence',estimated:true,p:[a,b],...rest})
  const bars={fenceType:'metal_bars',height:1.75}
  const result:MapDetail[]=[]
  for(let i=1;i<frontPosts.length;i++){
    if(frontPosts[i]===gateHalf)continue
    result.push(line('front'+i,courtPoint(frontPosts[i-1],fenceDepth),courtPoint(frontPosts[i],fenceDepth),bars))
  }
  for(let i=1;i<sidePosts.length;i++){
    if(i===sidePosts.length-1)continue
    result.push(line('side'+i,courtPoint(...sidePosts[i-1]),courtPoint(...sidePosts[i]),bars))
  }
  // Both open leaves of the main gate stand along the walk.
  for(const u of [-gateHalf,gateHalf])
    result.push(line(u<0?'leaf-west':'leaf-east',courtPoint(u,fenceDepth-.2),courtPoint(u*.99,fenceDepth-2.6),bars))
  result.push(
    line('hedge-west',courtPoint(-36,25.35),courtPoint(-5,25.35),{fenceType:'hedge',height:1}),
    line('hedge-east',courtPoint(5,25.35),courtPoint(12.4,25.35),{fenceType:'hedge',height:1}),
    line('hedge-siding',[-3150,-2337.6],[-3131,-2336.6],{fenceType:'hedge',height:1.3}),
    line('crane',...craneWall,{kind:'wall',height:2.3}),
    line('parapet-west',[-3181.6,-2303.6],[-3179.4,-2322],{kind:'wall',height:.5}),
    line('parapet-east',[-3165.4,-2290.6],[-3162.6,-2306],{kind:'wall',height:.55}),
  )
  return result
}

// 2009 and 2020 aerials show the same access from the T junction and
// detached low sheds on the factory side. Roof-to-wall offsets are estimated.
export function withInstituteSite(city:City):City{
  if(!city.buildings.some(b=>b.id===instituteId)||city.areas.some(a=>a.id===parkingId))return city
  return {...city,
    areas:[...city.areas,parking],
    buildings:[...city.buildings.map(b=>halls.has(b.id)?{...b,levels:2,height:halls.get(b.id)}:b),
      // The long low building behind the lot and the shed beyond the siding.
      {id:parkingId-1,type:'industrial',levels:1,height:4.6,colour:'#8d7a66',
        p:[[-3145.8,-2419.5],[-3136.5,-2425.7],[-3112.3,-2390],[-3121,-2383.9]]},
      {id:parkingId-2,type:'industrial',levels:1,height:3.65,colour:'#8f908c',
        p:[[-3118.1,-2374.6],[-3111.2,-2378.6],[-3103.4,-2366.2],[-3110.8,-2362.3]]}],
    details:[...city.details??[],...yardDetails()],
    roads:[...city.roads,
      {id:parkingId,type:'footway',widthTagged:true,w:1.95,surface:'paving_stones',
        p:[[-3189,-2371.2],[-3182.7,-2367.3],[-3173,-2375.8],[-3150.5,-2390.7]]},
      {id:parkingId-1,type:'footway',widthTagged:true,w:1.72,surface:'paving_stones',
        p:[[-3189,-2371.2],[-3184.1,-2356.1],[-3174.8,-2345.5],[-3176.8,-2308.3],[-3182.5,-2270.2]]}]
  }
}
