import {molodizhna} from './places/scenery/molodizhnaMarket.ts'
import {baburkaMarkets} from './baburkaMarkets.ts'
import {standaloneMarketRows} from './places/scenery/standaloneMarketRows.ts'
import type {Building,Point} from './types.ts'

// Market grounds inside the map, from OpenStreetMap (© OpenStreetMap
// contributors, ODbL) as of December 2026. The import keeps only
// amenity=marketplace, so the landuse=retail markets are copied here.
// Rows, trades and signs are reconstructions, see docs/bazaars.md.
export type Trade='produce'|'fruit'|'flowers'|'meat'|'dairy'|'fish'|'clothes'|'shoes'|'household'|'pets'|'secondhand'|'parts'
export type Style='tent'|'lockup'|'rack'|'umbrella'|'shed'
export type Sign='kryty'|'voznesenivskyi'|'maly'|'tvarynnyi'|'tsentralnyi'|'velykyi'|'rechovyi'|'sotsmisto'|'second'|'pryvokzalnyi'|'avto'|
  'ovochi'|'ovoshchi'|'kvity'|'tsvety'|'miaso'|'moloko'|'ryba'|'odezhda'|'vzuttia'|'khoz'|'zoo'|'secondhand'|'zapchasti'|'produkty'
export interface Bazaar {
  id:string
  osm:string
  name:string
  ground:Point[]
  // Main entrance: the nearest point of the boundary gets the gate arch.
  gate?:{at:Point,sign:Sign}
  // Historical rows without evidence for any printed trade boards.
  signed?:false
  // Row direction in radians. Defaults to the longest boundary edge.
  axis?:number
  styles:[Style,number][]
  // Rows within reach of this line take one style, e.g. a kiosk frontage.
  frontage?:{line:Point[],reach:number,style:Style}
  trades:[Trade,number][]
  // Reserve the outer strip for continuous small shops.
  perimeter?:number
  rowOrigins?:Point[]
  fittingPads?:boolean
  // Upper bound on stalls, nearest to the entrance first.
  limit:number
}

export const coveredHallId=91234925
export const marketTerritoryId=89948267

