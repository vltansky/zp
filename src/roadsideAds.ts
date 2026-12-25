import type {Point} from './types.ts'
import type {Design} from './sobornyiAds2015.ts'

// Street panoramas, mostly August 2016, checked against the council's permits
// for free-standing signs. See docs/places/roadside-advertising.md for the
// source of each row, the faces nobody photographed and the omissions.
export const roadPrints=['violet','sale','blue','pharmacy','orange','blank','rings','phone','price','novaposhta',
  'clinic','army','health','gaga','curtains','salon','gym'] as const
export type RoadPrint=typeof roadPrints[number]
export type BoardArt=`road:${RoadPrint}`|`sep:${Design}`
type Tone='steel'|'red'|'banded'
export type Roadside={form:'board';art:BoardArt;reverse:BoardArt|null;legs:'post'|'pair';tone:Tone}|
  {form:'cloth';art:BoardArt;wire:number}|{form:'flag';art:RoadPrint}|{form:'stele';art:RoadPrint}

// x, z, bearing the front print is read along, front, back, legs, colour.
const boards:[number,number,number,BoardArt,BoardArt|null,'post'|'pair',Tone][]=[
  // Прибережна автомагістраль: разделитель, обе стороны щита видны потокам.
  [-716.9,1359.7,2.13,'sep:silverCar','sep:hotel','post','steel'],
  [-641.8,1410.4,2.13,'sep:crimson','sep:fashion','post','steel'],
  [-4.7,1725.8,1.95,'road:violet','sep:yellow','post','steel'],
  [190.7,1807.8,1.95,'road:sale','sep:cream','post','steel'],
  [546.1,1953.2,1.95,'road:blue','sep:pink','post','steel'],
  [744.8,2034.0,1.95,'road:pharmacy','sep:family','post','steel'],
  [1155.9,2201.8,1.95,'road:orange','sep:sky','post','steel'],
  [1352.9,2282.3,1.95,'sep:yellowBlue','road:blank','post','steel'],
  [1695.7,2423.0,1.95,'sep:crimson','road:rings','post','steel'],
  [1879.9,2498.5,1.95,'sep:fashion','road:phone','post','steel'],
  [2090.3,2585.0,1.95,'sep:family','road:orange','post','steel'],
  [2295.9,2669.6,1.95,'sep:sky','road:violet','post','steel'],
  [2861.7,2919.8,2.01,'road:rings','road:pharmacy','post','banded'],
  [3140.1,3123.4,2.20,'road:violet','road:sale','post','steel'],
  [3435.0,3346.9,-1.05,'road:orange','road:price','pair','steel'],
  [3529.2,3424.8,2.20,'sep:crimson','road:blue','post','steel'],
  [3741.4,3564.8,1.95,'sep:cream','road:novaposhta','post','steel'],
  [4091.4,3703.7,1.92,'sep:pink','road:phone','post','steel'],
  [4518.0,3872.0,1.95,'sep:yellow','road:blank','post','steel'],
  [5004.5,4441.7,2.79,'road:blue',null,'post','steel'],
  // Прибережна автомагістраль: правая обочина.
  [1605.0,2417.2,1.95,'sep:crimson',null,'post','steel'],
  [2575.3,2802.3,1.97,'sep:redCar',null,'post','steel'],
  [4963.1,6677.2,0.35,'road:blank',null,'post','steel'],
  [4988.5,6650.3,0.35,'road:novaposhta','road:blank','post','steel'],
  // Вулиця Перемоги.
  [1737.3,2072.6,2.18,'sep:crimson',null,'post','steel'],
  [1706.8,2107.0,2.18,'road:violet',null,'post','steel'],
  [1056.8,1361.3,1.59,'road:clinic',null,'post','banded'],
  [1061.2,1373.3,2.00,'road:violet',null,'post','banded'],
  [1311.2,1778.5,2.27,'road:blue',null,'post','steel'],
  [890.5,1256.5,2.27,'sep:family',null,'post','steel'],
  [434.0,878.4,2.27,'sep:crimson','sep:sky','post','red'],
  // Другие перекрёстки.
  [4613.1,1806.1,1.33,'road:blank',null,'post','steel'],
  [6626.5,2070.9,1.55,'road:novaposhta',null,'pair','red'],
  [6845.1,1506.7,1.50,'road:sale',null,'post','steel'],
  [3285.9,2317.1,1.58,'road:phone',null,'pair','steel'],
  [-267.7,-1108.8,0.46,'road:army',null,'post','steel'],
  [5690.2,4699.1,2.46,'road:health',null,'pair','steel'],
  [1230.6,105.3,-0.89,'road:blank',null,'post','steel'],
  [51.6,-468.3,-0.82,'sep:concert',null,'post','steel'],
  [31.7,-481.6,-0.82,'sep:yellowBlue',null,'post','steel'],
  [13.9,-498.9,-0.82,'sep:yellow',null,'post','steel'],
  [50.2,-533.3,-0.82,'sep:crimson',null,'post','steel'],
  // Кольцо на Хортице.
  [-4224.3,3100.7,0.24,'road:pharmacy','road:pharmacy','pair','steel'],
  [-4202.5,3092.5,0.54,'road:orange','sep:family','pair','steel'],
  [-4176.7,3100.6,0.90,'sep:yellowBlue','sep:crimson','pair','steel'],
  [-4171.2,3103.8,0.98,'sep:crimson','sep:yellowBlue','pair','steel'],
  [-4160.0,3124.4,1.28,'sep:pink',null,'pair','steel'],
  [-4146.2,3160.2,1.27,'road:orange',null,'pair','steel'],
  [-4141.4,3176.0,1.27,'road:blank',null,'pair','steel'],
  [-4255.0,3132.9,-0.95,'sep:crimson',null,'post','steel'],
  // Южное шоссе и Космическая, кадры 2011 года.
  [777.2,-1263.8,1.92,'road:blue',null,'post','steel'],
  [1785.1,-737.9,1.78,'sep:crimson',null,'post','steel'],
  [1781.9,-719.4,1.91,'road:blank',null,'post','steel'],
  [1695.0,-709.5,2.42,'sep:yellowBlue',null,'post','steel'],
  [6856.2,5945.7,2.18,'road:pharmacy','sep:sky','post','steel'],
]
// Existing trolley standards on either kerb carry each cloth, listed
// so that the print faces the panorama it was read from. The first has
// no opposite pair of standards nearby and is tied to the house walls.
const cloths:[Point,Point,BoardArt][]=[
  [[-681.2,-68.6],[-709.3,-46.8],'road:gaga'],
  [[-161.3,358.9],[-179.9,377.6],'sep:red'],
  [[-100.5,407.7],[-119.8,427.3],'sep:blue'],
  [[1056.7,1383.9],[1032.9,1379.9],'road:curtains']
]
export const roadsideAds:readonly {p:Point;angle:number;ad:Roadside}[]=[
  ...boards.map(([x,z,angle,art,reverse,legs,tone])=>({p:[x,z] as Point,angle,ad:{form:'board' as const,art,reverse,legs,tone}})),
  ...cloths.map(([[x,z],[u,v],art])=>({p:[(x+u)/2,(z+v)/2] as Point,angle:Math.atan2(v-z,u-x),
    ad:{form:'cloth' as const,art,wire:Math.hypot(u-x,v-z)}})),
  {p:[1252.9,150.8],angle:-.89,ad:{form:'flag',art:'salon'}},
  {p:[2000.7,729.9],angle:2.27,ad:{form:'stele',art:'gym'}}
]
