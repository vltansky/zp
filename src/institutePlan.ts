import type {MapDetail} from './mapDetail.ts'
import type {Area,City,Point} from './types.ts'

export const instituteId=475839945
export const instituteStorey=3.72
export const instituteStair={edge:4,center:.5,width:16.4,landing:2.56,count:4,rise:.62}
// One freestanding pier and a close outer pair on each side of the entrance.
export const instituteColumns=[-7.22,-5.92,-3.14,3.14,5.92,7.22]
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
  // The photo has paving right up to the red steps, a broad cross walk on to
  // the left and unbroken lawn in front of it (#195). Widths are fitted.
  [...courtPoint(0,6.15),17.2,5.5,angle],
  [...courtPoint(-18.9,6.9),21.1,4,angle],
  [...courtPoint(-4.2,19.8),2,4.6,angle],
  [...courtPoint(-23.5,-4.4),31.2,1.78,angle],
  [...courtPoint(-27,1),1.83,9.2,angle],
  // The wing walk runs on to the side gate on the lane, from #179.
  [...courtPoint(-47.8,-4.4),19.4,1.78,angle],
  // A cross walk inside the fence and its link to the wing close the loop round
  // the lawn (#184). Crowns hide both from above, so their course is estimated.
  [...courtPoint(-15.9,21),25.6,1.9,angle],
  [...courtPoint(-28.5,12.9),1.9,16.4,angle],
  [...courtPoint(6.6,21),7,1.9,angle],
]

export const instituteTrees:[number,number,number,number,number?][]=[
  // Trunks of the court photo: two dark ones left of centre, a small one and
  // a low forked one near the walk, and the broad crown at the lawn corner.
  [...courtPoint(-18.5,13.2),12,1],
  [...courtPoint(-9.3,17.6),12,1],
  [...courtPoint(-12.6,14.3),7.8,1],
  [...courtPoint(-10.5,11),6.9,2,1.45],
  [...courtPoint(-4.5,10.3),11.5,1,3.17],
  [...courtPoint(5.6,11.2),11,1,3.1],
  [...courtPoint(-22.8,16),11.4,1],
  [...courtPoint(-32,10),12.9,2],
  [...courtPoint(-35,19),10.3,1],
  [...courtPoint(7.4,19),10.6,1],
  [...courtPoint(11.5,8),12.1,2],
  // Crowns over the drive from Кияшка, seen behind the letters and opposite
  // them in the August 2016 panorama: broad ash, poplars and one blue spruce.
  [-3184,-2311,13.5,1,3.6],[-3183,-2319,12,0,3.2],[-3181.8,-2328,11,1,3.1],
  [-3159.8,-2309.4,8.6,4],[-3160.6,-2301.6,15.5,9,3.4],[-3158.6,-2318,12.4,9,3],[-3157.6,-2326,10.6,1,3],
]

// The open ground between the lane and the siding, where the lane ends and
// cars stood (#179, #185). Its outline is the pale worn patch seen from above.
const apronCars:[number,number,number][]=[[-3229,-2357.6,1.72],[-3225.6,-2357.2,1.72],[-3222.2,-2356.7,1.72],
  [-3215.4,-2355.8,1.72],[-3212,-2355.3,1.72],[-3205.2,-2354.4,1.72],[-3233.4,-2380.6,-.59]]

