import type {Point} from './types.ts'
import type {Design} from './sobornyiAds2015.ts'

// Street panoramas, mostly August 2016, checked against the council's permits
// for free-standing signs. See docs/places/roadside-advertising.md for the
// source of each row, the faces nobody photographed and the omissions.
export const roadPrints=['violet','sale','blue','pharmacy','orange','blank','rings','phone','price','novaposhta',
  'clinic','army','health','border','swim','football','wine','bill','meal','tablet','gaga','curtains','salon','gym'] as const
export type RoadPrint=typeof roadPrints[number]
export type BoardArt=`road:${RoadPrint}`|`sep:${Design}`
type Tone='steel'|'red'|'banded'
export type Roadside={form:'board';art:BoardArt;reverse:BoardArt|null;legs:'post'|'pair';tone:Tone}|
  {form:'prism';art:readonly [BoardArt,BoardArt,BoardArt]}|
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
  [4918.9,6556.5,2.75,'sep:hotel',null,'pair','steel'],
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
  // Дорога от мостов Преображенского к Хортицкому району, правая обочина.
  [-3083.0,3775.0,1.05,'road:blue',null,'post','steel'],
  [-3038.6,3732.6,1.10,'road:bill',null,'pair','steel'],
  [-3008.0,3700.0,0.92,'sep:crimson',null,'post','steel'],
  [-2958.0,3651.0,0.95,'road:pharmacy',null,'post','steel'],
  [-2932.0,3624.0,0.92,'road:sale',null,'post','steel'],
  [-2898.0,3591.0,1.10,'road:swim',null,'pair','steel'],
  [-2877.0,3568.0,1.15,'sep:redCar',null,'post','red'],
  [-3803.0,4584.0,1.00,'road:football','road:blank','post','steel'],
  [-3860.0,4651.0,1.20,'road:swim',null,'pair','steel'],
  [-3376.2,4106.2,1.30,'road:bill',null,'pair','steel'],
  // Проспекты Преображенского и Ювілейний, вулиця Запорозького козацтва.
  [-4326.8,3271.5,0.64,'road:blank','road:sale','post','steel'],
  [-3918.9,3425.8,2.51,'sep:silverCar','road:clinic','post','banded'],
  [-3827.3,3508.9,2.64,'road:border',null,'pair','steel'],
  [-3707.2,3614.9,2.52,'road:swim',null,'pair','steel'],
  [-4497.7,2861.6,-0.60,'road:blue',null,'post','steel'],
  [-4506.0,4297.0,2.40,'road:bill','road:blank','pair','steel'],
  [-4513.4,4339.0,2.85,'sep:sky',null,'post','steel'],
  [-4481.5,4340.0,-0.70,'road:novaposhta','road:sale','pair','steel'],
  // Автозаводська и Космічна, кадры 2016 года.
  [5281.6,6986.1,1.63,'sep:crimson',null,'post','steel'],
  [8007.5,6790.4,2.18,'sep:silverCar',null,'pair','steel'],
  [7545.5,6437.5,-0.90,'road:swim','road:orange','pair','steel'],
  // Южное шоссе и Космическая, кадры 2011 года.
  [777.2,-1263.8,1.92,'road:blue',null,'post','steel'],
  [1785.1,-737.9,1.78,'sep:crimson',null,'post','steel'],
  [1781.9,-719.4,1.91,'road:blank',null,'post','steel'],
  [1695.0,-709.5,2.42,'sep:yellowBlue',null,'post','steel'],
  [6876.2,5959.2,2.70,'road:orange','sep:sky','post','steel'],
]
// Three panels on one post, at the junctions along Автозаводська. The bearing
// is that of the first panel, the others follow every 120 degrees.
const prisms:[number,number,number,BoardArt,BoardArt,BoardArt][]=[
  [4946.0,6650.5,-0.67,'road:tablet','road:blue','road:blank'],
  [5003.6,6852.3,2.74,'road:meal','road:bill','road:blank'],
  [5072.8,6916.6,2.34,'road:wine','road:blank','sep:sky'],
  [5149.7,6969.4,2.08,'road:blank','sep:family','road:blank'],
  [5462.6,7051.5,0.78,'road:meal','road:blank','sep:pink'],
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
  ...prisms.map(([x,z,angle,...art])=>({p:[x,z] as Point,angle,ad:{form:'prism' as const,art}})),
  ...cloths.map(([[x,z],[u,v],art])=>({p:[(x+u)/2,(z+v)/2] as Point,angle:Math.atan2(v-z,u-x),
    ad:{form:'cloth' as const,art,wire:Math.hypot(u-x,v-z)}})),
  {p:[1252.9,150.8],angle:-.89,ad:{form:'flag',art:'salon'}},
  {p:[2000.7,729.9],angle:2.27,ad:{form:'stele',art:'gym'}}
]
