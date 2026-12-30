import type {Display} from './sobornyiAds2015.ts'
import type {Point} from './types.ts'

// Yandex street panoramas, August 2016. Camera points, bearings, what was
// unreadable and what was left out: docs/places/sobornyi-ads-2016.md.
export const cases2016=['galaxy','brainAcademy','yabluko','dropClub','laserThree','laserGift','laserSale','sunflower',
  'elzy','freeborn','teal','charity','enough','cartoon','goldPair','goldOffer','goldWedding','sand','watch','traveller','bakery','cosmetics','sharm','caesar'] as const
export const boards2016=['galaxyBoard','whiteBoard','clinicBridge','clinicPoppies','wog','kyrylivka','arista','giordano','summerSale','dentist',
  'eva','cucinelli','foxtrot','svoje','redPhones','wittchen','firePrice','lisod'] as const
export const cloths2016=['solinger','landscapeFair','interior','birthdaySale'] as const
// Flags on lamp standards: long name boards, then the three upright ones.
export const flags2016=['wallpaper','winetime','mida','inTime','jewelCentre','taxi567','widePrint','cloudHunt','cloudParty','jetSki','quadBike','outboard'] as const
export type Case2016=typeof cases2016[number]
export type Board2016=typeof boards2016[number]
export type Cloth2016=typeof cloths2016[number]
export type Flag2016=typeof flags2016[number]
export type Print2016=Case2016|Board2016|Cloth2016|Flag2016
// Width and height in metres, estimated from the panoramas.
export const flagSize=(art:Flag2016):Point=>art==='jetSki'||art==='quadBike'||art==='outboard'?[1.25,1.4]:[3,.9]

type Site={p:Point;angle:number;ad:Display}
const sites:Site[]=[]
const avenue=.682-Math.PI/2
// `ahead` is read when heading northwest to DniproHES, `back` when heading
// southeast to the station.
function lightbox(p:Point,ahead:Case2016,back:Case2016){
  sites.push({p,angle:avenue,ad:{form:'median',art:ahead,reverse:back}})
}
// Printed side towards traffic heading southeast.
function board(p:Point,art:Board2016){
  sites.push({p,angle:avenue+Math.PI,ad:{form:'billboard',art}})
}
// Ends at existing trolley standards, printed side towards the reader who
// has the first end on the left.
function cloth([x,z]:Point,[u,v]:Point,art:Cloth2016){
  sites.push({p:[(x+u)/2,(z+v)/2],angle:Math.atan2(v-z,u-x),ad:{form:'span',art,wire:Math.hypot(u-x,v-z)}})
}
// A two-sided flag on an existing trolley standard, over the kerb lane.
function flag(p:Point,side:1|-1,art:Flag2016){
  sites.push({p,angle:avenue,ad:{form:'arm',art,side}})
}

lightbox([398,-217],'galaxy','galaxy')
lightbox([648,-14],'galaxy','galaxy')
lightbox([672.16,5.81],'galaxy','galaxy')
lightbox([696.84,26.19],'galaxy','galaxy')
lightbox([859.1,155.64],'dropClub','dropClub')
lightbox([927.42,210.25],'laserGift','laserThree')
lightbox([955.26,232.45],'laserGift','laserThree')
lightbox([1086.95,339.84],'elzy','sunflower')
lightbox([1112.73,360.87],'laserSale','sunflower')
lightbox([1137.52,378.89],'laserSale','teal')
lightbox([1168.52,403.89],'laserSale','elzy')
lightbox([1195.47,425.73],'laserGift','charity')
lightbox([1218.47,446.42],'cartoon','enough')
lightbox([1249.95,471.84],'cartoon','elzy')
lightbox([1276.89,491.67],'freeborn','elzy')
lightbox([1447.05,631.48],'goldOffer','goldPair')
lightbox([1470.42,650.25],'goldOffer','goldPair')
lightbox([1490.89,666.67],'goldOffer','goldOffer')
lightbox([1511.36,683.09],'goldOffer','sand')
lightbox([-91.33,-614.99],'galaxy','watch')
// On the pavement in front of No. 155.
lightbox([895,211],'sharm','sharm')

board([1397,571],'summerSale')
board([-59,-615],'foxtrot')
board([-155,-695],'svoje')
board([-167,-648],'redPhones')
board([-46,-543],'wittchen')
board([-36,-539],'firePrice')

cloth([1630.83,765.46],[1625.41,793.81],'solinger')
cloth([-696.94,-1126.05],[-724.88,-1107.65],'interior')
cloth([-637.04,-1076.07],[-664.79,-1057.89],'landscapeFair')
cloth([-1007.91,-1377.33],[-1022.68,-1352.36],'birthdaySale')

flag([376.32,-217.99],1,'jetSki')
flag([771.73,101.86],1,'quadBike')
flag([741.34,77.41],1,'wallpaper')
flag([862.89,175.2],1,'winetime')
flag([931.8,197.07],-1,'outboard')
flag([1171.61,424.36],1,'winetime')
flag([1201.83,449.01],1,'mida')
flag([1222.5,431.36],-1,'inTime')
flag([1275.71,474.03],-1,'jewelCentre')
flag([1292.49,522.97],1,'winetime')
flag([1565.49,743.87],1,'taxi567')
flag([1570.87,715.57],-1,'widePrint')
flag([-206.35,-691.73],1,'cloudHunt')
flag([-84.53,-594.28],1,'cloudParty')
export const sobornyiAds2016:readonly Site[]=sites
