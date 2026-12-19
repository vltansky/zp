import type {MapDetail} from './mapDetail.ts'
import type {Area,City,Point,Road} from './types.ts'

const firstWalk=-30600
const walk=(n:number,w:number,p:Point[]):Road=>({id:firstWalk-n,type:'footway',w,p,surface:'asphalt'})

// The archive exposes these strips through the crowns. Fit the short links
// to the existing lanes and keep the pedestrian surfaces off the wall lines.
const walks=[
  walk(0,1.65,[[-884.6,-1466.5],[-873.5,-1474.5],[-866,-1485.7],[-854.5,-1493.9]]),
  walk(1,1.8,[[-854.5,-1493.9],[-850.1,-1486.2],[-845.4,-1476.8],[-844.6,-1467.6],[-849.2,-1459.6],[-855.9,-1443.8]]),
  walk(2,1.65,[[-854.5,-1493.9],[-853.4,-1506.2],[-848.3,-1517.7],[-842.7,-1516.5],[-828.4,-1502.8],[-810.2,-1488.2]]),
  walk(3,1.7,[[-903.4,-1375],[-910.3,-1365.1],[-921.9,-1369.3],[-934.5,-1378.2],[-945.2,-1383.1]]),
  walk(4,1.65,[[-834,-1433],[-823.7,-1425.5],[-818.2,-1421.4],[-812.9,-1424.9]]),
  walk(5,1.6,[[-917.9,-1440.2],[-922.8,-1435.3],[-922.2,-1428.7]])
]

// Ground-level 2016 views locate the pavers and unbroken railing at the
// two-way street corner. The visible hedge follows the street-facing rail.
const edge:Point=[-838.6,-1417.9]
const rail:MapDetail={id:'quarter03/sportyvna6a-rail',kind:'fence',fenceType:'metal_bars',
  height:1.15,plinth:.38,p:[[-856.8,-1432.0],edge,[-858.7,-1393.8]]}
const hedge:MapDetail={id:'quarter03/sportyvna6a-hedge',kind:'fence',fenceType:'hedge',
  height:1.2,p:[[-841.6,-1416.1],[-857.8,-1396.8]]}
const corner:Area={id:-30610,type:'pedestrian',use:'footway',surface:'paving_stones',p:[
  [-858.7,-1393.8],[-848.4,-1385.6],[-822.7,-1415.3],[-853.2,-1439.4],
  [-858.3,-1433.5],edge
]}

// The apron was open in both archive frames. The aerials cannot identify
// the old paving pattern or dedicated parking bay markings.
const apron:Area={id:-30611,type:'pedestrian',use:'footway',surface:'asphalt',p:[
  [-937.2,-1462.3],[-920.3,-1484.5],[-897.1,-1465.4],[-910.1,-1449.2],
  [-918.2,-1439.4],[-925.1,-1439.3],[-935.7,-1447.8]
]}

// The same crowns appear in both summer frames. Estimated trunks are
// limited to this cell and remain subject to the normal path clearances.
const crowns=[
  [-860.7,-1502.1,10.4,8.5],[-870.2,-1482.5,9.8,8.1],[-838.8,-1486.5,11.2,9],
  [-842.1,-1466.9,10.6,8.8],[-869.1,-1459.6,9.7,8.7]
] as const

export function quarter03Trees({i,j}:{i:number,j:number}){
  return i===-7&&j===-12?crowns:[]
}

const masonry=new Map([
  [335996603,'#b09c86'],
  [335996604,'#b4a18b'],
  [335996605,'#ad9983'],
  [469058677,'#b0a08c'],
])

// These faces turn onto the photographed entrances to the block. Apply the
// plinth tint to the surveyed sides while retaining the existing bay plans.
export function quarter03Plinth(id:number,edge:number){
  if(id===335996605&&(edge===0||edge>=5))return 0x867f74
  if(id===335996603&&(edge===0||edge===1))return 0x828991
  if(id===469058677&&(edge===6||edge===7))return 0xa9867b
}

export function addQuarter03(city:City):City{
  if(!city.buildings.some(b=>b.id===469058677)||city.roads.some(r=>r.id===firstWalk))return city
  const buildings=city.buildings.map(b=>{
    const colour=masonry.get(b.id)
    return colour?{...b,material:'brick',colour}:b
  })
  return {...city,buildings,roads:[...city.roads,...walks],areas:[...city.areas,corner,apron],
    details:[...city.details??[],rail,hedge]}
}
