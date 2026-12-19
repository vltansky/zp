import type {Staircase} from '../entrances.ts'
import type {EduWorkstream} from './types.ts'
import type {Area,Point} from '../types.ts'

export const osnovaId=60908580
export const osnovaCampus='w167619815'
// Fit the photographed gate to the Novytskoho edge. The gate break and
// the last section of paving end at the same point on the mapped enclosure.
export const osnovaGate:Point=[1745.5192,1066.55235]
export const osnovaStoreys=3,osnovaRise=3.31,osnovaBrick=0xd1c4aa
export const osnovaStair:Staircase={edge:2,center:.5,width:5.32,landing:1.48,count:4,rise:.64}
export const osnovaPlanter={offset:2.22,depth:.78,width:1.06,length:.76}
const length=Math.hypot(19.48,22.66),u=-19.48/length,v=22.66/length
export function osnovaPoint(side:number,out:number):Point{
  return [1780.34+u*side-v*out,1078.96+v*side+u*out]
}

const apron:Point[]=[
  osnovaPoint(-14.4,.12),osnovaPoint(14.95,.12),osnovaPoint(14.95,14.1),
  osnovaPoint(10.8,18.7),osnovaPoint(-7.5,18.7),osnovaPoint(-14.4,14.1)
]
const entryWalk:Point[]=[
  [1745.6,1067.9],[1749.75,1064.2],[1757.1,1062.65],[1766.1,1066.05],
  [1765.25,1069.5],[1756.55,1066.8],[1749.85,1068.8],[1746.95,1071.1]
]
const sport:Point[]=[[1772,1111.8],[1806.5,1070.4],[1826.3,1086.8],[1791.35,1128.55]]

// Trace the durable paving and trees separately. The archive shows the
// asphalt apron, curbs and play area. Individual edges and trunks are estimates.
const asphalt=(p:Point[]):Area=>({p,type:'pedestrian',use:'forecourt',surface:'asphalt'})
export const osnovaAreas:Area[]=[
  asphalt(apron),asphalt(entryWalk),asphalt(sport),
  {type:'flowerbed',p:[osnovaPoint(8.1,20.3),osnovaPoint(8.1,22.45),osnovaPoint(13.3,22.45),osnovaPoint(13.3,20.3)]},
  {type:'flowerbed',p:[osnovaPoint(-12.5,18.05),osnovaPoint(-14.65,18.05),osnovaPoint(-14.65,23.8),osnovaPoint(-12.5,23.8)]},
]
export const osnovaCurbs:[Point,Point][]=[
  [apron[2],apron[3]],[apron[3],osnovaPoint(6.5,18.7)],
  [osnovaPoint(-2.9,18.7),apron[4]],[apron[4],apron[5]],
  [entryWalk[0],entryWalk[1]],[entryWalk[1],entryWalk[2]],
  [sport[2],sport[3]]
]
export const osnovaHoop={p:[1801.55,1081.75] as Point,yaw:.876}
export const osnovaGoal={p:[1782.2,1119.7] as Point,yaw:.716,width:3.04,height:1.96}
export const osnovaWallBars={p:[1823.9,1097.2] as Point,yaw:.716,width:1.32,height:2.16}
export const osnovaBars:[number,number,number][]=[[1820.7,1101.55,.85]]
export const osnovaBeam={p:[1822.65,1099.9] as Point,yaw:.178,width:1.68,height:.76}
export const osnovaTrees:[number,number,number,number,number][]=[
  [...osnovaPoint(7.15,21.8),12.3,1,4.4],[...osnovaPoint(14.7,19.3),9.2,1,3.7],
  [...osnovaPoint(-10.6,21.15),12.7,1,4.9],[...osnovaPoint(-15.3,19.2),10.8,0,4.18],
  [1748.4,1074.8,11.3,0,3.7],[1756.1,1078.25,9.1,1,3.4],
  [1780.3,1042.1,11.8,0,4],[1773.4,1047.4,10.9,1,4.7],
  [1817.5,1070.65,10.9,1,4.15],[1832.1,1086.55,10.2,0,3.8],
  [1820.6,1101.7,11.5,1,4],[1804.8,1122.9,12.3,0,4.1],[1796.8,1130.65,10.6,1,3.7],[1790.7,1137,11.2,0,4.05],
]


// The plan stays independent of Three.js so offline maps, stairs and audits
// can index the address before the browser-only facade renderer is loaded.
export const osnova:EduWorkstream={
  bespoke:[osnovaId],schoolNumbers:new Map(),wings:[],finishes:new Map(),
  labels:new Map([[osnovaId,'Школа «Основа»']]),stairs:new Map([[osnovaId,osnovaStair]]),
  profiles:new Map([[osnovaId,[osnovaStoreys,osnovaRise,osnovaBrick]]]),
  facades:new Map(),excluded:[]
}