const parkingId=-instituteId
// A car yaw turns the other way from the plan angle: its nose points along
// (cos yaw, -sin yaw). Read as a plan angle it left every row askew (#186).
const across=-(angle+Math.PI/2),alongRow=-angle
const parking:Area={
  id:parkingId,type:'parking',
  p:[[-3180.5,-2354],[-3184,-2362.5],[-3144,-2396],[-3113,-2358],[-3110,-2347],
    [-3126,-2340],[-3152,-2339],[-3173,-2341]],
  parking:{id:parkingId,access:'permissive',surface:'asphalt',
    // Read from the satellite picture: the row by the hedge stands nose in, the
    // pairs in the middle and the south side stand along it. Cars that would
    // close the turning loop are left out.
    cars:[...[[-3174.6,-2364.4],[-3171.9,-2366.4],[-3167.5,-2369.6],[-3164.8,-2371.6],[-3161.4,-2374.1],
      [-3155.8,-2378.3],[-3148.4,-2383.9],[-3145.9,-2385.8]].map(([x,z]):[number,number,number]=>[x,z,across]),
      ...[[-3160.9,-2366.2],[-3158.8,-2363.9],[-3146.4,-2376],[-3144.4,-2373.6],[-3134.6,-2373.4],[-3132.8,-2371],
        [-3127.4,-2362.8],[-3125.8,-2360.4],[-3124.2,-2358],[-3134.8,-2350.6],[-3123.2,-2368]].map(([x,z]):[number,number,number]=>[x,z,alongRow]),
      [-3131.6,-2343.6,.05],[-3125.2,-2344.4,.05]]}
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
// West of the works gate the track is hidden by trees in the satellite picture.
// It runs on along the hall in the same direction to a buffer stop, estimated.
export const worksGate:[Point,Point]=[[-3243.4,-2341.6],[-3244.6,-2353.6]]
export const buffer:Point=[-3336,-2360]
export const siding:Point[]=[buffer,[-3300,-2355.4],[-3254,-2349],[-3225,-2345.2],[-3197,-2341.5],[-3171,-2336.6],[-3145,-2333.4],[-3106,-2329.6],[-3067,-2326]]
export const branch:Point[]=[[-3197,-2341.5],[-3186,-2342.8],[-3175,-2344.4],[-3164,-2347.8],[-3154,-2352.4],[-3144,-2358.6],
  [-3134,-2366.6],[-3126,-2373.6],[-3117.4,-2380.9],[-3109,-2387.6],[-3099.9,-2394.6]]

// The crane works behind the lot (#180). OSM gives the outlines without a
// height, so they came out as one-storey sheds. The heights are estimated
// from the rows of roof lanterns and the crane bays in the satellite picture.
const halls=new Map([[475839985,14.5],[475839970,12],[475839974,12],[475839946,11]])

export const laneGate:[Point,Point]=[[-3257.8,-2400],[-3252.8,-2407.4]]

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
    // The lane behind the court ends at the closed gate of the works (#185) and
    // the siding passes a second gate, both visible as dark lines from above.
    line('lane-gate',...laneGate,{fenceType:'metal_bars',height:2.2}),
    line('lane-wall-north',laneGate[1],[-3228.5,-2391.4],{kind:'wall',height:2.3}),
    line('lane-wall-corner',[-3228.5,-2391.4],[-3222.4,-2402.4],{kind:'wall',height:2.3}),
    line('lane-wall-south',[-3245.6,-2373.6],laneGate[0],{kind:'wall',height:2.3}),
    line('works-wall',[-3243,-2337.4],worksGate[0],{kind:'wall',height:2.3}),
    line('works-gate-leaf',worksGate[0],[-3249.2,-2340.8],{fenceType:'metal_bars',height:2.2}),
    line('works-gate-leaf2',worksGate[1],[-3250.4,-2354.6],{fenceType:'metal_bars',height:2.2}),
    line('works-wall2',worksGate[1],[-3245,-2361.6],{kind:'wall',height:2.3}),
    line('hedge-siding',[-3150,-2337.6],[-3131,-2336.6],{fenceType:'hedge',height:1.3}),
    line('crane',...craneWall,{kind:'wall',height:2.3}),
    line('parapet-west',[-3181.6,-2303.6],[-3179.4,-2322],{kind:'wall',height:.5}),
    line('parapet-east',[-3165.4,-2290.6],[-3162.6,-2306],{kind:'wall',height:.55}),
  )
  return result
}

