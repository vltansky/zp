import {clinic7} from './quarter22ClinicPlan.ts'
import {inside} from './geography.ts'
import {onPaving,paintBands,type Band} from './pavement.ts'
import type {Point} from './types.ts'

const walk=(a:Point,b:Point,width:number):Band=>({a,b,width,ink:'#0013b9'})

// Open runs are read against the 2013 and 2017 aerials. Stop at the
// canopy breaks, where joining the ends would pave the planted courts.
export const quarter22Walks=[
  {id:112577416,bands:[walk([1125.9,146.5],[1139,157.4],2.05),walk([1139,157.4],[1147.04,156.26],1.8)]},
  {id:clinic7,bands:[walk([1090.6,178.8],[1082.9,172.3],2.7)]},
  {id:769123812,bands:[walk([1051,254.7],[1067.2,234.4],1.75),walk([1064.5,258.1],[1069.6,265.8],1.7)]},
  {id:112577396,bands:[walk([1149.2,335.3],[1177.4,357.8],2.15),walk([1177.4,357.8],[1183.1,350.1],1.9)]},
  {id:112577440,bands:[walk([1292.2,451.6],[1317.3,471.6],2.05),walk([1292.2,451.6],[1287.85,441.17],1.95)]},
  {id:112577406,bands:[walk([1357,371.3],[1368.5,380.5],2.15),walk([1368.5,380.5],[1383.1,409.1],2.0)]},
  {id:1327359810,bands:[walk([1435.5,352],[1434.56,344.34],1.7),walk([1439,352],[1432.8,360.1],2.15)]}
]
const walks=quarter22Walks.flatMap(({bands})=>bands)

// Leave the grass edge along the clinic and the western end of the parking
// court. These pavement outlines meet the existing lanes at ground height.
const forecourt:Point[]=[[1082,184],[1075,177.6],[1079,161.5],[1089.6,170.2],[1097.7,176.8],[1087.9,188]]
const parkingApron:Point[]=[[1111,183.5],[1127.8,179.2],[1153.2,199.5],[1130.9,228.7],[1114.56,225.13],[1096.2,211.2],[1100.7,205.4]]
const areas=[forecourt,parkingApron]

export function quarter22Paved(x:number,z:number){
  return x>=1049&&x<=1443&&z>=144&&z<=474&&(areas.some(p=>inside(x,z,p))||onPaving(walks,x,z))
}
export function paintQuarter22(g:CanvasRenderingContext2D){
  paintBands(g,walks)
  for(const [i,p] of areas.entries()){
    g.beginPath();g.moveTo(...p[0])
    for(const q of p.slice(1))g.lineTo(...q)
    g.closePath();g.fillStyle=i===0?'#0018bd':'#00c91b';g.fill()
  }
}

// Matching crowns across both flights establish the planted strips.
// The stems are fitted within those strips and yield to measured trees.
export const quarter22Crowns:[x:number,z:number,height:number,diameter:number][]=[
  [1128,164.9,7.8,6.2],[1152,178.8,9,7],[1163,189,10.5,8],
  [1062,246.3,8.6,6.4],[1074.3,239.5,9.1,7.7],[1096,254.5,9.4,7.3],
  [1086,284.8,8.4,7],[1103,296.8,9.2,7.1],[1117,307.65,9,7.2],
  [1131.7,319,8.8,7.5],[1146,330.2,9,7.4],[1165.5,345.2,9,7.3],
  [1317.6,345.9,9.7,8.3],[1328.6,356.6,9.3,7.7],[1313.5,370.2,9.2,7.3],
  [1364.5,358.7,8.9,7.2],[1375.6,383.6,9.1,7.9],[1363.9,406.1,9.1,7.4],
  [1394.2,377.1,8.7,6.7],[1400.8,355.2,8.9,7.3]
]

export function quarter22Cell(x:number,z:number,size:number){
  return x<=1452&&x+size>=1049&&z<=474&&z+size>=144
}
