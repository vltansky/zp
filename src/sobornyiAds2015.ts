import {axis,damContact,outside} from './damba.ts'
import type {Board2016,Case2016,Cloth2016,Flag2016,Print2016,Wall2016} from './sobornyiAds2016.ts'
import type {Point} from './types.ts'

// Photographs from 2015. Frame numbers refer to the Mylenko walk, not to modern
// OSM tenants. See docs/places/sobornyi-advertising.md for alignment limits.
export const banners=['bmw','comedy','gold','red','white','school','gallery','blue','birthday','lemon','varus','localBank'] as const
export const lightboxes=['rose','flights','portrait','night','independence','osbb','peace','work','distantRed','phone','tablet','laptop','redTop','darkPair','lease'] as const
const boards=['redCar','silverCar','fashion','pink','yellowBlue','family','choice','tripway',
  'athlete','suit','crimson','cream','yellow','sky','tower','clock','time','hotel','candidate','concert','basket'] as const
type Banner=typeof banners[number]
type Light=typeof lightboxes[number]
type Board=typeof boards[number]
export type Design=Banner|Light|Board|Print2016
export type Display={form:'bracket';art:'pork'|'tagliata'}|{form:'span';art:Banner|Cloth2016;wire:number}|{form:'median';art:Light|Case2016;reverse:Light|Case2016}|{form:'billboard';art:Board|Board2016}|{form:'arm';art:Flag2016;side:1|-1}|{form:'wall';art:Wall2016;y:number;w:number;h:number}|
  {form:'pole';art:Board;side:number;small:boolean}|{form:'ukravto'}
type Site={p:Point;angle:number;ad:Display}
const sites:Site[]=[]
// Endpoints are existing trolley standards, not extra poles in the walkway.
function span([x,z]:Point,[u,v]:Point,art:Banner){
  sites.push({p:[(x+u)/2,(z+v)/2],angle:Math.atan2(v-z,u-x),ad:{form:'span',art,wire:Math.hypot(u-x,v-z)}})
}
// Unseen faces reuse a legible 2015 print from the avenue. This is a
// reconstruction of the rotation, not evidence of a specific pairing.
// Prints from sobornyiAds2016 were read on that face in August 2016.
const median=(p:Point,angle:number,art:Light,reverse:Light|Case2016=art)=>sites.push({p,angle,ad:{form:'median',art,reverse}})
const avenue=.682-Math.PI/2

// 17, 19. Two sides of one pylon, then the adjoining pair and the red
// panel near the stop beyond the Metalistiv roundabout.
sites.push({p:[5535,5235],angle:.23,ad:{form:'ukravto'}},
  {p:[5537.7,5160.6],angle:.18,ad:{form:'billboard',art:'pink'}},
  {p:[5544.1,5159.4],angle:.18,ad:{form:'billboard',art:'yellowBlue'}},
  {p:[5572,5178],angle:.18,ad:{form:'billboard',art:'family'}},
  {p:[5665,4791],angle:.24,ad:{form:'billboard',art:'fashion'}}) // 23, Mokra Moskovka bridge

// 68. The housing and office blocks bracket the broad grass strip.
median([4460,3041.45],-.68,'flights')
median([4440,3017.09],-.68,'portrait','flights')
median([4420,2992.74],-.68,'night','lease')
median([4400,2968.39],-.68,'flights')

// 92, 94. The road turns at the last yellow cloth before the incline.
span([3586.67,2175.84],[3577.03,2148.64],'bmw')
span([3549.5,2164.05],[3539.85,2136.87],'comedy')
span([3512.33,2152.25],[3502.67,2125.1],'gold')
span([3475.15,2140.46],[3465.49,2113.33],'red')
span([3437.74,2129.43],[3428.3,2101.56],'white')
span([3364.11,2103.55],[3356.09,2074.58],'gold')
span([3326.94,2091.75],[3319,2062.5],'school')

// 95. The large panels overhang the kerb from existing lamp standards.
// Looking uphill, the positive transverse side is on the left.
const pairs:[Board,Board][]=[['choice','tripway'],['athlete','suit'],['crimson','cream'],['yellow','sky']]
for(const [i,pair] of pairs.entries()){
  const s=damContact.first+(13-2*i)*damContact.step
  for(const side of [1,-1]){
    const p=axis(s,outside(s,side)-.28*side)
    sites.push({p,angle:Math.atan2(-.804,.595),ad:{form:'pole',art:pair[side===1?0:1],side,small:i<2}})
  }
}

// 107 and 114 overlap. Count the comedy banner once and keep the existing
// lightboxes at 170 and 172 in this same row.
span([2187.71,1253.01],[2193.82,1225.57],'school')
span([2067.81,1153.5],[2072.12,1128.23],'comedy')
for(const p of [[1985,1072.12],[1960,1051.83],[1935,1031.71]] as Point[])median(p,avenue,'rose','independence')
for(const p of [[1880,987.6],[1855,967.5]] as Point[])median(p,avenue,'independence')