// OSM runs the lane on to Крановий провулок. In the satellite picture a gate
// stands across it by the end of the court, so each side becomes a dead end.
const laneId=988477049
function laneEnd(r:City['roads'][number]):City['roads']{
  if(r.id!==laneId)return [r]
  const n=r.p.length
  return [{...r,type:'service',w:4.4,surface:'asphalt',p:[[-3252.4,-2402.2],...r.p.slice(n-2)]},
    {...r,id:parkingId-7,type:'service',w:4.4,surface:'asphalt',p:[...r.p.slice(0,n-2),[-3258.6,-2406.6]]}]
}

// 2009 and 2020 aerials show the same access from the T junction and
// detached low sheds on the factory side. Roof-to-wall offsets are estimated.
export function withInstituteSite(city:City):City{
  if(!city.buildings.some(b=>b.id===instituteId)||city.areas.some(a=>a.id===parkingId))return city
  return {...city,
    areas:[...city.areas,parking,{id:parkingId-3,type:'parking',
      p:[[-3177.5,-2350.4],[-3212,-2373],[-3247.6,-2396.8],[-3243.4,-2374],[-3232.4,-2372.6],[-3232.8,-2353.4],[-3197,-2347.8],[-3180,-2346.2]],
      parking:{id:parkingId-3,access:'permissive',surface:'asphalt',cars:apronCars}}],
    buildings:[...city.buildings.map(b=>halls.has(b.id)?{...b,levels:2,height:halls.get(b.id)}:
      b.id===310983691?{...b,type:'apartments',levels:4,number:'14',colour:'#b3a18c'}:
      b.id===310983680?{...b,type:'apartments',levels:3,colour:'#c3b196'}:b),
      // Outbuildings in the yard of No. 14 (#188). Yandex draws both outlines and
      // the satellite picture shows their flat grey roofs. Heights are estimated.
      {id:parkingId-4,type:'garages',levels:1,height:3,p:[[-3146,-2314.4],[-3145.1,-2306.6],[-3124.4,-2304],[-3125.4,-2311.8]]},
      {id:parkingId-5,type:'yes',levels:1,height:2.8,p:[[-3120.6,-2312.6],[-3119.8,-2306.4],[-3108.6,-2305],[-3109.4,-2311.2]]},
      // The low flat building beside the works gate.
      {id:parkingId-6,type:'industrial',levels:1,height:3.4,p:[[-3245.2,-2373],[-3243.8,-2361.8],[-3233,-2363.2],[-3234.4,-2374.4]]},
      // The long low building behind the lot and the shed beyond the siding.
      {id:parkingId-1,type:'industrial',levels:1,height:4.6,colour:'#8d7a66',
        p:[[-3145.8,-2419.5],[-3136.5,-2425.7],[-3112.3,-2390],[-3121,-2383.9]]},
      {id:parkingId-2,type:'industrial',levels:1,height:3.65,colour:'#8f908c',
        p:[[-3118.1,-2374.6],[-3111.2,-2378.6],[-3103.4,-2366.2],[-3110.8,-2362.3]]}],
    details:[...city.details??[],...yardDetails()],
    roads:[...city.roads.flatMap(laneEnd),
      {id:parkingId-4,type:'service',w:3.2,surface:'asphalt',p:[[-3171.4,-2305.4],[-3149.8,-2303],[-3106.4,-2300.3],[-3109.6,-2260.9]]},
      {id:parkingId,type:'footway',widthTagged:true,w:1.95,surface:'paving_stones',
        p:[[-3189,-2371.2],[-3182.7,-2367.3],[-3173,-2375.8],[-3150.5,-2390.7]]},
      {id:parkingId-1,type:'footway',widthTagged:true,w:1.72,surface:'paving_stones',
        p:[[-3189,-2371.2],[-3184.1,-2356.1],[-3174.8,-2345.5],[-3176.8,-2308.3],[-3182.5,-2270.2]]}]
  }
}