export const bazaars:Bazaar[]=[
  {id:'kryty',osm:'w89948267',name:'Критий ринок',limit:230,perimeter:3.8,rowOrigins:[[1218,40]],
    ground:[[1192.9,55.27],[1262.71,-35.19],[1384.7,63.27],[1400.34,43.23],[1408.78,32.9],[1420.01,18.44],[1460.13,48.86],[1351.79,184.15]],
    // White lock-ups line the customer car park (life.zp.ua, 2011). The rest
    // are tiled counters under long shed roofs (UNIAN, 2020). See docs/places/krytyi-rynok.md.
    gate:{at:[1262,128],sign:'kryty'},styles:[['shed',6],['lockup',2],['tent',1]],
    frontage:{line:[[1227.68,92.65],[1286.67,143.06]],reach:9,style:'lockup'},
    trades:[['produce',4],['fruit',3],['flowers',1],['clothes',2],['household',1]]},
  {id:'voznesenivskyi',osm:'w162824582',name:'Вознесенівський ринок',limit:340,
    ground:[[1273.54,2200.2],[1302.97,2152.44],[1313.89,2137.45],[1394.94,2018.67],[1436.01,1968.82],[1413.46,1939.67],[1442.71,1896.92],[1461.61,1926.3],[1471.51,1926.49],[1479.11,1918.2],[1491.11,1928.56],[1554.83,1980.68],[1540.66,2002.93],[1515.36,2029.97],[1538.16,2048.05],[1389.48,2236.83],[1378.41,2244.11],[1334.27,2248.2],[1279.84,2225.52],[1274.83,2220.52],[1275.6,2212.33],[1279.87,2207.75]],
    // Follow the visible roof groups from the south car park to Peremohy.
    rowOrigins:[[1317,2188],[1365,2170],[1356,2141],[1393,2080],[1438,2020],[1471,1963],[1447,1941]],
    gate:{at:[1440,1905],sign:'voznesenivskyi'},styles:[['lockup',6],['tent',2]],
    trades:[['produce',3],['fruit',2],['clothes',3],['shoes',1],['household',2],['meat',1]]},
  {id:'maly',osm:'w179278321',name:'Малий ринок',limit:110,
    ground:[[3906.14,2927.04],[4071.53,2734.56],[4143.58,2833.28],[4084.9,2892.33],[4016.72,2860.22],[3914.34,2936.33]],
    // Keep the Poshtova approach between the two pavilions in the sample.
    rowOrigins:[[4070,2830],[3951,2893],[4102,2814]],
    gate:{at:[3990,2830],sign:'maly'},styles:[['tent',5],['lockup',2],['umbrella',1]],
    trades:[['produce',4],['fruit',3],['flowers',2],['meat',1],['dairy',1],['household',1]]},
  {id:'tvarynnyi',osm:'w235262446',name:'Тваринний ринок',limit:16,
    ground:[[4100.71,2956.7],[4125.59,2923.46],[4182.76,2970.32],[4160.29,3001.35]],
    gate:{at:[4130,2985],sign:'tvarynnyi'},styles:[['tent',3],['umbrella',1]],trades:[['pets',1]]},
  {id:'tsentralnyi',osm:'w179276459',name:'Центральний ринок',limit:120,
    ground:[[5750.5,4164.2],[5857.1,4075.7],[6004.9,4264.4],[5906.3,4356.1],[5841.2,4277.9]],
    gate:{at:[5800,4225],sign:'tsentralnyi'},styles:[['tent',5],['lockup',2]],
    trades:[['produce',4],['fruit',3],['meat',2],['dairy',2],['fish',1],['flowers',1]]},
  {id:'velykyi',osm:'w355078170',name:'Великий базар',limit:90,
    ground:[[5865.6,3941.8],[5868.6,3941.1],[5871.3,3940.4],[5932.3,3925.5],[5944.4,3922.6],[5982.8,3985.5],[6022.2,4046.7],[6065.7,4098.1],[6135.2,4170.3],[6139.1,4174.2],[6193.7,4232.7],[6225,4266.3],[6221.1,4270.4],[6215.6,4272.8],[6188,4271.8],[6148.9,4266.2],[6115.9,4261.5],[6099.7,4262.9],[6095.6,4264.8],[6074.2,4280.8],[6065.2,4285],[6055.3,4285.4],[6042.6,4277.4],[5911,4112.5],[5963.3,4068.7]],
    gate:{at:[6050,4282],sign:'velykyi'},styles:[['tent',4],['rack',2],['lockup',2]],
    trades:[['clothes',4],['shoes',2],['household',2],['produce',2],['parts',1]]},
  {id:'rechovyi',osm:'w418518344',name:'Речовий ринок',limit:150,
    ground:[[6225.73,4290.7],[6241.21,4281.61],[6251.81,4269.53],[6272.81,4229.11],[6283.84,4232.92],[6289.98,4216.62],[6302.5,4217.68],[6373.75,4240.54],[6429.31,4241.81],[6476.81,4236.51],[6521.34,4224.03],[6565.88,4211.33],[6624.19,4187.19],[6654.51,4212.18],[6535.42,4333.24],[6558.69,4352.5],[6477.77,4453.09],[6471.64,4448.1],[6481.55,4397.16],[6459.21,4355.48],[6406.62,4330.93],[6354.3,4377.57],[6373.69,4400.73],[6370.93,4439.52],[6328.71,4457.3],[6324.78,4443.56],[6301.42,4445.29],[6303.73,4471.2],[6301.4,4525.39],[6288.54,4522.17],[6293.19,4484.27],[6285.32,4449.26],[6266.66,4373.27]],
    gate:{at:[6400,4238],sign:'rechovyi'},styles:[['lockup',5],['rack',3],['tent',2]],
    trades:[['clothes',5],['shoes',3],['household',1]]},
  {id:'sotsmisto',osm:'w890726461',name:'Ринок Соцмістечка',limit:70,
    ground:[[-265.23,-1482.77],[-241.63,-1507.07],[-230.47,-1547.78],[-245.44,-1562.2],[-207.26,-1570.05],[-183.93,-1573.09],[-169.47,-1490.37],[-157.04,-1434.34],[-205.36,-1472.41],[-226.42,-1451.54]],
    gate:{at:[-215,-1460],sign:'sotsmisto'},styles:[['tent',3],['lockup',3]],
    trades:[['produce',3],['fruit',2],['meat',1],['dairy',1],['household',2],['clothes',1]]},
  {id:'second',osm:'w890726459',name:'Секонд-хенд',limit:24,
    ground:[[-334.45,-1536.16],[-326.16,-1541.79],[-333.08,-1554.81],[-320.6,-1565.05],[-252.84,-1558.92],[-294.88,-1507.51]],
    gate:{at:[-300,-1512],sign:'second'},styles:[['rack',3],['tent',1]],trades:[['secondhand',1]]},
  {id:'pryvokzalnyi',osm:'w198796034',name:'Привокзальний ринок',limit:40,
    ground:[[5705.3,5975.6],[5704.5,6024.9],[5680.4,6033.7],[5655.6,5986.9],[5661.2,5983.3],[5633.2,5929],[5680.1,5904.3],[5690.9,5946.8],[5690.5,5960.4]],
    gate:{at:[5700,5990],sign:'pryvokzalnyi'},styles:[['tent',4],['umbrella',1]],
    trades:[['produce',3],['fruit',2],['dairy',1],['flowers',1]]},
  // Trading rows at Tenisna 11-A in August 2016. The player approached
  // from Tenisna, between the shops and house 11. See docs/places/tenisna-market.md.
  {id:'tenisna',osm:'w697411070',name:'Торгові ряди на Тенісній',limit:26,fittingPads:true,
    ground:[[2684.14,-5235.74],[2740.41,-5257.5],[2760.21,-5206.69],[2703.94,-5184.91]],
    gate:{at:[2758,-5212],sign:'rechovyi'},styles:[['rack',1]],trades:[['clothes',1]]},
  {id:'avto',osm:'w513552272',name:'Авторинок «Слов’янський»',limit:40,
    ground:[[2097.1,-225.8],[2127,-200.3],[2087.2,-151.7],[2100.2,-141.1],[2049.7,-81.5],[1933.3,-175.3],[1966.8,-214.1],[1955.6,-225.4],[1986.7,-263.8],[2020.1,-235.6],[2007,-219.9],[2057.9,-178.3]],
    gate:{at:[2000,-128],sign:'avto'},styles:[['tent',2],['rack',1]],trades:[['parts',1]]},
  molodizhna,
  ...baburkaMarkets
]