// 172. Looking towards the twin towers of Poliak Square.
for(const p of [[260,-330.25],[230,-354.87],[200,-378.98]] as Point[])median(p,avenue,'independence')

// 197 and 200. The common pair (Comedy, then ochre) ties both views
// together. Further down, Gallery precedes the blue strip.
span([-781.62,-1153.93],[-765.89,-1180.47],'gold')
span([-811.86,-1178.56],[-795.63,-1205.72],'comedy')
span([-872.34,-1227.82],[-855.6,-1255.6],'gold')
span([-902.58,-1252.44],[-887.35,-1278.37],'gallery')
span([-962.93,-1301.93],[-947.49,-1327.91],'blue')
// Council decision 28 (05.11.2014), annexes 45 and 46, near the square.
median([-1093,-1429.84],avenue,'lease','independence')
median([-1043,-1388.1],avenue,'lease','flights')

// Annex 47, marks 1–7 from Trehubenka. Includes the two airplane
// panels in frame 200 (4 and 6), previously estimated at -840 and -880.
median([-757,-1153.03],avenue,'independence','flights')
median([-782,-1173.39],avenue,'independence','flights')
median([-807,-1193.75],avenue,'flights','lease')
median([-832,-1214.11],avenue,'flights','independence')
median([-857,-1234.46],avenue,'flights','independence')
median([-882,-1254.82],avenue,'flights','freeborn')
median([-907,-1275.18],avenue,'lease','flights')

// Annex 48, marks 1–8 from Metalurhiv. No. 4 is already the citylight
// at Sobornyi 222 in avenueLayout. The wider gap between 6 and 7 is real.
median([-477,-926.8],avenue,'lease','flights')
median([-503,-947.77],avenue,'lease','flights')
median([-528,-967.96],avenue,'independence','goldWedding')
median([-579,-1009.44],avenue,'independence','lease')
median([-605,-1030.71],avenue,'independence','flights')
median([-668,-1081.65],avenue,'flights','independence')
median([-694,-1102.37],avenue,'flights','independence')

// Wadco2, 7 April. Three different Yabloki panels beside No. 200.
median([824,128.28],avenue,'phone','yabluko')
median([799,108.39],avenue,'tablet','brainAcademy')
median([774,88.51],avenue,'laptop','brainAcademy')

// Fotobus 2097557. Separate faces in the direction of Metalurhiv.
for(const p of [[-210.2,-712.4],[-236,-733.5],[-264,-756.5],[-292,-779.3],[-320,-801.9],[-348,-824.3]] as Point[]){
  median(p,avenue,p[0]>-264?'peace':p[0]===-292?'work':'distantRed',
    p[0]===-348?'traveller':p[0]===-320?'bakery':p[0]===-236?'cosmetics':'flights')
}
span([-574.07,-984.2],[-546.42,-1002.01],'birthday')

// Fotobus 1453341, looking the other way from Poliak.
for(const p of [[104,-457.42],[124,-440.95],[148,-421.3],[172,-401.75]] as Point[]){
  median(p,avenue+Math.PI,p[0]<148?'redTop':'darkPair','independence')
}
span([416.78,-218.88],[406.38,-193.15],'lemon')

// Fotobus 2019714. Short frames cantilevered off two existing standards.
sites.push({p:[-198.72,-725.17],angle:avenue,ad:{form:'bracket',art:'pork'}},
  {p:[-168.77,-700.21],angle:avenue,ad:{form:'bracket',art:'tagliata'}})
// Voli, two distinct supports. Mylenko 51 is in the foreground of
// the crossing. Transphoto 1005206 and 871837 show one changing slot.
span([5038.22,3780.19],[5049.39,3752.88],'localBank')
span([4965.05,3688.89],[4977.69,3660.42],'varus')

// 916626, the three pale cases on the long grass strip.
for(const p of [[4720,3365.4],[4700,3340.65],[4680,3315.89]] as Point[])median(p,-.68,'lease')

// 868794 looks southeast past COLIN'S, away from the other yellow span.
span([-230.42,-748.01],[-238.09,-714.88],'birthday')

// 854016: bottom pair before the four September rows. 853533: red
// concert board at the crest. The central suspension stays unobstructed.
for(const [index,side,art] of [[17,1,'hotel'],[17,-1,'candidate'],[4,-1,'concert'],[4,1,'basket']] as const){
  const s=damContact.first+index*damContact.step
  sites.push({p:axis(s,outside(s,side)-.28*side),angle:Math.atan2(-.804,.595),ad:{form:'pole',art,side,small:false}})
}
export const sobornyiAds2015:readonly Site[]=sites
