import type {Staircase} from './entrances.ts'
import type {MapDetail} from './mapDetail.ts'
import type {Area,City,Point,Road} from './types.ts'

export const fanatska14a=163557380
export const fanatska14aStair:Staircase={edge:2,center:.84,width:2.52,landing:1.15,count:2,rise:0,flare:0}
export const fanatska14aRail={offset:1.38,length:1.47}
export const glinkaId=162825890
export const glinkaRearEdge=3

// Fit the visible side stair, landing and pedimented service room to the
// rear wall. The same dimensions reserve their footprints before streaming.
export function glinkaServiceRoom(length:number){
  return {x:length-4.5,w:7.7,d:3.05}
}
export const glinkaServiceLanding={x:24.45,w:3.55,d:3.15}
export const glinkaServiceFlight={low:32.7,high:26.19,d:2.06,width:1.43,count:23,rise:.168}

const firstWalk=-70600
const walk=(n:number,w:number,p:Point[]):Road=>({id:firstWalk-n,type:'footway',w,p,surface:'asphalt'})

// Light strips survive between the crowns in the summer images. Their
// short shaded joins are fitted to the building edges and mapped lanes.
const walks=[
  walk(0,1.65,[[-787,-1026.4],[-777.3,-1023],[-757.1,-1006.8],[-741.8,-994.4],[-742.9,-989.8],[-751.6,-987.9]]),
  walk(1,1.65,[[-780.2,-945.5],[-782.9,-949.7],[-777.2,-957.8],[-768.6,-968.4],[-758.1,-981.6],[-751.6,-987.9]]),
  walk(2,1.8,[[-816.1,-972.7],[-822.3,-964.7],[-829,-957.4],[-835,-949.6],[-842.3,-938.8]]),
  walk(3,1.75,[[-854.6,-935],[-859.1,-935.2],[-875.5,-916.1],[-872.8,-910.5],[-865.2,-904.5],[-858.3,-902]]),
  walk(4,1.65,[[-829.4,-883.4],[-832.7,-890.2],[-826.1,-898.7],[-820.5,-902.6],[-816.2,-901]]),
  walk(5,1.8,[[-802.3,-882.8],[-792.3,-895.2],[-784.9,-904.6],[-785,-909.2]]),
  walk(6,1.85,[[-759.6,-1053],[-762.5,-1049.4],[-758.7,-1042.2],[-751.5,-1036.2],[-742.4,-1028.6],[-729.8,-1018.7],[-715.5,-1008.7],[-709.4,-995.2]])
]

// The 2016 panorama shows trimmed hedges next to the parking recess and
// outside the No. 12 veranda. Leave the observed entries open.
const hedge=(id:number,p:Point[],height:number):MapDetail=>({
  id:'quarter07/hedge'+id,kind:'fence',fenceType:'hedge',p,height
})
const hedges=[
  hedge(0,[[-781.4,-910.5],[-766.5,-928.6]],.92),
  hedge(1,[[-758.6,-948.3],[-752.3,-956]],.82),
  hedge(2,[[-747.8,-961.6],[-732.2,-981.5]],.86)
]

// Historic street views show the inset pavers and the red strip along the
// hall's pale service pavement. Their borders are fitted to the access lane.
const parking:Area={id:-70610,type:'pedestrian',use:'footway',surface:'paving_stones',
  p:[[-739.7,-942.1],[-727.1,-957.6],[-732.8,-961.8],[-743.7,-949.5]]}
const hallWalk:Area={id:-70611,type:'pedestrian',use:'footway',surface:'paving_stones',
  p:[[-789.9,-1056.3],[-704.5,-989.9],[-700.9,-994.4],[-785.8,-1060.5]]}
const officeApron:Area={id:-70612,type:'pedestrian',use:'footway',surface:'asphalt',
  p:[[-780.9,-923.5],[-774,-931.6],[-765.2,-927.9],[-770.8,-919.4],[-775.7,-916.8]]}

const colours=new Map([[163557404,'#b5a294'],[1191973439,'#b5a08a'],[139902938,'#c4ae8b'],[fanatska14a,'#ab7b67']])

export function addQuarter07(city:City):City{
  if(!city.buildings.some(b=>b.id===glinkaId)||city.roads.some(r=>r.id===firstWalk))return city
  const buildings=city.buildings.map(b=>{
    const colour=colours.get(b.id)
    return colour?{...b,material:'brick',colour}:b
  })
  return {...city,buildings,roads:[...city.roads,...walks],areas:[...city.areas,parking,hallWalk,officeApron],
    details:[...city.details??[],...hedges]}
}