const box=(p:Point[])=>[Math.min(...p.map(q=>q[0])),Math.min(...p.map(q=>q[1])),Math.max(...p.map(q=>q[0])),Math.max(...p.map(q=>q[1]))]
const boxes=bazaars.map(b=>box(b.ground))

export function within(x:number,z:number,p:Point[]){
  let yes=false
  for(let i=0,j=p.length-1;i<p.length;j=i++){
    const [ax,az]=p[i],[bx,bz]=p[j]
    if((az>z)!==(bz>z)&&x<ax+(bx-ax)*(z-az)/(bz-az))yes=!yes
  }
  return yes
}

export function bazaarAt(x:number,z:number){
  return bazaars.find((b,i)=>x>=boxes[i][0]&&x<=boxes[i][2]&&z>=boxes[i][1]&&z<=boxes[i][3]&&within(x,z,b.ground))
}

const area=(p:Point[])=>Math.abs(p.reduce((s,[x,z],i)=>{const [u,v]=p[(i+1)%p.length];return s+x*v-z*u},0)/2)

// Halls over 300 m² stand taller than a row of lock-ups.
export const pavilionRise=(b:Building)=>area(b.p)>300?4.4:3.1

// Mapped trading rows and lock-ups inside a market ground. Housing, named
// blocks and anything with a storey count keep their own massing.
export function marketPavilion(b:Building){
  if(b.id===coveredHallId||b.id===marketTerritoryId||b.levels!=null||b.height!=null||b.name||b.shop||b.amenity)return false
  if(!['yes','retail','kiosk','market','commercial'].includes(b.type)||b.p.length<3)return false
  const size=area(b.p)
  if(size>1400||size<3)return false
  if(standaloneMarketRows.has(b.id))return true
  const x=b.p.reduce((s,q)=>s+q[0],0)/b.p.length,z=b.p.reduce((s,q)=>s+q[1],0)/b.p.length
  return !!bazaarAt(x,z)
}
